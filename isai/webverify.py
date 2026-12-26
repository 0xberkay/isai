"""Resmî doğrulama sitelerini (openai.com/verify, synthid.com) Playwright ile kullanır.

Görsel yalnızca inceleme başlatıldığında ve kullanıcı otomatik gönderimi kapatmadıysa
bu sitelere yüklenir. SynthID sonuç için Google/ChatGPT oturumu ister; oturum bu
bilgisayardaki kalıcı tarayıcı klasöründe saklanır.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

from . import env
from .loader import InputError, open_image

SITES = {"openai": "https://openai.com/verify/", "synthid": "https://synthid.com/"}
LOCK = {"openai": threading.Lock(), "synthid": threading.Lock()}
LOGIN_LOCK = threading.Lock()
LOGIN = {"running": False, "ok": False, "error": None}

# openai.com/verify yalnızca bu biçimleri kabul eder; synthid.com daha fazlasını kabul eder.
ACCEPTED = {
    "openai": {"PNG", "JPEG", "WEBP", "GIF"},
    "synthid": {"PNG", "JPEG", "WEBP", "GIF", "BMP", "AVIF", "HEIF", "TIFF"},
}
EXT = {"PNG": "png", "JPEG": "jpg", "WEBP": "webp", "GIF": "gif", "BMP": "bmp", "AVIF": "avif", "HEIF": "heic", "TIFF": "tif"}
OPENAI_POSITIVE = ("Generated with OpenAI tools", "Processed with OpenAI tools")
OPENAI_NEGATIVE = "No OpenAI signals detected"
OPENAI_SIGNALS = ("SynthID", "Content Credentials")
SYNTHID_ABSTAIN = {
    "not_detected": "Bu, görselin gerçek olduğunu veya başka bir yapay zekâ modeliyle üretilmediğini göstermez.",
    "abstention": "SynthID bu görsel için sonuç veremedi.",
    "empty": "Dosya boş görünüyor.",
    "low_resolution": "Görselin çözünürlüğü çok düşük.",
    "not_enough_detail": "Görselde filigranı algılamak için yeterli ayrıntı yok.",
    "low_quality": "Görselin kalitesi çok düşük.",
    "possible_tampering": "Görselde olası değiştirme izi var; sonuç güvenilir değil.",
    "audio_too_long": "Ses dosyası çok uzun.",
    "video_too_long": "Video çok uzun.",
}
SYNTHID_ERRORS = {
    "error": "SynthID kontrolü tamamlanamadı.",
    "image_quota_error": "SynthID günlük kullanım sınırına ulaşıldı; yarın tekrar deneyin.",
    "audio_quota_error": "SynthID günlük kullanım sınırına ulaşıldı; yarın tekrar deneyin.",
    "video_quota_error": "SynthID günlük kullanım sınırına ulaşıldı; yarın tekrar deneyin.",
}
CONFIDENCE = {"Very high": "very_high", "High": "high", "Medium": "medium"}


class SigninRequired(InputError):
    """SynthID sonuç için oturum açılması gerekiyor."""


def _flag(name: str, default: bool) -> bool:
    env.load()
    value = os.environ.get(name)
    if value is None or not value.strip():
        return default
    return value.strip().lower() not in ("0", "false", "no", "off", "hayır", "hayir")


def auto_enabled() -> bool:
    """Görsel, inceleme bitince resmî sitelere kendiliğinden yüklensin mi?"""
    return _flag("ISAI_OFFICIAL_AUTO", True)


def headed() -> bool:
    return _flag("ISAI_BROWSER_HEADED", False)


def profile_dir(site: str) -> Path:
    env.load()
    custom = os.environ.get("ISAI_BROWSER_PROFILE", "").strip()
    if custom:
        root = Path(custom).expanduser()
    else:
        root = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "isai" / "browser"
    path = root / site
    path.mkdir(parents=True, exist_ok=True)
    return path


def _playwright():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        raise InputError("Playwright kurulu değil. `uv sync` ve `uv run playwright install chromium` çalıştırın.") from None
    return sync_playwright


def _chrome_path() -> str | None:
    for name in ("google-chrome-stable", "google-chrome"):
        path = shutil.which(name)
        if path:
            return path
    for path in ("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",):
        if Path(path).is_file():
            return path
    return None


def _chrome_major(path: str | None) -> str:
    if not path:
        return "131"
    try:
        out = subprocess.run([path, "--version"], capture_output=True, text=True, timeout=5).stdout
        found = re.search(r"(\d+)\.", out)
        return found.group(1) if found else "131"
    except (OSError, subprocess.SubprocessError):
        return "131"


def _user_agent() -> str:
    env.load()
    if value := os.environ.get("ISAI_BROWSER_UA", "").strip():
        return value
    major = _chrome_major(_chrome_path())
    if sys.platform == "darwin":
        platform = "Macintosh; Intel Mac OS X 10_15_7"
    elif sys.platform == "win32":
        platform = "Windows NT 10.0; Win64; x64"
    else:
        platform = "X11; Linux x86_64"
    return f"Mozilla/5.0 ({platform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{major}.0.0.0 Safari/537.36"


class _Session:
    """Playwright bağlamı + onunla birlikte açılan sanal ekranın temizliği."""

    def __init__(self, context, display: subprocess.Popen | None = None):
        self._context = context
        self._display = display

    def __getattr__(self, name):
        return getattr(self._context, name)

    def close(self):
        try:
            self._context.close()
        finally:
            if self._display is not None:
                self._display.terminate()
                try:
                    self._display.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    self._display.kill()
                self._display = None


def _virtual_display() -> tuple[subprocess.Popen | None, dict | None]:
    """Xvfb varsa görünmez bir X ekranı açar. OpenAI Verify, başsız (headless) tarayıcıda
    Turnstile yüzünden hata verdiği için otomasyon görünür tarayıcıyı sanal ekranda çalıştırır."""
    xvfb = shutil.which("Xvfb")
    if not xvfb:
        return None, None
    try:
        read_fd, write_fd = os.pipe()
        proc = subprocess.Popen(
            [xvfb, "-displayfd", str(write_fd), "-screen", "0", "1440x1000x24", "-nolisten", "tcp"],
            pass_fds=(write_fd,), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        os.close(write_fd)
        with os.fdopen(read_fd, "r", encoding="utf-8") as pipe:
            number = pipe.readline().strip()
        if not number or proc.poll() is not None:
            proc.terminate()
            return None, None
        env = {**os.environ, "DISPLAY": f":{number}"}
        env.pop("WAYLAND_DISPLAY", None)
        return proc, env
    except (OSError, subprocess.SubprocessError):
        return None, None


def _launch(p, site: str, headless: bool) -> _Session:
    """Kalıcı profille tarayıcı açar. Otomasyon istekleri sanal ekranda görünür Chrome ile
    çalışır; masaüstü penceresi açılmaz."""
    from playwright.sync_api import Error as PlaywrightError

    options = dict(
        user_data_dir=str(profile_dir(site)),
        headless=headless,
        accept_downloads=False,
        viewport={"width": 1366, "height": 900},
        locale="en-US",
        user_agent=_user_agent(),
        args=["--disable-blink-features=AutomationControlled", "--no-first-run", "--no-default-browser-check"],
        ignore_default_args=["--enable-automation"],
    )
    display = None
    if headless:
        display, display_env = _virtual_display()
        if display is not None:
            options["headless"] = False
            options["env"] = display_env
        elif os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY"):
            # Xvfb yoksa ama masaüstü oturumu varsa yine görünür tarayıcı dene.
            options["headless"] = False
    attempts = [{"channel": "chrome"}] if _chrome_path() else []
    attempts.append({"channel": "chromium"})
    last = None
    for extra in attempts:
        try:
            return _Session(p.chromium.launch_persistent_context(**options, **extra), display)
        except PlaywrightError as error:
            last = error
            text = str(error)
            if "Executable doesn't exist" in text or "playwright install" in text or "Chromium distribution" in text:
                continue
            _stop_display(display)
            raise InputError(_friendly(error)) from None
    _stop_display(display)
    if "playwright install" in str(last) or "Executable doesn't exist" in str(last) or "Chromium distribution" in str(last):
        raise InputError("Playwright tarayıcısı kurulu değil. Terminalde `uv run playwright install chromium` çalıştırın.")
    raise InputError(_friendly(last))


def _wait_signed_in(page, timeout: float = 15.0) -> bool:
    """Firebase oturumu IndexedDB'den gecikmeli geri yüklenebilir; kısa aralıklarla bekle."""
    deadline = time.monotonic() + timeout
    while True:
        if _signed_in(page):
            return True
        if time.monotonic() >= deadline:
            return False
        page.wait_for_timeout(300)


