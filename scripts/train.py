"""İki küçük sınıflandırıcıyı eğitir: Perception Encoder başlığı (pe_head.npz) ve OpenCV izleri (forensic.npz).

Kullanım: python scripts/train.py egitim/index.json [--out isai] [--hide qwen,unsplash]
--hide: adı bunlardan birini içeren kaynaklar eğitime girmez; "hiç görülmemiş üretici" ölçümü ve kalibrasyon için.
Her görselin boyutu ve JPEG kalitesi, sınıfından bağımsız olarak rastgele değiştirilir: model dosya biçimini değil içeriği öğrensin.
Sonra kalibrasyon yeniden yapılmalıdır (scripts/calibrate.py).
"""

import argparse
import io
import json
import random
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression

from isai import features
from isai.detectors import PerceptionEncoder

ROOT = Path(__file__).parent.parent / "isai"
COPIES = 3


def copies(path, seed):
    """Aynı görselin paylaşım koşullarına göre bozulmuş kopyaları."""
    rng = random.Random(seed)
    image = Image.open(path).convert("RGB")
    for k in range(COPIES):
        out = image
        if k:  # ilk kopya özgün boyutta kalır
            side = round(2 ** rng.uniform(np.log2(384), np.log2(1600)))
            out = image.copy()
            out.thumbnail((side, side), rng.choice([Image.LANCZOS, Image.BICUBIC, Image.BILINEAR]))
        buffer = io.BytesIO()
        out.save(buffer, "JPEG", quality=rng.randint(60, 96), subsampling=rng.choice([0, 2]))
        yield Image.open(buffer).convert("RGB")


def measure(job):
    cv2.setNumThreads(1)
    return [list(v.values()) if (v := features.extract(c)) else None for c in copies(*job)]


def collect(index, cache):
    if cache.exists():
        saved = np.load(cache)
        if saved["n"] == len(index):
            return saved["pe"], saved["cv"]
    jobs = [(r["path"], i) for i, r in enumerate(index)]
    with ProcessPoolExecutor(12) as pool:
        cv = [v for row in pool.map(measure, jobs, chunksize=16) for v in row]
    width = len(next(v for v in cv if v))
    cv = np.array([v or [np.nan] * width for v in cv], np.float32)
    model, pe = PerceptionEncoder(head=False), []
    with ThreadPoolExecutor(8) as pool:
        for s in range(0, len(jobs), 32):
            batch = [c for row in pool.map(lambda j: list(copies(*j)), jobs[s:s + 32]) for c in row]
            pe.append(np.concatenate([model.embed(batch[i:i + 32]) for i in range(0, len(batch), 32)]))
    pe = np.concatenate(pe)
    np.savez(cache, n=len(index), pe=pe, cv=cv)
    return pe, cv


def balance(label, source):
    """Sınıflar eşit; sınıf içinde kaynaklar örnek sayısının kareköküyle ağırlıklı, büyük kaynak baskın çıkmasın."""
    w = np.zeros(len(label))
    for y in (0, 1):
        for s in np.unique(source[label == y]):
            m = (label == y) & (source == s)
            w[m] = m.sum() ** -0.5
        w[label == y] /= w[label == y].sum()
    return w / w.mean()


def fit_linear(x, label, weight, c=3):
    """Ölçekleme dahil tek doğrusal katman."""
    mean, std = x.mean(0), x.std(0) + 1e-6
    model = LogisticRegression(alpha=x.shape[1] / c, max_iter=3000).fit((x - mean) / std, label, sample_weight=weight)
    return {"mean": mean.astype(np.float32), "std": std.astype(np.float32),
            "coef": model.coef_[0].astype(np.float32), "bias": np.float32(model.intercept_[0])}


def fit_trees(x, label, weight):
    """Karar ağaçları düz dizilere çevrilir; çalışırken scikit-learn gerekmez. Ara düğümün değeri altındaki yaprakların ortalamasıdır."""
    model = HistGradientBoostingClassifier(max_iter=400, learning_rate=0.05, max_leaf_nodes=15, l2_regularization=5,
                                           max_features=0.3, random_state=0).fit(x, label, sample_weight=weight)
    out = {k: [] for k in ("feature", "threshold", "left", "right", "value")}
    roots = []
    for (tree,) in model._predictors:
        nodes, at = tree.nodes, len(out["left"])
        leaf = nodes["is_leaf"].astype(bool)
        left, right = nodes["left"].astype(int), nodes["right"].astype(int)
        value, count = nodes["value"].copy(), nodes["count"].astype(float)
        for i in range(len(nodes) - 1, -1, -1):  # çocuklar her zaman ebeveynden sonra gelir
            if not leaf[i]:
                value[i] = np.average(value[[left[i], right[i]]], weights=count[[left[i], right[i]]])
        roots.append(at)
        out["feature"].extend(nodes["feature_idx"])
        out["threshold"].extend(nodes["num_threshold"])
        out["left"].extend(np.where(leaf, -1, left + at))
        out["right"].extend(np.where(leaf, -1, right + at))
        out["value"].extend(value)
    kinds = {"feature": np.int16, "threshold": np.float64, "left": np.int32, "right": np.int32, "value": np.float64}
    head = {k: np.array(v, kinds[k]) for k, v in out.items()}
    return head | {"roots": np.array(roots, np.int32), "bias": np.float64(model._baseline_prediction.item())}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("index", type=Path)
    parser.add_argument("--out", type=Path, default=ROOT)
    parser.add_argument("--hide", default="")
    args = parser.parse_args()
    index = json.loads(args.index.read_text())
    pe, cv = collect(index, args.index.with_suffix(".features.npz"))
    label = np.repeat([r["label"] == "fake" for r in index], COPIES).astype(int)
    source = np.repeat([r["model"] for r in index], COPIES)
    hidden = [h for h in args.hide.lower().split(",") if h]
    use = np.array([not any(h in s.lower() for h in hidden) for s in source])
    pe, cv, label, source = pe[use], cv[use], label[use], source[use]
    print("eğitim kopyası", len(label), "kaynak", len(set(source)))
    ok = ~np.isnan(cv).any(1)
    heads = {
        "pe_head.npz": fit_linear(pe, label, balance(label, source)),
        "forensic.npz": fit_trees(cv[ok], label[ok], balance(label[ok], source[ok])),
    }
    args.out.mkdir(parents=True, exist_ok=True)
    for name, head in heads.items():
        np.savez_compressed(args.out / name, **head)
        print("yazıldı", args.out / name)


if __name__ == "__main__":
    main()
