"""Görseli güvenle açma ve adresten indirme."""

import io
import ipaddress
import re
import socket
import warnings
from urllib.parse import urljoin, urlparse

import httpx
from PIL import Image, ImageOps, UnidentifiedImageError
from pillow_heif import register_heif_opener

register_heif_opener()
Image.MAX_IMAGE_PIXELS = 80_000_000
MAX_BYTES = 60 * 1024 * 1024


class InputError(ValueError):
    """Kullanıcıya gösterilecek hata."""


def open_image(raw: bytes) -> tuple[Image.Image, Image.Image]:
    """(ham PIL nesnesi, yönü düzeltilmiş RGB kopya)."""
    if len(raw) > MAX_BYTES:
        raise InputError("Dosya 60 MB sınırını aşıyor.")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            original = Image.open(io.BytesIO(raw))
            original.load()
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise InputError("Görsel 80 megapikselden büyük; küçültüp yeniden deneyin.") from None
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError):
        raise InputError("Dosya görsel olarak açılamadı. JPEG, PNG, WebP, AVIF, HEIC, TIFF, GIF veya BMP deneyin.") from None
    image = ImageOps.exif_transpose(original)
    if image.mode in ("RGBA", "LA", "PA") or "transparency" in image.info:
        rgba = image.convert("RGBA")
        image = Image.new("RGB", rgba.size, "white")
        image.paste(rgba, mask=rgba.getchannel("A"))
    image = image.convert("RGB")
    if min(image.size) < 32:
        raise InputError("Görsel çok küçük; kısa kenar en az 32 piksel olmalı.")
    return original, image


def _public(url: str) -> None:
    parts = urlparse(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise InputError("Adres http:// veya https:// ile başlamalı.")
    try:
        infos = socket.getaddrinfo(parts.hostname, parts.port or 443, type=socket.SOCK_STREAM)
    except (socket.gaierror, UnicodeError):
        raise InputError(f"{parts.hostname} bulunamadı.") from None
    if not all(ipaddress.ip_address(i[4][0].split("%")[0]).is_global for i in infos):
        raise InputError("Yerel ağ adreslerinden görsel indirilmez.")


def _get(client: httpx.Client, url: str) -> tuple[str, str, bytes]:
    for _ in range(6):
        _public(url)
        with client.stream("GET", url) as response:
            if response.is_redirect:
                url = urljoin(url, response.headers.get("location", ""))
                continue
            if response.status_code >= 400:
                raise InputError(f"Sunucu görseli vermedi (HTTP {response.status_code}).")
            body = bytearray()
            for chunk in response.iter_bytes():
                body += chunk
                if len(body) > MAX_BYTES:
                    raise InputError("Dosya 60 MB sınırını aşıyor.")
            return url, response.headers.get("content-type", ""), bytes(body)
    raise InputError("Çok fazla yönlendirme.")


def fetch(url: str) -> bytes:
    """Görsel adresi ya da og:image içeren bir sayfa."""
    try:
        with httpx.Client(timeout=20, headers={"User-Agent": "Mozilla/5.0 (image checker)"}) as client:
            final, kind, body = _get(client, url.strip())
            if "html" in kind:
                page = body[:2_000_000].decode("utf-8", "replace")
                tag = next((t for t in re.findall(r"<meta[^>]+>", page) if re.search(r"og:image[\"']", t)), "")
                found = re.search(r"content=[\"']([^\"']+)", tag)
                if not found:
                    raise InputError("Bu sayfada görsel bulunamadı. Görselin kendi adresini yapıştırın.")
                _, _, body = _get(client, urljoin(final, found[1].replace("&amp;", "&")))
            return body
    except httpx.HTTPError as error:
        raise InputError(f"İndirilemedi: {type(error).__name__}") from None