def _stop_display(display: subprocess.Popen | None) -> None:
    if display is None:
        return
    display.terminate()
    try:
        display.wait(timeout=5)
    except subprocess.TimeoutExpired:
        display.kill()


def _friendly(error: Exception) -> str:
    text = str(error)
    name = type(error).__name__
    if "Timeout" in name or "Timeout" in text:
        return "Site zamanında yanıt vermedi."
    if "Target page, context or browser has been closed" in text or "Target closed" in text:
        return "Tarayıcı penceresi kapandı."
    if "Missing X server" in text or "DISPLAY" in text or "$WAYLAND_DISPLAY" in text:
        return "Grafik oturumu bulunamadı; giriş penceresi açılamadı."
    if "Executable doesn't exist" in text or "playwright install" in text:
        return "Playwright tarayıcısı kurulu değil. Terminalde `uv run playwright install chromium` çalıştırın."
    first = text.strip().splitlines()[0] if text.strip() else name
    return f"Tarayıcı otomasyonu başarısız oldu: {first[:200]}"


def _upload_file(raw: bytes, site: str, folder: str) -> Path:
    """Görseli siteye yüklenecek dosyaya yazar; biçim desteklenmiyorsa PNG'ye çevirir."""
    original, image = open_image(raw)
    fmt = (original.format or "").upper()
    if fmt == "MPO":
        fmt = "JPEG"
    if fmt in ACCEPTED[site]:
        path = Path(folder) / f"gorsel.{EXT.get(fmt, 'img')}"
        path.write_bytes(raw)
    else:
        path = Path(folder) / "gorsel.png"
        image.save(path, "PNG")
    return path


