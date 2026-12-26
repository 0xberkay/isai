"""Filigran yan sürecini (bun ya da node) yönetir."""

import json
import shutil
import struct
import subprocess
import threading
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent

SCHEMES = {
    "stable-diffusion": "Stable Diffusion görünmez filigranı",
    "sdxl": "SDXL görünmez filigranı",
    "flux": "FLUX görünmez filigranı",
    "nova-canvas": "Amazon Nova Canvas filigranı",
    "bytedance": "ByteDance (Doubao/Jimeng) desen filigranı",
    "gemini-visible": "Görünür Gemini logosu",
    "kling-visible": "Görünür Kling logosu",
    "grok-visible": "Görünür Grok işareti",
    "doubao-visible": "Görünür Doubao işareti",
    "jimeng-visible": "Görünür Jimeng işareti",
    "qwen-visible": "Görünür Qwen işareti",
    "bing-visible": "Görünür Bing Image Creator işareti",
    "meta-visible": "Görünür Meta AI işareti",
    "dalle-visible": "Görünür DALL·E 2 renk çubuğu",
}
PROVIDERS = {"google": "Google (Gemini / Imagen)", "openai": "OpenAI (ChatGPT / GPT Image)", "amazon": "Amazon Nova Canvas"}


class WatermarkWorker:
    """Tek süreç, tek kilit: istekler sırayla işlenir, süreç ölürse yeniden başlatılır."""

    def __init__(self):
        self.lock = threading.Lock()
        self.proc = None

    def _start(self):
        runtime = shutil.which("bun") or shutil.which("node")
        if not runtime:
            raise RuntimeError("Filigran taraması için bun ya da node gerekli")
        self.proc = subprocess.Popen(
            [runtime, str(HERE / "worker.mjs")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL
        )

    def request(self, op: str, image: Image.Image, raw: bytes = b"", timeout: float = 120) -> dict:
        rgba = image.convert("RGBA")
        header = json.dumps({"op": op, "width": rgba.width, "height": rgba.height, "fileBytes": len(raw)}).encode()
        with self.lock:
            if self.proc is None or self.proc.poll() is not None:
                self._start()
            proc = self.proc
            watchdog = threading.Timer(timeout, proc.kill)
            watchdog.start()
            try:
                proc.stdin.write(struct.pack("<I", len(header)) + header + raw + rgba.tobytes())
                proc.stdin.flush()
                line = proc.stdout.readline()
            except BrokenPipeError:
                line = b""
            finally:
                watchdog.cancel()
            if not line:
                proc.kill()
                proc.wait()
                self.proc = None
                raise RuntimeError("Filigran süreci yanıt vermedi")
            return json.loads(line)

    def close(self):
        if self.proc:
            self.proc.kill()
            self.proc.wait()
            self.proc = None
