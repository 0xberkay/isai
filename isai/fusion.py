"""Model puanlarını tek olasılığa, bütün kanıtları tek sonuca indirger."""

import json
import math
from pathlib import Path

CALIBRATION = json.loads((Path(__file__).parent / "calibration.json").read_text())
CLIP = CALIBRATION["clip"]


def sigmoid(x: float) -> float:
    return 1 / (1 + math.exp(-max(-60, min(60, x))))


def fuse(logits: dict[str, float]) -> float | None:
    """Kalibre edilmiş ağırlıklı toplam. Yüklenemeyen modelin ağırlığı kalanlara dağıtılır."""
    weights = CALIBRATION["weights"]
    present = {k: w for k, w in weights.items() if k in logits}
    total = sum(present.values())
    if not total:
        return None
    scale = sum(weights.values()) / total
    score = sum(w * max(-CLIP, min(CLIP, logits[k])) for k, w in present.items())
    return sigmoid(CALIBRATION["bias"] + scale * score)


def objections(logits: dict[str, float]) -> list[str]:
    """Gerçek fotoğrafta nadiren yanılan modellerden, AI olduğundan çok emin olanlar."""
    return [k for k, limit in CALIBRATION["objection"].items() if logits.get(k, -math.inf) >= limit]


def verdict(probability: float | None, evidence: list[dict], objecting=False) -> str:
    """Dosyada açık işaret varsa o belirler; yoksa modeller konuşur. İşaret yokluğu gerçeklik kanıtı sayılmaz."""
    kinds = {e["kind"] for e in evidence}
    if "generated" in kinds:
        return "proven_ai"
    if "edited" in kinds:
        return "ai_edited"
    if probability is None:
        return "unknown"
    if probability >= CALIBRATION["high"]:
        return "likely_ai"
    return "uncertain" if objecting or probability >= CALIBRATION["low"] else "likely_real"
