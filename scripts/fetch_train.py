"""PE sınıflandırıcısının eğitim görsellerini indirir (yaklaşık 6 GB trafik, diskte 3–4 GB).

Kullanım: uv run --with pyarrow python scripts/fetch_train.py hedef_klasor [--exclude index.json]
--exclude: ölçümde kullanılan index.json; oradaki görseller eğitime alınmaz.
Kaynaklar: OpenFake (CC BY-NC 4.0), synthid-research (CC BY 4.0), Unsplash Lite, Flickr30k.
Bütün görseller aynı biçimde (en çok 2048 piksel, JPEG 95) kaydedilir; yoksa sınıflandırıcı "PNG = AI" öğrenir.
"""

import argparse
import collections
import hashlib
import io
import json
import random
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx
import pyarrow.parquet as pq
from huggingface_hub import HfFileSystem
from PIL import Image

OPENFAKE = "datasets/ComplexDataLab/OpenFake"
SYNTH = "datasets/bigdatamark/synthid-research"
fs = HfFileSystem()


def groups(path, count, rng, columns):
    """Dosyadan rastgele satır grupları: (genel satır numarası, satır)."""
    with fs.open(path, block_size=2**22) as handle:
        file = pq.ParquetFile(handle)
        starts, at = [], 0
        for g in range(file.num_row_groups):
            starts.append(at)
            at += file.metadata.row_group(g).num_rows
        for g in rng.sample(range(file.num_row_groups), min(count, file.num_row_groups)):
            names = [c for c in columns if c in file.schema_arrow.names]
            for i, row in enumerate(file.read_row_group(g, columns=names).to_pylist()):
                yield starts[g] + i, row


def unsplash_url(value):
    if isinstance(value, dict):
        return next((u for v in value.values() if (u := unsplash_url(v))), None)
    if isinstance(value, str) and value.startswith("https://images.unsplash.com/"):
        return value.split("?")[0] + "?w=1600&q=85&fm=jpg"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target", type=Path)
    parser.add_argument("--exclude", type=Path)
    args = parser.parse_args()
    args.target.mkdir(parents=True, exist_ok=True)
    names, hashes = set(), set()
    if args.exclude:
        for item in json.loads(args.exclude.read_text()):
            names.add(Path(item["path"]).stem)
            hashes.add(hashlib.sha256(Path(item["path"]).read_bytes()).hexdigest())
    index = []

    def keep(raw, stem, label, model):
        if stem in names or hashlib.sha256(raw).hexdigest() in hashes:
            return
        path = args.target / f"{stem}.jpg"
        try:
            image = Image.open(io.BytesIO(raw)).convert("RGB")
        except Exception:
            return
        if min(image.size) < 256:
            return
        image.thumbnail((2048, 2048), Image.LANCZOS)
        image.save(path, "JPEG", quality=95, subsampling=0)
        index.append({"path": str(path), "label": label, "model": model})

    def openfake(job):
        path, count, cap, seed = job
        seen = collections.Counter()
        for attempt in range(3):
            try:
                for n, row in groups(path, count, random.Random(seed), ("image", "label", "model")):
                    if row["label"] in ("real", "fake") and seen[row["label"], row["model"]] < cap:
                        seen[row["label"], row["model"]] += 1
                        keep(row["image"]["bytes"], f"{Path(path).stem}_{n}", row["label"], row["model"])
                return
            except OSError as error:
                print("yeniden", path, type(error).__name__, flush=True)
                time.sleep(20 * (attempt + 1))

    rng = random.Random(77)
    core = sorted(f for f in fs.find(f"{OPENFAKE}/core") if "/train-" in f)
    jobs = [(f, 1, 25, i) for i, f in enumerate(rng.sample(core, 44))]
    jobs += [(f, 1, 45, i) for i, f in enumerate(fs.find(f"{OPENFAKE}/supplement/reddit")) if f.endswith(".parquet")]
    jobs += [(f, 1, 60, i) for i, f in enumerate(fs.find(f"{OPENFAKE}/supplement/t2i")) if f.endswith(".parquet")]
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(openfake, jobs))
    print("openfake", len(index), flush=True)

    at = 0
    for path in sorted(f for f in fs.find("datasets/lmms-lab-encoder/flickr30k") if f.endswith(".parquet")):
        for n, row in groups(path, 1, rng, ("image",)):
            keep(row["image"]["bytes"], f"flickr_{at + n}", "real", "flickr30k")
        with fs.open(path) as handle:
            at += pq.ParquetFile(handle).metadata.num_rows

    links, at = [], 0
    for path in sorted(f for f in fs.find("datasets/1aurent/unsplash-lite") if f.endswith(".parquet")):
        rows = [(at + n, row) for n, row in groups(path, 1, rng, ("photo",))]
        links += [(url, f"unsplash_{n}", "real", "unsplash") for n, row in rng.sample(rows, min(300, len(rows))) if (url := unsplash_url(row))]
        with fs.open(path) as handle:
            at += pq.ParquetFile(handle).metadata.num_rows
    client = httpx.Client(follow_redirects=True, timeout=60)

    def link(job):
        for attempt in range(3):
            try:
                r = client.get(job[0])
                if r.status_code == 200:
                    return keep(r.content, *job[1:])
            except httpx.HTTPError:
                pass
            time.sleep(3 * (attempt + 1))

    def synth(job):
        for attempt in range(3):
            try:
                return keep(fs.cat_file(job[0]), *job[1:])
            except OSError:
                time.sleep(10 * (attempt + 1))

    files = []
    for model, count in (("qwen-image-2.1", 300), ("flux.2", 200), ("gpt-image-2", 200), ("gemini-3.1-flash-image", 200)):
        free = [(f, stem, "fake", model) for f in fs.find(f"{SYNTH}/{model}")
                if (stem := f"raw__{model}__{Path(f).stem}") not in names]
        files += rng.sample(free, min(count, len(free)))
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(link, links))
        list(pool.map(synth, files))

    (args.target / "index.json").write_text(json.dumps(index))
    print("tamam", len(index), collections.Counter((r["label"], r["model"]) for r in index).most_common(70))


if __name__ == "__main__":
    main()
