"""Sınıflandırıcı modeller. Hepsi aynı şeyi döndürür: AI olma yönünde bir logit.

Ağırlıklar yalnızca safetensors/ONNX'tir ve sürümleri sabitlenmiştir; depolardan kod çalıştırılmaz.
"""

import json
import math
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from huggingface_hub import hf_hub_download
from PIL import Image

from . import features

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
HERE = Path(__file__).parent
IMAGENET = ((0.485, 0.456, 0.406), (0.229, 0.224, 0.225))


def _tensor(img: Image.Image, mean, std) -> np.ndarray:
    x = np.asarray(img, dtype=np.float32) / 255
    return ((x - np.array(mean, np.float32)) / np.array(std, np.float32)).transpose(2, 0, 1)


def _short_side(img: Image.Image, side: int, resample) -> Image.Image:
    s = side / min(img.size)
    return img.resize((max(side, round(img.width * s)), max(side, round(img.height * s))), resample)


def _center(img: Image.Image, crop: int) -> Image.Image:
    x, y = (img.width - crop) // 2, (img.height - crop) // 2
    return img.crop((x, y, x + crop, y + crop))


def smaug_views(img: Image.Image, crop=528, side=576) -> list[Image.Image]:
    """Kısa kenar 576'ya iner, uzun kenar boyunca üç 528'lik kırpım alınır (modelin eğitim düzeni)."""
    w, h = img.size
    if min(w, h) > side:
        s = side / min(w, h)
        img = img.resize((round(w * s), round(h * s)), Image.LANCZOS)
    elif min(w, h) < crop:
        s = crop / min(w, h)
        img = img.resize((math.ceil(w * s), math.ceil(h * s)), Image.BICUBIC)
    w, h = img.size
    cx, cy = (w - crop) // 2, (h - crop) // 2
    if w >= h:
        return [img.crop((x, cy, x + crop, cy + crop)) for x in (0, cx, w - crop)]
    return [img.crop((cx, y, cx + crop, y + crop)) for y in (0, cy, h - crop)]


class Smaug:
    id, name, license = "smaug", "Smaug", "Apache-2.0"
    note = "Abacus.AI, 2026. Gerçek dünya görsellerinde en güçlü açık model."
    repo, revision = "abacusai/Smaug-AI-Image-Detector", "c7c95951e04a87b884a4ad479401b1128c3903bd"

    def __init__(self):
        from sentence_transformers import SentenceTransformer

        self.st = SentenceTransformer(
            self.repo,
            revision=self.revision,
            device=DEVICE,
            trust_remote_code=False,
            config_kwargs={"audio_config": None},
            model_kwargs={"dtype": torch.bfloat16 if DEVICE == "cuda" else torch.float32},
        )
        processor = self.st[0].processor.image_processor
        processor.max_soft_tokens = processor.image_seq_length = 140

    def raw(self, crops: list[Image.Image]) -> torch.Tensor:
        batch = [{"image": c} for c in crops]
        return self.st.encode(batch, batch_size=16, convert_to_tensor=True, show_progress_bar=False).float().view(-1)

    def logits(self, images):
        flat = [v for im in images for v in smaug_views(im)]
        return self.raw(flat).view(len(images), 3).mean(1).tolist()


class HFClassifier:
    """transformers ile yüklenen iki sınıflı modeller."""

    lora = None
    temperature = 1.0

    def __init__(self):
        from transformers import AutoImageProcessor, AutoModelForImageClassification

        self.processor = AutoImageProcessor.from_pretrained(self.repo, revision=self.revision)
        model = AutoModelForImageClassification.from_pretrained(self.repo, revision=self.revision, use_safetensors=True)
        if self.lora:
            from peft import PeftModel

            model = PeftModel.from_pretrained(model, self.lora[0], revision=self.lora[1]).merge_and_unload()
        self.model = model.eval().to(DEVICE)

    def pixels(self, images):
        return self.processor(images=images, return_tensors="pt")["pixel_values"].to(DEVICE)

    @torch.inference_mode()
    def logits(self, images):
        out = self.model(pixel_values=self.pixels(images)).logits.float() / self.temperature
        return (out[:, self.ai_index] - out[:, 1 - self.ai_index]).tolist()


