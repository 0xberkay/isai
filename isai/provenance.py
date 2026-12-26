"""Dosyanın kendi söylediği: C2PA içerik kimliği, EXIF/IPTC/XMP ve gömülü üretim parametreleri."""

import io
import json
import re
import shutil
import subprocess
from functools import lru_cache
from pathlib import Path

from PIL import Image

from . import metadata

AI_SOURCE = {
    "trainedAlgorithmicMedia": "generated",
    "compositeWithTrainedAlgorithmicMedia": "edited",
    "algorithmicMedia": None,
}

METADATA_REASONS = {
    "synthid": ("generated", "C2PA kaydı SynthID filigranı bildiriyor"),
    "ai-generated": ("generated", "Dosya kendini yapay zekâ üretimi olarak etiketliyor"),
    "ai-edited": ("edited", "Dosya yapay zekâ ile düzenlendiğini bildiriyor"),
    "stable-diffusion": ("generated", "Stable Diffusion üretim parametreleri"),
    "comfyui": ("generated", "ComfyUI iş akışı"),
    "novelai": ("generated", "NovelAI imzası"),
    "invokeai": ("generated", "InvokeAI kaydı"),
    "stability-ai": ("generated", "Stability AI kaydı"),
    "grok": ("generated", "Grok (xAI) imzası"),
    "ideogram": ("generated", "Ideogram etiketi"),
    "aigc-label": ("generated", "Çin AIGC etiketi (GB 45438-2025)"),
    "civitai": ("generated", "Civitai etiketi"),
    "reve": ("generated", "Reve etiketi"),
    "claude": (None, "Claude tarafından sağlanan dosya"),
    "microsoft": ("generated", "Microsoft Bing/Designer etiketi"),
    "recraft": ("generated", "Recraft imzası"),
    "samsung": ("edited", "Samsung Galaxy AI düzenlemesi"),
    "dreamina": ("generated", "Dreamina (ByteDance) kaydı"),
}

# Yalnızca "bu dosyayı ne üretti" anlamı taşıyan alanlarda aranır; açıklama metninde geçmesi yetmez.
CREATOR_FIELDS = {
    "Software", "CreatorTool", "Generator", "Credit", "Make", "Model", "Artist", "Creator", "Source",
    "ProcessingSoftware", "HistorySoftwareAgent", "Claim_Generator", "Claim_Generator_InfoName", "AISystemUsed",
}
GENERATORS = {
    "Midjourney": r"midjourney",
    "OpenAI": r"\bopenai\b|dall[·\-\s]?e|chatgpt|gpt-?image|gpt-4o",
    "Google AI": r"google ai|gemini|\bimagen\b|nano banana",
    "Adobe Firefly": r"firefly",
    "Stable Diffusion": r"stable[\s-]?diffusion|automatic1111|sd[\s-]?webui|\bfooocus\b",
    "FLUX / Black Forest Labs": r"black forest labs|\bflux[.\s-]?[12]\b",
    "ComfyUI": r"comfyui",
    "InvokeAI": r"invoke\s?ai",
    "NovelAI": r"novelai",
    "Leonardo.Ai": r"leonardo\.?\s?ai",
    "Ideogram": r"ideogram",
    "Recraft": r"recraft",
    "Krea": r"\bkrea\b",
    "Runway": r"runwayml|\brunway\b",
    "Grok / xAI": r"\bgrok\b|\bxai\b",
    "Seedream / Dreamina": r"seedream|dreamina|jimeng",
    "Qwen Image": r"qwen",
    "Kling": r"\bkling\b",
    "Draw Things": r"draw things",
    "Playground": r"playground ai|playgroundai",
    "Reve": r"reve\.art",
    "Bing Image Creator": r"bing image creator|microsoft designer",
    "Amazon Nova / Titan": r"amazon (?:nova|titan)",
}
MIDJOURNEY_DESC = re.compile(r"--(?:v|ar|stylize|niji|chaos)\s+\S+.*Job ID:\s*[0-9a-f-]{36}|Job ID:\s*[0-9a-f]{8}-[0-9a-f]{4}", re.S)
MIME = {"JPEG": "image/jpeg", "MPO": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp", "AVIF": "image/avif",
        "HEIF": "image/heif", "TIFF": "image/tiff", "GIF": "image/gif"}


def generators_in(text: str) -> list[str]:
    return [name for name, pattern in GENERATORS.items() if re.search(pattern, text, re.I)]


@lru_cache
def c2pa_context():
    """Resmî C2PA güven listeleri pakete dahildir. Uzak manifest ve OCSP kapalıdır: dosyadaki bir adres istek yaptıramaz."""
    import c2pa

    trust = Path(__file__).parent / "trust"
    anchors = "\n".join((trust / f"{name}.pem").read_text() for name in ("C2PA-TRUST-LIST", "C2PA-TSA-TRUST-LIST"))
    return c2pa.Context(c2pa.Settings.from_dict({
        "trust": {"trust_anchors": anchors},
        "verify": {"verify_trust": True, "verify_timestamp_trust": True, "remote_manifest_fetch": False, "ocsp_fetch": False},
    }))


