"""Yalnızca bu bilgisayardan erişilen API. Arayüz ayrı bir npm projesidir (`site/`) ve buraya CORS ile bağlanır."""

import os
import threading
from contextlib import asynccontextmanager
from urllib.parse import urlparse

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from . import capture, detectors, env, official, webverify
from .fusion import CALIBRATION
from .loader import MAX_BYTES, InputError, fetch
from .pipeline import Analyzer

LOCAL = {"127.0.0.1", "localhost", "::1"}
CSP = "default-src 'none'; frame-ancestors 'none'"
SITE = "http://localhost:7861,http://127.0.0.1:7861"


def site_origins() -> list[str]:
    """Bağlanmasına izin verilen site adresleri; `ISAI_SITE_ORIGINS` ile virgülle ayrılarak değiştirilir."""
    env.load()
    listed = os.environ.get("ISAI_SITE_ORIGINS") or SITE
    # "*" bilerek yok sayılır: her siteye ekran görüntüsü aldırma izni vermek olurdu.
    return [o for part in listed.split(",") if (o := part.strip().rstrip("/")) and o != "*"]


def local_hosts() -> set[str]:
    """Kabul edilen Host adları; Tailscale üzerinden erişim için `ISAI_ALLOWED_HOSTS` ile genişletilir."""
    env.load()
    listed = os.environ.get("ISAI_ALLOWED_HOSTS") or ""
    return LOCAL | {part.strip().lower().rstrip(".") for part in listed.split(",") if part.strip()}


def create_app(analyzer: Analyzer | None = None, load=True) -> FastAPI:
    engine = analyzer or Analyzer()
    sites = site_origins()

    @asynccontextmanager
    async def lifespan(_):
        if load:
            threading.Thread(target=engine.load, daemon=True).start()
        yield
        engine.watermarks.close()

    app = FastAPI(title="isai", lifespan=lifespan, docs_url=None, redoc_url=None)

    @app.middleware("http")
    async def local_only(request: Request, call_next):
        # Başka bir web sitesi ekran görüntüsü aldıramasın: Host (DNS rebinding) ve Origin (CSRF) denetlenir.
        origin = request.headers.get("origin")
        host = request.headers.get("host", "")
        if urlparse(f"//{host}").hostname not in local_hosts() or (origin and origin not in sites and urlparse(origin).netloc != host):
            return JSONResponse({"detail": "Yalnızca yerel erişim."}, 403)
        if origin not in sites and request.headers.get("sec-fetch-site", "none") not in ("none", "same-origin") and request.url.path.startswith("/api"):
            return JSONResponse({"detail": "Yalnızca yerel erişim."}, 403)
        if int(request.headers.get("content-length") or 0) > MAX_BYTES + 1_000_000:
            return JSONResponse({"detail": "Dosya 60 MB sınırını aşıyor."}, 413)
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = CSP
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    # En dışta durur; hata yanıtlarını da site okuyabilsin.
    app.add_middleware(CORSMiddleware, allow_origins=sites, allow_methods=["GET", "POST"])

    @app.exception_handler(InputError)
    async def input_error(_, error: InputError):
        return JSONResponse({"detail": str(error)}, 400)

    @app.exception_handler(webverify.SigninRequired)
    async def signin_required(_, error: webverify.SigninRequired):
        return JSONResponse({"detail": str(error), "signin": "synthid"}, 400)

    @app.get("/api/status")
    def status():
        return {"ready": engine.ready.is_set(), "stage": engine.stage, "loaded": len(engine.models),
                "total": len(detectors.ALL), "failed": engine.failed, "openai": official.available(), "device": detectors.DEVICE,
                "official_auto": webverify.auto_enabled(), "band": [CALIBRATION["low"], CALIBRATION["high"]]}

    @app.post("/api/analyze")
    async def analyze(file: UploadFile | None = File(None), url: str | None = Form(None), crop: str | None = Form(None),
                      visuals: bool = Form(True)):
        if file is None and not url:
            raise InputError("Bir dosya ya da adres gönderin.")
        box = None
        if crop:
            try:
                x, y, w, h = (round(float(v)) for v in crop.split(","))
                box = (x, y, w, h)
            except (ValueError, OverflowError):
                raise InputError("Seçim x,y,genişlik,yükseklik biçiminde olmalı.") from None
        raw = await file.read() if file else await run_in_threadpool(fetch, url)
        return await run_in_threadpool(engine.analyze, raw, box, visuals)

    @app.post("/api/fetch")
    async def fetch_image(url: str = Form()):
        """Adresteki görseli tarayıcıya verir; arayüz aynı dosyayı kırparak yeniden inceleyebilsin diye."""
        return Response(await run_in_threadpool(fetch, url), media_type="application/octet-stream")

    @app.post("/api/openai")
    async def openai_check(file: UploadFile = File()):
        return await run_in_threadpool(official.check_openai, await file.read())

    @app.post("/api/verify/openai")
    async def verify_openai(file: UploadFile = File()):
        return await run_in_threadpool(webverify.check_openai_web, await file.read())

    @app.post("/api/verify/synthid")
    async def verify_synthid(file: UploadFile = File()):
        return await run_in_threadpool(webverify.check_synthid_web, await file.read())

    @app.post("/api/verify/synthid/login")
    def verify_synthid_login():
        return webverify.start_synthid_login()

    @app.get("/api/verify/synthid/login")
    def verify_synthid_login_status():
        return webverify.synthid_login_status()

    @app.post("/api/screenshot")
    async def take_screenshot():
        return Response(await run_in_threadpool(capture.screenshot), media_type="image/png")

    @app.get("/")
    def index():
        return {"isai": "API çalışıyor. Arayüz için site/ klasöründe `npm run dev` çalıştır."}

    return app
