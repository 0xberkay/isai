"""SynthID Finder: Google ve OpenAI modellerinin bıraktığı sabit piksel desenini arar.

Asıl algoritma `pattern_detector/` içindedir (bkz. SOURCE.txt); burası yalnızca projeye bağlar.
"""

import logging
import threading

import numpy as np
import torch
from PIL import Image

from .pattern_detector import Detector
from .pattern_detector.engine import NumpyEngine, TorchEngine
from .pattern_detector.patterns import load_info, load_patterns

log = logging.getLogger("isai")

# desen: (üretici, model açıklaması, SynthID sayılır mı). Eski OpenAI desenleri büyük olasılıkla
# filigran değil, modelin kendi izidir; bu yüzden ayrı adlandırılır.
PATTERNS = {
    "google": ("google", "Gemini / Imagen", True),
    "google-2024": ("google", "Gemini 2.0 Flash dönemi", True),
    "openai": ("openai", "GPT Image 2 ve sonrası", True),
    "openai-2-early": ("openai", "GPT Image 2, ilk dönem", False),
    "openai-1.5": ("openai", "GPT Image 1.5", False),
    "openai-1": ("openai", "GPT-4o / GPT Image 1", False),
}
STAGES = {"whole": "bütün görselde", "native": "kırpılmış kopyada", "wide": "kırpılmış, ölçeklenmiş ya da ekrandan alınmış kopyada"}


class SynthIDFinder:
    def __init__(self):
        self.lock = threading.Lock()
        self.detector = None

    def _load(self, cuda: bool):
        info = load_info()
        patterns = load_patterns(info, custom=False)
        self.detector = Detector(TorchEngine(patterns) if cuda else NumpyEngine(patterns), info)

    def check(self, image: Image.Image, wide: bool) -> dict:
        """`wide`: bilinmeyen ölçekte arama (CPU'da yaklaşık 20 saniye sürebilir)."""
        rgb = np.asarray(image.convert("RGB"))
        with self.lock:
            try:
                if self.detector is None:
                    self._load(torch.cuda.is_available())
                result = self.detector.check(rgb, wide=wide)
            except torch.cuda.OutOfMemoryError:
                log.warning("SynthID Finder: ekran kartı belleği yetmedi, CPU'ya geçildi")
                self._load(False)
                result = self.detector.check(rgb, wide=wide)
        return {"found": result.found, "stage": result.stage, "score": float(result.z), "threshold": float(result.limit),
                "too_small": result.too_small, "wide": wide}