class OpenFake(HFClassifier):
    id, name, license = "openfake", "OpenFake SwinV2", "CC BY-NC 4.0"
    note = "McGill/Mila. Üretici tahminini de bu modelin özellikleri besler."
    repo, revision = "bendavidsteel/openfake-swinv2-base", "90837e19c45b9a49af435d35071114ba1448c239"
    head_repo, head_revision = "bendavidsteel/openfake-swinv2-base-attribution-head", "000944122ba497638fc88eea671dbe998fe635da"
    ai_index, temperature = 1, 2.0

    def __init__(self):
        super().__init__()
        from safetensors.torch import load_file

        def fetch(name):
            return hf_hub_download(self.head_repo, name, revision=self.head_revision)

        with open(fetch("config.json")) as f:
            self.cfg = json.load(f)
        w = load_file(fetch("model.safetensors"))
        head = torch.nn.Sequential(torch.nn.Linear(self.cfg["in_dim"], self.cfg["emb_dim"]), torch.nn.BatchNorm1d(self.cfg["emb_dim"]))
        head.load_state_dict({k[5:]: v for k, v in w.items() if k.startswith("head.")})
        self.head = head.eval().to(DEVICE)
        self.families = w["family_prototypes"].to(DEVICE)
        self.centers = F.normalize(w["class_centers"]).to(DEVICE)

    @torch.inference_mode()
    def attribute(self, image: Image.Image) -> dict:
        """Görsel AI ise en benzer üretici ailesi. Gerçek fotoğrafa da bir isim verir; önce sonuca bakılmalı."""
        pooled = self.model.swinv2(pixel_values=self.pixels([image])).pooler_output
        emb = F.normalize(self.head(F.normalize(pooled)))
        sims = (emb @ self.families.T)[0]
        models = (emb @ self.centers.T).view(-1, self.cfg["sub_centers"]).amax(1)
        top = sims.topk(3)
        return {
            "families": [{"name": self.cfg["families"][int(i)], "similarity": round(float(s), 3)} for s, i in zip(top.values, top.indices)],
            "model": self.cfg["classes"][int(models.argmax())],
            "novel": float(top.values[0]) < self.cfg["novelty_threshold"],
        }


class OpenFakeText(HFClassifier):
    id, name, license = "openfake_text", "OpenFake metin/ekran", "CC BY-NC 4.0"
    note = "Ekran görüntüsü, infografik ve meme'lerde yanlış alarmı azaltan sürüm."
    repo, revision = OpenFake.repo, OpenFake.revision
    lora = ("bendavidsteel/openfake-swinv2-base-textgraphics-lora", "b319ab4689286a620c3ef4a678709f4d04f25793")
    ai_index, temperature = 1, 2.0


class Haywood(HFClassifier):
    id, name, license = "haywoodsloan", "Haywoodsloan SwinV2", "Apache-2.0"
    note = "Sosyal medya görselleriyle sürekli eğitilen genel dedektör."
    repo, revision = "haywoodsloan/ai-image-detector-deploy", "4ae1822603cb1ec980c217cfde1ef1b8e0477a16"
    ai_index = 0


class Ateeqq(HFClassifier):
    id, name, license = "ateeqq", "Ateeqq SigLIP", "Apache-2.0"
    note = "SigLIP tabanlı, yaygın kullanılan genel dedektör."
    repo, revision = "Ateeqq/ai-vs-human-image-detector", "60e82406916921b823616bee33397baab38af3f0"
    ai_index = 0


class CommFor:
    id, name, license = "commfor", "Community Forensics", "MIT"
    note = "Binlerce üreticiyle eğitilmiş ViT; piksel izlerine bakar."
    repo, revision = "OwensLab/commfor-model-384", "6076002bf0d9dd37537f965ee2f06f826c333b61"

    def __init__(self):
        import timm
        from safetensors.torch import load_file

        model = timm.create_model("vit_small_patch16_384", pretrained=False, num_classes=1)
        weights = load_file(hf_hub_download(self.repo, "model.safetensors", revision=self.revision))
        model.load_state_dict({k.removeprefix("vit."): v for k, v in weights.items()})
        self.model = model.eval().to(DEVICE)

    @torch.inference_mode()
    def logits(self, images):
        x = np.stack([_tensor(_center(_short_side(i, 440, Image.BILINEAR), 384), *IMAGENET) for i in images])
        return self.model(torch.from_numpy(x).to(DEVICE)).view(-1).float().tolist()