def read_c2pa(raw: bytes, fmt: str) -> dict | None:
    """Manifest yoksa None. İmza geçerliliği, imzalayanın güvenilirliğinden ayrı bildirilir."""
    mime = MIME.get(fmt)
    if not mime:
        return None
    import c2pa

    try:
        with c2pa.Reader(mime, io.BytesIO(raw), context=c2pa_context()) as reader:
            store = json.loads(reader.json())
    except c2pa.C2paError as error:
        if "ManifestNotFound" in str(error) or "JumbfNotFound" in str(error) or "no JUMBF" in str(error):
            return None
        return {"error": str(error)[:300]}
    return summarize_c2pa(store)


def summarize_c2pa(store: dict) -> dict:
    manifests = store.get("manifests", {})
    active = manifests.get(store.get("active_manifest"), {})
    actions, kinds = [], set()
    for manifest in manifests.values():
        for assertion in manifest.get("assertions", []):
            if not assertion.get("label", "").startswith("c2pa.actions"):
                continue
            for action in assertion.get("data", {}).get("actions", []):
                source = str(action.get("digitalSourceType") or "").rsplit("/", 1)[-1]
                agent = action.get("softwareAgent")
                agent = agent.get("name") if isinstance(agent, dict) else agent
                actions.append({"action": action.get("action"), "source": source or None, "agent": agent})
                if AI_SOURCE.get(source):
                    kinds.add(AI_SOURCE[source])
    info = active.get("claim_generator_info") or [{}]
    signature = active.get("signature_info", {})
    return {
        "state": store.get("validation_state"),
        "generator": active.get("claim_generator") or info[0].get("name"),
        "issuer": signature.get("issuer"),
        "signer": signature.get("common_name"),
        "time": signature.get("time"),
        "actions": actions[:20],
        "ai": "edited" if "edited" in kinds else "generated" if kinds else None,
        "problems": [s.get("code") for s in store.get("validation_status", [])][:8],
    }


def read_exif(raw: bytes) -> dict:
    tool = shutil.which("exiftool")
    if not tool:
        return {}
    try:
        run = subprocess.run([tool, "-j", "-G1", "-n", "-charset", "iptc=utf8", "-api", "largefilesupport=1", "-"], input=raw, capture_output=True, timeout=30)
        data = json.loads(run.stdout)[0]
    except (subprocess.TimeoutExpired, ValueError, IndexError):
        return {}
    skip = ("ExifTool:", "System:", "File:", "SourceFile")
    return {k: v for k, v in data.items() if not k.startswith(skip) and not str(v).startswith("(Binary data")}


def parse_a1111(text: str) -> dict:
    head, _, settings = text.rpartition("\nSteps: ")
    if not settings:
        return {}
    prompt, _, negative = head.partition("\nNegative prompt: ")
    out = {"prompt": prompt.strip(), "negative": negative.strip() or None}
    for key, value in re.findall(r"([\w ]+): ([^,]+)", "Steps: " + settings):
        out[key.strip().lower()] = value.strip()
    return {k: v for k, v in out.items() if v and k in ("prompt", "negative", "steps", "sampler", "cfg scale", "seed", "model", "size")}


def parse_comfy(text: str) -> dict:
    try:
        graph = json.loads(text)
    except ValueError:
        return {}
    if not isinstance(graph, dict):
        return {}
    prompts, models = [], []
    for node in graph.values():
        if not isinstance(node, dict) or not isinstance(node.get("inputs"), dict):
            continue
        for key, value in node["inputs"].items():
            if not isinstance(value, str) or not value.strip():
                continue
            if key in ("text", "prompt", "text_g", "clip_l", "t5xxl"):
                prompts.append(value.strip())
            elif key in ("ckpt_name", "unet_name", "model_name"):
                models.append(value)
    out = {"prompt": "\n".join(dict.fromkeys(prompts)), "model": ", ".join(dict.fromkeys(models))}
    return {k: v for k, v in out.items() if v}


def generation_params(info: dict, exif: dict) -> dict:
    """PNG metin alanlarında ya da EXIF yorumunda duran prompt, model ve seed."""
    texts = {k: v for k, v in info.items() if isinstance(v, str)}
    comment = next((str(v) for k, v in exif.items() if k.endswith(":UserComment")), "")
    for candidate in (texts.get("parameters", ""), comment):
        if parsed := parse_a1111(candidate):
            return parsed
    if parsed := parse_comfy(texts.get("prompt", "")):
        return parsed
    return {}


def inspect(raw: bytes, image: Image.Image) -> dict:
    exif = read_exif(raw)
    named = {}
    for key, value in exif.items():
        group, _, field = key.partition(":")
        if field in CREATOR_FIELDS or group in ("C2PA", "JUMBF") and "generator" in field.lower():
            for generator in generators_in(str(value)):
                named.setdefault(generator, f"{key} = {str(value)[:120]}")
    for key, value in exif.items():
        if key.split(":")[-1] in ("Description", "ImageDescription", "Caption-Abstract") and MIDJOURNEY_DESC.search(str(value)):
            named.setdefault("Midjourney", f"{key}: iş kimliği")
    credentials = read_c2pa(raw, image.format or "")
    meta = metadata.summarize(image, exif, raw)
    meta["markers"]["c2pa"] = meta["markers"]["c2pa"] or bool(credentials and not credentials.get("error"))
    return {
        "c2pa": credentials,
        "generators": [{"name": k, "evidence": v} for k, v in named.items()],
        "camera": meta["camera"],
        "params": generation_params(image.info, exif),
        "metadata": meta,
    }
