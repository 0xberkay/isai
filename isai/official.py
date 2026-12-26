"""OpenAI'ın resmî köken denetimi. Görsel dışarı gider; yalnızca kullanıcı açıkça isterse çağrılır."""

import os

import httpx

from . import env
from .loader import InputError, open_image
from .provenance import MIME

ENDPOINT = "https://api.openai.com/v1/content_provenance_checks"
ACCEPTED = {"image/png", "image/jpeg", "image/webp", "image/gif"}


def key() -> str:
    env.load()
    return os.environ.get("OPENAI_API_KEY", "").strip()


def available() -> bool:
    return bool(key())


def check_openai(raw: bytes, transport: httpx.BaseTransport | None = None) -> dict:
    if not available():
        raise InputError("OPENAI_API_KEY tanımlı değil; proje klasöründeki .env dosyasına ekleyip sunucuyu yeniden başlatın.")
    mime = MIME.get(open_image(raw)[0].format or "")
    if mime not in ACCEPTED or len(raw) > 50 * 1024 * 1024:
        raise InputError("OpenAI yalnızca 50 MB'a kadar PNG, JPEG, WebP ve GIF kabul ediyor.")
    try:
        with httpx.Client(timeout=90, transport=transport) as client:
            # Dosya adı kişisel bilgi taşıyabileceği için gönderilmez.
            response = client.post(ENDPOINT, headers={"Authorization": f"Bearer {key()}"},
                                   files={"file": ("image", raw, mime)})
    except httpx.HTTPError as error:
        raise InputError(f"OpenAI'a ulaşılamadı: {type(error).__name__}") from None
    if response.status_code != 200:
        reason = {401: "API anahtarı geçersiz.", 404: "Bu hesabın erişimi yok.", 429: "İstek sınırı doldu; biraz sonra yeniden deneyin."}
        raise InputError("OpenAI: " + reason.get(response.status_code, f"dosya denetlenemedi (HTTP {response.status_code})."))
    results = response.json().get("results", [])
    return {"detected": any(r.get("outcome") == "detected" for r in results), "results": results}
