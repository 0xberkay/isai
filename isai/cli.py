import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

LABELS = {
    "proven_ai": "YAPAY ZEKÂ ÜRETİMİ (dosyada işaret var)",
    "ai_edited": "YAPAY ZEKÂ İLE DÜZENLENMİŞ (dosyada işaret var)",
    "likely_ai": "Büyük olasılıkla yapay zekâ",
    "uncertain": "Belirsiz",
    "likely_real": "Yapay zekâ izi bulunmadı",
    "unknown": "Değerlendirilemedi",
}
IMAGES = {".jpg", ".jpeg", ".png", ".webp", ".avif", ".heic", ".heif", ".tif", ".tiff", ".bmp", ".gif"}


class Engine:
    """Sunucu açıksa ona sorar (modeller zaten bellekte), değilse modelleri burada yükler."""

    def __init__(self, port: int):
        import httpx

        self.http = httpx.Client(base_url=f"http://127.0.0.1:{port}", timeout=600)
        self.local = None
        try:
            if "loaded" not in self.http.get("/api/status").json():
                raise ValueError
        except (httpx.HTTPError, ValueError):
            print("Modeller yükleniyor…", file=sys.stderr)
            from .pipeline import Analyzer

            self.local = Analyzer()
            self.local.load()

    def analyze(self, raw: bytes) -> dict:
        from .loader import InputError

        if self.local:
            return self.local.analyze(raw, visuals=False)
        response = self.http.post("/api/analyze", files={"file": raw}, data={"visuals": "false"})
        if response.status_code != 200:
            raise InputError(response.json().get("detail", response.text))
        return response.json()


def summary(report: dict) -> str:
    p = report["probability"]
    lines = [LABELS[report["verdict"]]]
    if p is not None:
        lines.append(f"  Model puanı: %{p * 100:.0f}  ({report['votes']['ai']}/{report['votes']['total']} model AI diyor)")
    lines += [f"  • {e['title']}: {e['detail']}" for e in report["evidence"]]
    if meta := report.get("metadata"):
        marks = [name for key, name in (("exif", "EXIF"), ("xmp", "XMP"), ("iptc", "IPTC"), ("icc", "ICC"), ("c2pa", "C2PA"), ("png_text", "PNG metin"), ("gps", "GPS")) if meta["markers"].get(key)]
        extra = []
        if title := meta["camera"].get("title"):
            extra.append(f"kamera {title}")
        if meta["software"]:
            extra.append(f"yazılım {meta['software'][0]['value']}")
        if meta["keywords"]:
            extra.append(f"{len(meta['keywords'])} etiket")
        lines.append("  Metadata: " + (", ".join(marks) if marks else "boş") + (f" · {' · '.join(extra)}" if extra else ""))
        lines += [f"  ! {n['text']}" for n in meta["notes"] if n["level"] != "info"]
    if report["panels"]:
        lines.append(f"  Ekran görüntüsünde {len(report['panels'])} fotoğraf bulundu; en yüksek puanlı olan esas alındı.")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(prog="isai", description="Görsel yapay zekâ üretimi mi?")
    parser.add_argument("--port", type=int, default=7860)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("api", aliases=["web"], help="arayüzün bağlandığı API sunucusunu aç")
    check = commands.add_parser("bak", help="dosya, klasör ya da adres incele")
    check.add_argument("inputs", nargs="+")
    screen = commands.add_parser("ekran", help="ekrandan alan seçip incele")
    screen.add_argument("--tam", action="store_true", help="alan sormadan bütün ekranı al")
    paste = commands.add_parser("pano", help="panodaki görseli incele")
    login = commands.add_parser("giris", help="SynthID sitesine tarayıcı penceresinde giriş yap (bir kez)")
    login.add_argument("--site", choices=["synthid"], default="synthid", help="Giriş yapılacak site")
    for sub in (check, screen, paste):
        sub.add_argument("--json", action="store_true")
    for sub in (screen, paste):
        sub.add_argument("--bildir", action="store_true", help="sonucu masaüstü bildirimi olarak da göster")
    args = parser.parse_args()

    if args.command == "giris":
        from . import webverify
        from .loader import InputError

        print("Tarayıcı penceresi açılıyor; SynthID’ye Google ya da ChatGPT hesabınla giriş yap…", file=sys.stderr)
        result = webverify.synthid_login(timeout=600)
        if not result.get("ok"):
            sys.exit(result.get("error") or "Giriş tamamlanmadı.")
        print("Giriş kaydedildi. Artık SynthID kontrolleri otomatik çalışabilir.")
        return

    if args.command in ("api", "web"):
        import uvicorn

        from .server import create_app

        print(f"API: http://127.0.0.1:{args.port}  (arayüz: site/ içinde `npm run dev`)")
        uvicorn.run(create_app(), host="127.0.0.1", port=args.port, log_level="warning")
        return

    from . import capture
    from .loader import InputError, fetch

    try:
        if args.command == "bak":
            items = []
            for name in args.inputs:
                path = Path(name)
                if name.startswith(("http://", "https://")):
                    items.append((name, lambda n=name: fetch(n)))
                elif path.is_dir():
                    items += [(str(p), p.read_bytes) for p in sorted(path.rglob("*")) if p.suffix.lower() in IMAGES]
                else:
                    items.append((name, path.read_bytes))
        else:
            # Görüntü, modeller yüklenmeden önce alınır; ekran o arada değişebilir.
            raw = capture.screenshot(not args.tam) if args.command == "ekran" else capture.clipboard()
            items = [(args.command, lambda: raw)]
    except InputError as error:
        sys.exit(str(error))
    engine, results, failed = Engine(args.port), {}, False
    for name, read in items:
        try:
            results[name] = report = engine.analyze(read())
        except (InputError, OSError) as error:
            failed = True
            results[name] = {"error": str(error)}
            print(f"{name}\n  HATA: {error}\n", file=sys.stderr)
            continue
        if not args.json:
            print(f"{name}\n{summary(report)}\n")
        if getattr(args, "bildir", False) and shutil.which("notify-send"):
            title, _, body = summary(report).partition("\n")
            subprocess.run(["notify-send", "-a", "isai", title, body])
    if args.json:
        print(json.dumps(results, ensure_ascii=False, indent=2))
    sys.exit(1 if failed else 0)
