"""Bir görselin baştan sona incelenmesi."""

import base64
import hashlib
import io
import logging
import threading
import time

import cv2
import numpy as np
from PIL import Image

from . import detectors, forensics, provenance, screens
from .fusion import CALIBRATION, fuse, objections, sigmoid, verdict
from .loader import InputError, open_image
from .watermark import PROVIDERS, SCHEMES, WatermarkWorker
from .watermark.finder import PATTERNS, STAGES, SynthIDFinder

log = logging.getLogger("isai")

# Kırpma aramasında gerçek fotoğraflar eşiği az farkla aşabiliyor (ölçülen en yüksek 8,0).
# Bu gücün altındaki eşleşme, modeller de şüpheli bulmadıysa sonucu tek başına belirlemez.
FINDER_SURE = 8.5


def data_url(image: Image.Image, quality=88) -> str:
    buffer = io.BytesIO()
    image.save(buffer, "WEBP", quality=quality)
    return "data:image/webp;base64," + base64.b64encode(buffer.getvalue()).decode()


class Analyzer:
    def __init__(self):
        self.models, self.failed = {}, {}
        self.stage = "başlatılıyor"
        self.ready = threading.Event()
        self.lock = threading.Lock()
        self.watermarks = WatermarkWorker()
        self.finder = SynthIDFinder()

    def load(self):
        for cls in detectors.ALL:
            self.stage = cls.name
            try:
                self.models[cls.id] = cls()
            except Exception as error:  # bir model yüklenemezse diğerleriyle devam edilir
                log.exception("%s yüklenemedi", cls.id)
                self.failed[cls.id] = f"{type(error).__name__}: {error}"[:300]
        self.stage = "hazır"
        self.ready.set()

    def score(self, images: list[Image.Image]) -> tuple[list[dict[str, float]], dict[str, str]]:
        """Görsel başına {model: logit}."""
        out, errors = [{} for _ in images], {}
        with self.lock:
            for key, model in self.models.items():
                try:
                    values = model.logits(images)
                except Exception as error:
                    log.exception("%s çalışmadı", key)
                    errors[key] = f"{type(error).__name__}: {error}"[:200]
                    continue
                for row, value in zip(out, values):
                    row[key] = value
        return out, errors

    def region_map(self, image: Image.Image) -> Image.Image | None:
        """Smaug'u örtüşen karelerde çalıştırır; hangi bölgenin puanı yükselttiğini gösterir."""
        model = self.models.get("smaug")
        w, h = image.size
        if model is None or min(w, h) < 256:
            return None
        side = max(224, min(w, h) // 2)
        xs = np.unique(np.linspace(0, w - side, max(2, min(7, round(2 * w / side) - 1)), dtype=int))
        ys = np.unique(np.linspace(0, h - side, max(2, min(7, round(2 * h / side) - 1)), dtype=int))
        boxes = [(x, y) for y in ys for x in xs]
        tiles = [image.crop((x, y, x + side, y + side)).resize((528, 528), Image.LANCZOS) for x, y in boxes]
        with self.lock:
            scores = model.raw(tiles).sigmoid().tolist()
        scale = min(1.0, 1400 / max(w, h))
        out_w, out_h = round(w * scale), round(h * scale)
        total, weight = np.zeros((out_h, out_w), np.float32), np.full((out_h, out_w), 1e-6, np.float32)
        for (x, y), score in zip(boxes, scores):
            x0, y0 = round(x * scale), round(y * scale)
            x1, y1 = min(out_w, round((x + side) * scale)), min(out_h, round((y + side) * scale))
            window = np.outer(np.hanning(y1 - y0 + 2)[1:-1], np.hanning(x1 - x0 + 2)[1:-1]).astype(np.float32)
            total[y0:y1, x0:x1] += score * window
            weight[y0:y1, x0:x1] += window
        heat = (np.clip(total / weight, 0, 1) * 255).astype(np.uint8)
        gray = cv2.cvtColor(np.asarray(image.convert("L").resize((out_w, out_h), Image.LANCZOS)), cv2.COLOR_GRAY2RGB)
        color = cv2.cvtColor(cv2.applyColorMap(heat, cv2.COLORMAP_TURBO), cv2.COLOR_BGR2RGB)
        return Image.fromarray(cv2.addWeighted(gray, 0.5, color, 0.5, 0))

    def scan_marks(self, raw: bytes, regions: list[Image.Image], logits: list[dict]) -> tuple[list[dict], dict]:
        """Dosya etiketi ve piksel filigranları. İlk bölge her zaman bütün görseldir."""
        evidence, detail = [], {"synthid": [], "finder": [], "errors": []}
        alive = True
        for index, region in enumerate(regions):
            place = "Bütün görsel" if index == 0 else f"{index}. bölge"
            result = {}
            if alive:
                try:
                    result = self.watermarks.request("scan", region, raw if index == 0 else b"")
                    detail["errors"] += result["errors"]
                except RuntimeError as error:  # yan süreç çalışmasa da SynthID Finder devam eder
                    alive = False
                    detail["errors"].append(str(error))
            if reason := result.get("metadata"):
                kind, title = provenance.METADATA_REASONS.get(reason, ("generated", reason))
                if kind:
                    evidence.append({"kind": kind, "source": "metadata", "reason": reason, "title": title, "detail": "Dosya içindeki kayıt; silinebilir veya elle eklenebilir."})
            scores = {}
            for entry in result.get("synthid") or []:
                detail["synthid"].append({"place": place, **entry, "score": round(entry["score"], 2)})
                if entry["score"] >= entry["threshold"]:
                    scores[entry["provider"]] = max(entry["score"], scores.get(entry["provider"], 0))
            hits = {provider: [f"Şablon eşleşmesi {score:.1f}, eşik 8."] for provider, score in scores.items()}
            probability = fuse(logits[index]) if index < len(logits) and logits[index] else None
            # Kırpma/ölçek araması yavaştır ve yanlış alarmı artırır; yalnızca modeller şüpheliyse yapılır.
            suspicious = (probability or 0) >= 0.5
            model_trace = None
            try:
                found = self.finder.check(region, wide=suspicious and not hits)
                detail["finder"].append({"place": place, **found, "score": round(found["score"], 2)})
                if found["found"]:
                    provider, model, is_synthid = PATTERNS[found["found"]]
                    how = f"SynthID Finder: {model} deseni {STAGES[found['stage']]}, güç {found['score']:.1f}, eşik {found['threshold']:.1f}."
                    if found["stage"] != "whole" and found["score"] < FINDER_SURE and not suspicious and provider not in hits:
                        evidence.append({"kind": "note", "source": "watermark", "title": f"Zayıf desen benzerliği: {PROVIDERS[provider]}",
                                         "detail": f"{place}. {how} Modeller desteklemediği için sonuca katılmadı."})
                    elif is_synthid or provider in hits:
                        hits.setdefault(provider, []).append(how)
                    else:
                        model_trace = (model, how)
            except Exception as error:
                log.exception("SynthID Finder çalışmadı")
                detail["errors"].append(f"finder: {type(error).__name__}: {error}"[:200])
            if alive and not hits and not model_trace and suspicious and min(region.size) >= 256:
                try:
                    if provider := self.watermarks.request("crop", region)["provider"]:
                        hits[provider] = ["Kırpılmış kopyada bulundu."]
                except RuntimeError as error:
                    detail["errors"].append(str(error))
            for provider, how in hits.items():
                name = "Nova Canvas filigranı" if provider == "amazon" else "SynthID filigranı"
                evidence.append({"kind": "generated", "source": "watermark", "title": f"{name}: {PROVIDERS[provider]}",
                                 "detail": f"{place}. {' '.join(how)} Şablon resmî değil, örneklerden çıkarıldı."})
            if model_trace:
                evidence.append({"kind": "generated", "source": "watermark", "title": f"OpenAI piksel deseni: {model_trace[0]}",
                                 "detail": f"{place}. {model_trace[1]} Büyük olasılıkla filigran değil, modelin kendi izi."})
            for scheme in (result.get("invisible"), result.get("bytedance"), result.get("visible")):
                if scheme:
                    evidence.append({"kind": "generated", "source": "watermark", "title": SCHEMES.get(scheme, scheme), "detail": f"{place}."})
        return evidence, detail

    def analyze(self, raw: bytes, crop: tuple[int, int, int, int] | None = None, visuals=True) -> dict:
        self.ready.wait()
        started = time.perf_counter()
        original, image = open_image(raw)
        full_size = image.size
        if crop:
            x, y, w, h = crop
            box = (max(0, x), max(0, y), min(image.width, x + w), min(image.height, y + h))
            if box[2] - box[0] < 64 or box[3] - box[1] < 64:
                raise InputError("Seçilen alan çok küçük; en az 64 × 64 piksel seçin.")
            image = image.crop(box)
        panels = [] if crop else screens.find_panels(image)
        regions = [image] + [image.crop((x, y, x + w, y + h)) for x, y, w, h in panels]
        logits, model_errors = self.score(regions)
        probabilities = [fuse(row) for row in logits]
        # Ekran görüntüsünde arayüz değil, içindeki fotoğraflar değerlendirilir.
        focus = max(range(1, len(regions)), key=lambda i: (bool(objections(logits[i])), probabilities[i] or 0)) if panels else 0

        origin = provenance.inspect(raw, original)
        evidence = []
        credentials = origin["c2pa"]
        if credentials and credentials.get("ai"):
            sound = credentials["state"] in ("Valid", "Trusted")
            who = credentials["issuer"] or credentials["generator"] or "bilinmeyen imzalayan"
            evidence.append({
                "kind": credentials["ai"] if sound else "note", "source": "c2pa",
                "title": f"C2PA içerik kimliği: {who}",
                "detail": ("İmza geçerli, imzalayan resmî C2PA güven listesinde." if credentials["state"] == "Trusted"
                           else "İmza dosyayla uyuşuyor ama imzalayan güven listesinde değil; adı doğrulanmış sayma." if sound
                           else "Yapay zekâ kaydı var ama imzası bozuk. Sonuca katılmadı."),
            })
        meta = origin.pop("metadata")
        for hit in origin["generators"]:
            evidence.append({"kind": "generated", "source": "metadata", "title": f"{hit['name']} adı dosya bilgilerinde", "detail": hit["evidence"]})
        for claim in meta["ai_claims"]:
            kind = provenance.AI_SOURCE.get(claim["source_type"], "generated")
            if kind:
                title = "Metadata: AI sistemi kaydı" if claim["source_type"] == "AISystemUsed" else "Metadata: dijital kaynak türü"
                evidence.append({"kind": kind, "source": "metadata", "reason": "ai-claim", "title": title, "detail": f"{claim['field']} = {claim['value']}"})
        marks, watermark_detail = self.scan_marks(raw, regions, logits)
        # C2PA ya da XMP/IPTC zaten AI kaydı verdiyse aynı kaydın düz metin taramasında tekrar bulunması ikinci kanıt değildir.
        signed = any(e["source"] == "c2pa" for e in evidence if e["kind"] in ("generated", "edited"))
        claimed = {e["kind"] for e in evidence if e["source"] == "metadata" and e.get("reason") == "ai-claim"}
        evidence += [e for e in marks if not (e.get("reason") in ("synthid", "ai-generated", "ai-edited") and (
            signed or ("ai-generated" == e["reason"] and "generated" in claimed) or ("ai-edited" == e["reason"] and "edited" in claimed)))]

        chosen = logits[focus]
        agreement = [sigmoid(v) >= 0.5 for k, v in chosen.items() if CALIBRATION["weights"].get(k)]
        attribution = None
        if probabilities[focus] is not None and probabilities[focus] >= CALIBRATION["low"] and "openfake" in self.models:
            with self.lock:
                attribution = self.models["openfake"].attribute(regions[focus])
        signals = None
        if "forensic" in self.models and (explained := self.models["forensic"].explain(regions[focus])):
            signals = {k: round(v, 2) for k, v in explained["groups"].items()}
        names = {c.id: c.name for c in detectors.ALL}
        objecting = objections(chosen)
        report = {
            "verdict": verdict(probabilities[focus], evidence, bool(objecting)),
            "objections": [names[k] for k in objecting],
            "probability": probabilities[focus],
            "evidence": evidence,
            "models": [
                {"id": c.id, "name": c.name, "note": c.note, "license": c.license, "weight": CALIBRATION["weights"].get(c.id, 0),
                 "probability": sigmoid(chosen[c.id]) if c.id in chosen else None,
                 "error": self.failed.get(c.id) or model_errors.get(c.id)}
                for c in detectors.ALL
            ],
            "signals": signals,
            "votes": {"ai": sum(agreement), "total": len(agreement)},
            "attribution": attribution,
            "panels": [{"box": b, "probability": p} for b, p in zip(panels, probabilities[1:])],
            "focus": focus - 1 if panels else None,
            "provenance": origin,
            "metadata": meta,
            "watermarks": watermark_detail,
            "file": {
                "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw), "format": original.format,
                "width": full_size[0], "height": full_size[1], "jpeg_quality": forensics.jpeg_quality(original),
            },
            "crop": crop,
        }
        if visuals:
            layers, report["forensics"] = forensics.layers(regions[focus])
            if (regional := self.region_map(regions[focus])) is not None:
                layers = {"regions": regional, **layers}
            preview = regions[focus].copy()
            preview.thumbnail((1400, 1400), Image.LANCZOS)
            report["layers"] = {"image": data_url(preview), **{k: data_url(v) for k, v in layers.items()}}
        report["seconds"] = round(time.perf_counter() - started, 2)
        return report