def parse_openai(text: str) -> dict:
    """openai.com/verify sonuç bölümünün metnini yapıya çevirir."""
    positive = next((title for title in OPENAI_POSITIVE if title in text), None)
    negative = OPENAI_NEGATIVE in text
    if not positive and not negative:
        raise InputError("OpenAI sonuç sayfası okunamadı.")
    signals = []
    for name in OPENAI_SIGNALS:
        if f"{name} not detected" in text:
            signals.append({"name": name, "detected": False})
        elif f"{name} detected" in text:
            signals.append({"name": name, "detected": True})
    return {
        "site": "openai",
        "detected": bool(positive),
        "headline": positive or OPENAI_NEGATIVE,
        "signals": signals,
    }


def parse_synthid(status: str, text: str, partner: str = "") -> dict:
    """synthid.com sonuç sayfasının durum özniteliğini ve metnini yapıya çevirir."""
    status = (status or "").strip()
    if status in SYNTHID_ERRORS:
        raise InputError(SYNTHID_ERRORS[status])
    if status not in ("detected", "not_detected", *SYNTHID_ABSTAIN):
        raise InputError("SynthID sonucu okunamadı.")
    found = re.search(r"\b(Very high|High|Medium) confidence\b", text)
    confidence = CONFIDENCE.get(found.group(1)) if found else None
    c2pa = None
    if "No Content Credentials were detected" in text:
        c2pa = False
    elif "Content Credentials were detected" in text:
        c2pa = True
    return {
        "site": "synthid",
        "detected": status == "detected",
        "status": status,
        "confidence": confidence,
        "c2pa": c2pa,
        "partner": partner.strip() or None,
        "note": SYNTHID_ABSTAIN.get(status),
    }


def _synthid_status_from_text(text: str) -> str | None:
    """SynthID arayüzünde durum özniteliği yoksa sonucu sayfa metninden çıkarır."""
    if re.search(r"SynthID was not detected", text, re.IGNORECASE):
        return "not_detected"
    if re.search(r"SynthID was detected|\bWatermark detected\b", text, re.IGNORECASE):
        return "detected"
    return None


def _signed_in(page) -> bool:
    """SynthID'nin Firebase oturumu kalıcı profilde var mı?"""
    return bool(page.evaluate("""async () => {
      try {
        const dbs = await indexedDB.databases();
        if (!dbs.some((d) => d.name === 'firebaseLocalStorageDb')) return false;
        const db = await new Promise((resolve, reject) => {
          const request = indexedDB.open('firebaseLocalStorageDb');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        const keys = await new Promise((resolve) => {
          try {
            const tx = db.transaction('firebaseLocalStorage', 'readonly');
            const request = tx.objectStore('firebaseLocalStorage').getAllKeys();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => resolve([]);
          } catch (error) {
            resolve([]);
          }
        });
        db.close();
        return keys.some((key) => String(key).startsWith('firebase:authUser:'));
      } catch (error) {
        return false;
      }
    }"""))


