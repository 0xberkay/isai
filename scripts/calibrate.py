"""Model ağırlıklarını etiketli görsellerle öğrenir ve ayrılmış yarıda ölçer.

Kullanım: python scripts/calibrate.py index.json [--heads klasor] [--write]
--heads: pe_head.npz ve forensic.npz bu klasörden okunur. Ağırlıklar, sınama kaynaklarını görmemiş (train.py --hide)
başlıklarla öğrenilmelidir; yoksa bu iki modele olduğundan fazla güvenilir.
index.json: [{"path", "label": "real"|"fake", "set", "offset"}]; aynı offset'teki görseller aynı yarıya düşer.
Her görsel hem olduğu gibi hem de webde paylaşılmış gibi (küçültülmüş, JPEG) puanlanır.
"""

import argparse
import hashlib
import io
import json
import random
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.optimize import minimize
from sklearn.metrics import roc_auc_score

from isai import detectors
from isai.detectors import ALL
from isai.loader import InputError, open_image

CLIP = 10


def web_copy(image, rng):
    side = rng.choice([640, 800, 1080, 1280])
    out = image.copy()
    out.thumbnail((side, side), Image.LANCZOS)
    buffer = io.BytesIO()
    out.save(buffer, "JPEG", quality=rng.randint(60, 88))
    return Image.open(buffer).convert("RGB")


def collect(index, cache):
    old = {}
    if cache.exists():
        saved = json.loads(cache.read_text())
        if saved["n"] == len(index):
            # Kendi eğittiğimiz başlıklar değişebilir; onlar her seferinde yeniden puanlanır.
            old = {(r["path"], r["variant"]): {k: v for k, v in r["logits"].items() if k not in ("pe", "forensic")} for r in saved["rows"]}
    rows, images = [], []
    rng = random.Random(3)
    for item in index:
        try:
            _, image = open_image(Path(item["path"]).read_bytes())
        except InputError:
            continue
        image.thumbnail((2048, 2048), Image.LANCZOS)
        for variant, picture in (("asıl", image), ("web", web_copy(image, rng))):
            rows.append({**item, "variant": variant, "logits": old.get((item["path"], variant), {})})
            images.append(picture)
    for cls in ALL:
        if cls.id in rows[0]["logits"]:
            continue
        model = cls()
        for i in range(0, len(images), 16):
            for row, value in zip(rows[i:i + 16], model.logits(images[i:i + 16])):
                row["logits"][cls.id] = value
        print(cls.id, "tamam", flush=True)
        del model
    cache.write_text(json.dumps({"n": len(index), "rows": rows}))
    return rows


def fit(x, y, w, l2=0.02):
    """Negatif olmayan ağırlıklı lojistik regresyon: hiçbir model ters yönde oy kullanamaz."""
    def loss(p):
        z = x @ p[:-1] + p[-1]
        q = 1 / (1 + np.exp(-z))
        return (w * (np.logaddexp(0, z) - y * z)).sum() + l2 * (p[:-1] ** 2).sum(), np.append(x.T @ (w * (q - y)) + 2 * l2 * p[:-1], (w * (q - y)).sum())

    start = np.append(np.full(x.shape[1], 0.1), 0.0)
    return minimize(loss, start, jac=True, bounds=[(0, None)] * x.shape[1] + [(None, None)]).x


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("index", type=Path)
    parser.add_argument("--heads", type=Path)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    if args.heads:
        detectors.HERE = args.heads
    rows = collect(json.loads(args.index.read_text()), args.index.with_suffix(".scores.json"))
    ids = [c.id for c in ALL]
    x = np.clip([[r["logits"][i] for i in ids] for r in rows], -CLIP, CLIP)
    y = np.array([r["label"] == "fake" for r in rows], float)
    sets = np.array([r["set"] for r in rows])
    variants = np.array([r["variant"] for r in rows])
    half = np.array([int(hashlib.md5(f"{r['set']}{r['offset'] if r['offset'] >= 0 else r['path']}".encode()).hexdigest(), 16) % 2 for r in rows])
    # OpenFake modelleri core/reddit setlerinin yazarlarınca eğitildi; orada olduğundan iyi görünürler.
    # Bu yüzden ağırlığın çoğu bağımsız "yeni" sete verilir. Sınıflar her sette eşit ağırlıktadır.
    w = np.zeros(len(y))
    for name, share in (("core", 0.15), ("reddit", 0.25), ("yeni", 0.6)):
        for label in (0, 1):
            m = (sets == name) & (y == label)
            w[m] = share / 2 / max(1, m.sum())
    train, test = half == 0, half == 1

    p = fit(x[train], y[train], w[train])
    z = 1 / (1 + np.exp(-(x @ p[:-1] + p[-1])))
    high = float(np.clip(np.quantile(z[train & (y == 0)], 0.985), 0.7, 0.95))
    low = float(np.clip(np.quantile(z[train & (y == 1)], 0.08), 0.1, 0.45))
    # İtiraz eşiği: öğrenme yarısındaki gerçeklerin en çok %1'inin aştığı logit; en az %90 güven ister.
    objection = {}
    for k, i in enumerate(ids):
        raw = np.array([r["logits"][i] for r in rows])
        limit = float(max(np.quantile(raw[train & (y == 0)], 0.99), 2.2))
        caught = np.mean(raw[train & (y == 1) & (sets == "yeni")] >= limit)
        print(f"itiraz {i}: eşik {limit:.2f}, yeni AI'larda yakalama {caught:.1%}, sınamada gerçek {np.mean(raw[test & (y == 0)] >= limit):.1%}")
        if caught >= 0.5:
            objection[i] = round(limit, 2)
    objecting = np.any([np.array([r["logits"][i] for r in rows]) >= t for i, t in objection.items()], axis=0) if objection else np.zeros(len(y), bool)
    print("ağırlıklar", dict(zip(ids, p[:-1].round(3))), "sapma", p[-1].round(3), "eşikler", round(low, 2), round(high, 2))
    print(f"öğrenme {train.sum()}, sınama {test.sum()} (gerçek {int((y[test] == 0).sum())}, AI {int(y[test].sum())})")
    for name in ("core", "reddit", "yeni", None):
        for variant in ("asıl", "web"):
            m = test & (variants == variant) & ((sets == name) if name else True)
            real, fake = m & (y == 0), m & (y == 1)
            r, f = z[real], z[fake]
            unsure = (z < high) & ((z >= low) | objecting)
            line = f"{name or 'hepsi':7} {variant:5} gerçek={len(r):3} ai={len(f):3}"
            if len(f):
                line += f" | AI: yakalanan {np.mean(f >= high):.1%}, belirsiz {np.mean(unsure[fake]):.1%}, kaçan {1 - np.mean(f >= high) - np.mean(unsure[fake]):.1%}"
            if len(r):
                line += f" | gerçek: yanlış alarm {np.mean(r >= high):.1%}, belirsiz {np.mean(unsure[real]):.1%}"
            if len(r) and len(f):
                line += f" | AUC {roc_auc_score(y[m], z[m]):.3f} (" + ", ".join(f"{i} {roc_auc_score(y[m], x[m][:, k]):.3f}" for k, i in enumerate(ids)) + ")"
            print(line)
    if args.write:
        out = {"clip": CLIP, "weights": {i: round(float(v), 4) for i, v in zip(ids, p[:-1])}, "bias": round(float(p[-1]), 4), "high": round(high, 3), "low": round(low, 3), "objection": objection}
        (Path(__file__).parent.parent / "isai/calibration.json").write_text(json.dumps(out, indent=2) + "\n")


if __name__ == "__main__":
    main()
