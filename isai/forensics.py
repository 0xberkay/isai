"""Gözle inceleme katmanları. Sonuca oy vermezler: tek başlarına AI ayırt edecek kadar güvenilir değiller."""

import io

import cv2
import numpy as np
from PIL import Image


def _fit(image: Image.Image, side=1400) -> Image.Image:
    copy = image.copy()
    copy.thumbnail((side, side), Image.LANCZOS)
    return copy


def _stretch(x: np.ndarray, pct=99.5) -> np.ndarray:
    return (np.clip(x / max(float(np.percentile(x, pct)), 1e-6), 0, 1) * 255).astype(np.uint8)


def ela(image: Image.Image, quality=90) -> np.ndarray:
    """Yeniden JPEG'lendiğinde farklı davranan bölgeler: sonradan eklenmiş parçalar parlak kalır."""
    buffer = io.BytesIO()
    image.save(buffer, "JPEG", quality=quality)
    again = np.asarray(Image.open(buffer).convert("RGB"), np.int16)
    return _stretch(np.abs(np.asarray(image, np.int16) - again).astype(np.float32).max(2))


def residual(image: Image.Image) -> np.ndarray:
    gray = np.asarray(image.convert("L"), np.float32)
    return gray - cv2.medianBlur(gray.astype(np.uint8), 3).astype(np.float32)


def noise(image: Image.Image) -> np.ndarray:
    """Yerel gürültü gücü: kamera gürültüsü tüm karede benzer dağılır."""
    r = residual(image)
    return _stretch(np.sqrt(cv2.GaussianBlur(r * r, (0, 0), 4)))


def spectrum(image: Image.Image, size=512) -> tuple[np.ndarray, float]:
    """Gürültünün frekans haritası ve en güçlü düzenli tepenin çevresine göre şiddeti (sigma)."""
    r = residual(image)
    h, w = r.shape
    side = min(h, w, size)
    window = np.outer(np.hanning(side), np.hanning(side))
    total, count = np.zeros((side, side)), 0
    for y in np.linspace(0, h - side, 3 if h > side else 1, dtype=int):
        for x in np.linspace(0, w - side, 3 if w > side else 1, dtype=int):
            total += np.abs(np.fft.fftshift(np.fft.fft2(r[y:y + side, x:x + side] * window)))
            count += 1
    log = np.log1p(total / count).astype(np.float32)
    local = log - cv2.medianBlur(log, 5)
    yy, xx = np.mgrid[:side, :side] - side // 2
    ring = (np.hypot(yy, xx) > side * 0.08) & (abs(yy) > 2) & (abs(xx) > 2)
    peak = float((local[ring].max() - local[ring].mean()) / (local[ring].std() + 1e-6))
    low, high = np.percentile(log, (1, 99.8))
    return (np.clip((log - low) / (high - low + 1e-6), 0, 1) * 255).astype(np.uint8), peak


def jpeg_quality(image: Image.Image) -> int | None:
    tables = getattr(image, "quantization", None)
    if not tables:
        return None
    mean = float(np.mean(tables[0])) / 57.6  # standart luma tablosunun ortalaması
    return round(max(1, min(100, 100 - 50 * mean if mean <= 1 else 50 / mean)))


def layers(image: Image.Image) -> tuple[dict[str, Image.Image], dict]:
    small = _fit(image)
    freq, peak = spectrum(image)
    color = lambda a, m: Image.fromarray(cv2.cvtColor(cv2.applyColorMap(a, m), cv2.COLOR_BGR2RGB))
    return (
        {
            "ela": color(ela(small), cv2.COLORMAP_INFERNO),
            "noise": color(noise(small), cv2.COLORMAP_VIRIDIS),
            "spectrum": color(freq, cv2.COLORMAP_INFERNO),
        },
        {"spectral_peak": round(peak, 1)},
    )