def _openai_error_from_page(text: str) -> InputError:
    if re.search(r"maximum number of requests|try again later|rate limit", text, re.I):
        return InputError("OpenAI doğrulaması istek sınırına takıldı; biraz sonra tekrar deneyin.")
    if "Something went wrong" in text:
        return InputError("OpenAI doğrulaması şu an yanıt vermiyor (site hatası); biraz sonra tekrar deneyin.")
    return InputError("OpenAI doğrulama sonucu alınamadı.")


def check_openai_web(raw: bytes) -> dict:
    """Görseli openai.com/verify sitesine yükler ve sonucu döndürür."""
    sync_playwright = _playwright()
    from playwright.sync_api import Error as PlaywrightError
    from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

    with LOCK["openai"]:
        with sync_playwright() as p, tempfile.TemporaryDirectory(prefix="isai-") as folder:
            path = _upload_file(raw, "openai", folder)
            try:
                context = _launch(p, "openai", headless=not headed())
            except InputError:
                raise
            context.set_default_timeout(30_000)
            try:
                page = context.pages[0] if context.pages else context.new_page()
                page.goto(SITES["openai"], wait_until="domcontentloaded", timeout=60_000)
                try:
                    page.wait_for_selector('input[type="file"]', state="attached", timeout=45_000)
                except PlaywrightTimeoutError:
                    title = page.title()
                    if "moment" in title.lower() or "cloudflare" in page.content().lower():
                        raise InputError("OpenAI Cloudflare doğrulamasını geçemedi; `ISAI_BROWSER_HEADED=1` ile tekrar deneyin.") from None
                    raise InputError("OpenAI doğrulama sayfası açılamadı.") from None
                heading = None
                for attempt in range(2):
                    # Turnstile bileşeni görünmeden önce yükleme hata veriyor; sayfanın oturmasını bekle.
                    page.wait_for_timeout(4000)
                    page.locator('input[type="file"]').first.set_input_files(str(path))
                    try:
                        found = page.wait_for_function("""() => {
                          const titles = ['No OpenAI signals detected', 'Generated with OpenAI tools', 'Processed with OpenAI tools'];
                          const heading = Array.from(document.querySelectorAll('h1, h2, h3, h4'))
                            .find((node) => titles.includes((node.textContent || '').trim()));
                          if (heading) return heading.textContent.trim();
                          const main = document.querySelector('main') || document.body;
                          const text = main ? main.innerText : '';
                          if (/maximum number of requests|try again later|Something went wrong/i.test(text)) return 'ERROR:' + text;
                          return false;
                        }""", timeout=90_000)
                    except PlaywrightTimeoutError:
                        raise _openai_error_from_page(page.locator("body").inner_text()) from None
                    heading = found.json_value()
                    if not (isinstance(heading, str) and heading.startswith("ERROR:")):
                        break
                    if attempt == 0 and "Something went wrong" in heading:
                        page.goto(SITES["openai"], wait_until="domcontentloaded", timeout=60_000)
                        page.wait_for_selector('input[type="file"]', state="attached", timeout=45_000)
                        continue
                    raise _openai_error_from_page(heading)
                view = page.get_by_role("button", name="View details")
                if view.count():
                    view.first.click()
                    try:
                        page.wait_for_function("""() => {
                          const text = document.body.innerText;
                          return /SynthID (not )?detected|Content Credentials (not )?detected|not applicable/.test(text);
                        }""", timeout=5_000)
                    except PlaywrightTimeoutError:
                        pass
                text = page.evaluate("""() => {
                  const titles = ['No OpenAI signals detected', 'Generated with OpenAI tools', 'Processed with OpenAI tools'];
                  const heading = Array.from(document.querySelectorAll('h1, h2, h3, h4'))
                    .find((node) => titles.includes((node.textContent || '').trim()));
                  const section = heading ? (heading.closest('section') || document.body) : document.body;
                  return section.innerText || '';
                }""")
                return parse_openai(text)
            except InputError:
                raise
            except PlaywrightError as error:
                raise InputError(_friendly(error)) from None
            finally:
                try:
                    context.close()
                except PlaywrightError:
                    pass