class Detectra:
    id, name, license = "detectra", "Detectra", "CC BY-NC 4.0"
    note = "Web koşullarına (küçültme, JPEG) göre eğitilmiş; yanlış alarmı düşük."
    repo, revision = "s-gehring/detectra-openfake", "916ddd18762927716bae1169f5236146db2685b3"

    def __init__(self):
        import onnxruntime as ort

        self.session = ort.InferenceSession(
            hf_hub_download(self.repo, "model.onnx", revision=self.revision), providers=["CPUExecutionProvider"]
        )
        names = [i.name for i in self.session.get_inputs()]
        self.image_input = next(n for n in names if "video" not in n)
        self.has_video = "video" in names
        outputs = [o.name for o in self.session.get_outputs()]
        self.output = next(n for n in outputs if "video" not in n)

    def logits(self, images):
        out = []
        for i in images:
            x = _tensor(_center(_short_side(i, 440, Image.BILINEAR), 384), *IMAGENET)[None]
            feed = {self.image_input: x}
            if self.has_video:
                feed["video"] = np.array([False])
            out.append(float(np.ravel(self.session.run([self.output], feed)[0])[0]))
        return out


class PerceptionEncoder:
    id, name, license = "pe", "Perception Encoder", "Apache-2.0"
    note = "Meta'nın genel görme modeli; üstüne bu proje için eğitilmiş tek katman."
    repo, revision = "timm/vit_pe_core_large_patch14_336.fb", "e63206c8e3a0e9b699e40f31080eebd78fd2258e"

    def __init__(self, head=True):
        import timm

        if head:
            with np.load(HERE / "pe_head.npz") as f:
                self.mean, self.std, self.coef, self.bias = (f[k] for k in ("mean", "std", "coef", "bias"))
        dtype = torch.bfloat16 if DEVICE == "cuda" else torch.float32
        model = timm.create_model(f"hf-hub:{self.repo}@{self.revision}", pretrained=True, num_classes=0, dtype=dtype)
        self.dtype, self.side = dtype, model.pretrained_cfg["input_size"][-1]
        self.norm = model.pretrained_cfg["mean"], model.pretrained_cfg["std"]
        self.model = model.eval().to(DEVICE)

    @torch.inference_mode()
    def embed(self, images) -> np.ndarray:
        x = np.stack([_tensor(_center(i, min(i.size)).resize((self.side, self.side), Image.BICUBIC), *self.norm) for i in images])
        return F.normalize(self.model(torch.from_numpy(x).to(DEVICE, self.dtype)).float()).cpu().numpy()

    def logits(self, images):
        out = []
        for s in range(0, len(images), 16):
            out += ((self.embed(images[s:s + 16]) - self.mean) / self.std @ self.coef + self.bias).tolist()
        return out


class Forensic:
    id, name, license = "forensic", "OpenCV izleri", "Bu proje"
    note = "Sinir ağı değil: gürültü, frekans, Bayer izi, doku ve renk ölçümleri üzerinde karar ağaçları."

    def __init__(self):
        with np.load(HERE / "forensic.npz") as f:
            self.tree = {k: f[k] for k in f.files}

    def explain(self, image: Image.Image) -> dict | None:
        """Toplam logit ve her ölçüm ailesinin payı (paylar ve sapma toplanınca logit çıkar). Çok küçük görselde None."""
        values = features.extract(image)
        if values is None:
            return None
        t, x = self.tree, np.array(list(values.values()))
        families = np.array([features.family(k) for k in values])
        node, groups = t["roots"].copy(), dict.fromkeys(families.tolist(), 0.0)
        logit = float(t["bias"]) + float(t["value"][node].sum())
        while len(node := node[t["left"][node] >= 0]):  # yaprağa varan ağaçlar elenir
            feature = t["feature"][node]
            after = np.where(x[feature] <= t["threshold"][node], t["left"][node], t["right"][node])
            step = t["value"][after] - t["value"][node]
            for name in groups:
                groups[name] += float(step[families[feature] == name].sum())
            logit += float(step.sum())
            node = after
        return {"logit": logit, "groups": groups}

    def logits(self, images):
        return [r["logit"] if (r := self.explain(i)) else 0.0 for i in images]


ALL = [Smaug, OpenFake, OpenFakeText, Detectra, Haywood, CommFor, Ateeqq, PerceptionEncoder, Forensic]