def check_synthid_web(raw: bytes) -> dict:
    """Görseli synthid.com sitesine yükler ve sonucu döndürür."""
    sync_playwright = _playwright()
    from playwright.sync_api import Error as PlaywrightError
    from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

    with LOCK["synthid"]:
        with sync_playwright() as p, tempfile.TemporaryDirectory(prefix="isai-") as folder:
            path = _upload_file(raw, "synthid", folder)
            context = _launch(p, "synthid", headless=not headed())
            context.set_default_timeout(30_000)
            try:
                page = context.pages[0] if context.pages else context.new_page()
                page.goto(SITES["synthid"], wait_until="domcontentloaded", timeout=60_000)
                try:
                    page.wait_for_selector('input[type="file"]', state="attached", timeout=45_000)
                except PlaywrightTimeoutError:
                    raise InputError("SynthID sayfası açılamadı.") from None
                if not _wait_signed_in(page):
                    raise SigninRequired("SynthID için oturum açmalısın.")
                page.wait_for_timeout(1200)  # Firebase kimlik belirteci yenilenene kadar bekle
                page.locator('input[type="file"]').first.set_input_files(str(path))
                deadline = time.monotonic() + 120
                info = {}
                while time.monotonic() < deadline:
                    info = page.evaluate("""() => {
                      const node = document.querySelector('[detectionstatus]');
                      const dialogs = Array.from(document.querySelectorAll('[role=dialog], mat-dialog-container'))
                        .map((dialog) => dialog.innerText || '');
                      const body = document.body ? document.body.innerText : '';
                      return {
                        status: node ? node.getAttribute('detectionstatus') : null,
                        partner: node ? (node.getAttribute('partnername') || '') : '',
                        signin: dialogs.some((text) => /Please sign in before detection/i.test(text))
                          || /Please sign in before detection/i.test(body),
                        text: body,
                      };
                    }""")
                    if info.get("signin"):
                        raise SigninRequired("SynthID için oturum açmalısın.")
                    status = info.get("status") or _synthid_status_from_text(info.get("text") or "")
                    if status and status not in ("idle", "detecting"):
                        break
                    page.wait_for_timeout(1000)
                else:
                    raise InputError("SynthID sonucu zaman aşımına uğradı.")
                text = page.locator("body").inner_text()
                status = info.get("status") or _synthid_status_from_text(info.get("text") or "") or ""
                return parse_synthid(status, text, info.get("partner") or "")
            except InputError:
                raise
            except PlaywrightError as error:
                raise InputError(_friendly(error)) from None
            finally:
                try:
                    context.close()
                except PlaywrightError:
                    pass


def synthid_login(timeout: float = 300.0) -> dict:
    """Görünür bir tarayıcı açar; kullanıcı SynthID'ye giriş yapınca oturumu kaydedip kapatır."""
    sync_playwright = _playwright()
    from playwright.sync_api import Error as PlaywrightError

    if headed() is False and not os.environ.get("DISPLAY") and not os.environ.get("WAYLAND_DISPLAY") and sys.platform.startswith("linux"):
        return {"ok": False, "error": "Grafik oturumu bulunamadı; giriş penceresi açılamadı."}
    with LOCK["synthid"]:
        with sync_playwright() as p:
            try:
                context = _launch(p, "synthid", headless=False)
            except InputError as error:
                return {"ok": False, "error": str(error)}
            try:
                page = context.pages[0] if context.pages else context.new_page()
                page.goto(SITES["synthid"], wait_until="domcontentloaded", timeout=60_000)
                deadline = time.monotonic() + timeout
                while time.monotonic() < deadline:
                    if not context.pages:
                        return {"ok": False, "error": "Giriş penceresi kapatıldı."}
                    if _signed_in(page):
                        page.wait_for_timeout(1500)
                        return {"ok": True}
                    page.wait_for_timeout(1000)
                return {"ok": False, "error": "Süre doldu; giriş tamamlanmadı."}
            except PlaywrightError as error:
                if "Target page, context or browser has been closed" in str(error) or "Target closed" in str(error):
                    return {"ok": False, "error": "Giriş penceresi kapatıldı."}
                return {"ok": False, "error": _friendly(error)}
            finally:
                try:
                    context.close()
                except PlaywrightError:
                    pass


def start_synthid_login() -> dict:
    with LOGIN_LOCK:
        if LOGIN["running"]:
            return {"running": True}
        LOGIN.update(running=True, ok=False, error=None)

    def work():
        try:
            result = synthid_login()
            with LOGIN_LOCK:
                LOGIN.update(running=False, ok=bool(result.get("ok")), error=result.get("error"))
        except Exception as error:  # noqa: BLE001 - arka plan iş parçacığı hatası arayüze taşınır
            with LOGIN_LOCK:
                LOGIN.update(running=False, ok=False, error=_friendly(error))

    threading.Thread(target=work, daemon=True, name="isai-synthid-login").start()
    return {"running": True}


def synthid_login_status() -> dict:
    with LOGIN_LOCK:
        return {key: LOGIN[key] for key in ("running", "ok", "error")}
