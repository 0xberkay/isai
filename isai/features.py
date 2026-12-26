"""OpenCV ile ölçülen fiziksel ve istatistiksel izler: kamera hattı, gürültü, frekans, doku ve renk.

Her ölçüm tek başına zayıftır; birlikte `forensic.npz` içindeki karar ağaçlarını besler.
"""

import cv2
import numpy as np
from PIL import Image

SIDE = 1024  # ölçümler ortadaki en fazla SIDE×SIDE pikselde, yeniden boyutlandırmadan yapılır
MIN_SIDE = 128
EPS = 1e-6
BANDS = 10


def _crop(rgb: np.ndarray) -> np.ndarray:
    """Çift sayılı köşeden kırpar: Bayer ve JPEG ızgarasının fazı korunur."""
    h, w = rgb.shape[:2]
    y, x = max(0, h - SIDE) // 2 // 8 * 8, max(0, w - SIDE) // 2 // 8 * 8
    return rgb[y:y + SIDE, x:x + SIDE]


def _corr(a: np.ndarray, b: np.ndarray) -> float:
    a, b = a.ravel() - a.mean(), b.ravel() - b.mean()
    return float(a @ b / (np.sqrt((a @ a) * (b @ b)) + EPS))


def _kurtosis(x: np.ndarray) -> float:
    x = x - x.mean()
    var = float((x * x).mean())
    return float(np.log((x ** 4).mean() / (var * var + EPS) + EPS)) if var > EPS else 0.0


def cfa(rgb: np.ndarray) -> dict:
    """Bayer izi: kamerada piksellerin çoğu komşudan hesaplanır, bu da hatada 2 piksellik düzen bırakır."""
    out = {}
    kernel = np.array([[0, 1, 0], [1, 0, 1], [0, 1, 0]], np.float32) / 4
    for name, c in zip("rgb", cv2.split(rgb)):
        err = np.log(np.abs(c - cv2.filter2D(c, -1, kernel)) + 1)[2:-2, 2:-2]
        h, w = err.shape[0] // 2 * 2, err.shape[1] // 2 * 2
        phase = np.array([err[i:h:2, j:w:2].mean() for i in (0, 1) for j in (0, 1)])
        out[f"cfa_{name}_diag"] = float(abs(phase[0] + phase[3] - phase[1] - phase[2]) / (phase.sum() + EPS))
        out[f"cfa_{name}_spread"] = float((phase.max() - phase.min()) / (phase.mean() + EPS))
    return out


def color(rgb: np.ndarray) -> dict:
    """Kanallar arası yüksek frekans ilişkisi: demosaicing kanalları birbirine bağlar."""
    high = [c - cv2.GaussianBlur(c, (0, 0), 1) for c in cv2.split(rgb)]
    r, g, b = high
    ycc = cv2.cvtColor(rgb / 255, cv2.COLOR_RGB2YCrCb)
    grads = [float(np.abs(cv2.Laplacian(c, cv2.CV_32F)).mean()) for c in cv2.split(ycc)]
    sat = cv2.cvtColor(rgb / 255, cv2.COLOR_RGB2HSV)[..., 1]
    return {
        "hf_corr_rg": _corr(r, g), "hf_corr_gb": _corr(g, b), "hf_corr_rb": _corr(r, b),
        "hf_diff_rg": float(np.log(((r - g).std() + 0.01) / (g.std() + 0.01))),
        "hf_diff_bg": float(np.log(((b - g).std() + 0.01) / (g.std() + 0.01))),
        "chroma_cr": float(np.log((grads[1] + 1e-5) / (grads[0] + 1e-5))),
        "chroma_cb": float(np.log((grads[2] + 1e-5) / (grads[0] + 1e-5))),
        "sat_mean": float(sat.mean()), "sat_std": float(sat.std()),
    }


def noise(rgb: np.ndarray) -> dict:
    """Düz alanlardaki gürültü. Kamerada gürültü ışıkla artar ve kareye benzer dağılır."""
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    res = gray - cv2.medianBlur(gray, 3)
    n = 16
    h, w = gray.shape[0] // n * n, gray.shape[1] // n * n
    blocks = lambda x: x[:h, :w].reshape(h // n, n, w // n, n).swapaxes(1, 2).reshape(-1, n * n)
    lap = cv2.filter2D(gray, -1, np.array([[1, -2, 1], [-2, 4, -2], [1, -2, 1]], np.float32))
    sigma = np.abs(blocks(lap)).mean(1) * np.sqrt(np.pi / 2) / 6  # Immerkær
    mean = blocks(gray).mean(1)
    usable = (mean > 12) & (mean < 243)
    sigma, mean = (sigma[usable], mean[usable]) if usable.sum() >= 16 else (sigma, mean)
    q = np.percentile(sigma, (5, 25, 50, 75, 95))
    # Işık dilimlerinde en sakin blokların gürültüsü: sahne dokusundan en az etkilenen ölçüm.
    edges = np.quantile(mean, np.linspace(0, 1, 7))
    floor, level = [], []
    for lo, hi in zip(edges, edges[1:]):
        part = sigma[(mean >= lo) & (mean <= hi)]
        floor.append(np.log(np.percentile(part, 15) + 0.05) if len(part) else np.log(0.05))
        level.append((lo + hi) / 2 / 255)
    floor, level = np.array(floor), np.array(level)
    slope = np.polyfit(level, floor, 1)[0] if np.ptp(level) > 0.05 else 0.0
    out = {f"noise_q{p}": float(np.log(v + 0.05)) for p, v in zip((5, 25, 50, 75, 95), q)}
    return out | {
        "noise_light_slope": float(slope), "noise_floor_std": float(floor.std()),
        "noise_kurtosis": _kurtosis(res), "noise_zero": float((np.abs(res) < 0.5).mean()),
        "noise_corr_x": _corr(res[:, 1:], res[:, :-1]), "noise_corr_y": _corr(res[1:], res[:-1]),
        "noise_corr_d": _corr(res[1:, 1:], res[:-1, :-1]), "noise_corr_2": _corr(res[:, 2:], res[:, :-2]),
    }


def spectrum(rgb: np.ndarray) -> dict:
    """Işınsal güç tayfı. Doğal görüntüde düz bir doğruya yakındır; üreticiler yüksek frekansta sapar."""
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    n = 128
    window = np.outer(np.hanning(n), np.hanning(n)).astype(np.float32)
    total, count = np.zeros((n, n), np.float64), 0
    for y in range(0, gray.shape[0] - n + 1, n):
        for x in range(0, gray.shape[1] - n + 1, n):
            tile = gray[y:y + n, x:x + n]
            total += np.abs(np.fft.fft2((tile - tile.mean()) * window)) ** 2
            count += 1
    power = np.log(np.fft.fftshift(total / max(count, 1)) + 1)
    yy, xx = np.mgrid[:n, :n] - n // 2
    radius = np.hypot(yy, xx) / (n / 2)
    edges = np.linspace(0.04, 1, BANDS + 1)
    rings = np.array([power[(radius >= a) & (radius < b)].mean() for a, b in zip(edges, edges[1:])])
    axis = np.log((edges[:-1] + edges[1:]) / 2)
    slope, shift = np.polyfit(axis, rings, 1)
    out = {f"spec_{i}": float(v) for i, v in enumerate(rings - (slope * axis + shift))}
    smooth = cv2.medianBlur(power.astype(np.float32), 5)
    outer = (radius > 0.3) & (radius < 1) & (abs(yy) > 1) & (abs(xx) > 1)
    peaks = (power - smooth)[outer]
    cross = (radius > 0.6) & ((abs(yy) < 3) | (abs(xx) < 3))
    diag = (radius > 0.6) & (radius < 1) & (abs(abs(yy) - abs(xx)) < 4)
    return out | {
        "spec_slope": float(slope), "spec_peak": float((peaks.max() - peaks.mean()) / (peaks.std() + EPS)),
        "spec_aniso": float(power[cross].mean() - power[diag].mean()),
    }


def texture(rgb: np.ndarray) -> dict:
    """Komşu piksel farklarının ortak dağılımı (SRM tarzı), yerel ikili örüntü ve keskinlik dağılımı."""
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    out = {}
    d = gray[:, 3:] - 3 * gray[:, 2:-1] + 3 * gray[:, 1:-2] - gray[:, :-3]
    scale = np.median(np.abs(d)) + 0.5
    code = np.clip(np.round(d / scale), -2, 2).astype(np.int32) + 2
    pairs = np.bincount((code[:, :-1] * 5 + code[:, 1:]).ravel(), minlength=25).reshape(5, 5) / max(1, code[:, 1:].size)
    pairs = (pairs + pairs[::-1, ::-1] + pairs.T + pairs.T[::-1, ::-1]) / 4
    for i, j in ((0, 0), (0, 1), (0, 2), (0, 3), (0, 4), (1, 1), (1, 2), (1, 3)):
        out[f"srm_{i}{j}"] = float(np.log(pairs[i, j] + 1e-4))
    out["srm_scale"] = float(np.log(scale))
    center = gray[1:-1, 1:-1]
    around = [gray[1 + dy:gray.shape[0] - 1 + dy, 1 + dx:gray.shape[1] - 1 + dx]
              for dy, dx in ((-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1))]
    bits = np.stack([a >= center for a in around])
    ones, turns = bits.sum(0), (bits != np.roll(bits, 1, 0)).sum(0)
    label = np.where(turns <= 2, ones, 9)
    for i, v in enumerate(np.bincount(label.ravel(), minlength=10) / label.size):
        out[f"lbp_{i}"] = float(v)
    level = gray
    for k in range(3):
        gx = cv2.Sobel(level, cv2.CV_32F, 1, 0) / 8
        out[f"grad_kurt_{k}"] = _kurtosis(gx)
        level = cv2.pyrDown(level)
    lap = cv2.Laplacian(cv2.GaussianBlur(gray, (0, 0), 1), cv2.CV_32F)
    sharp = np.log(cv2.blur(lap * lap, (33, 33))[16:-16:16, 16:-16:16] + 0.01)
    lo, mid, hi = np.percentile(sharp, (10, 50, 90))
    return out | {"sharp_mid": float(mid), "sharp_range": float(hi - lo), "sharp_skew": float((hi + lo - 2 * mid) / (hi - lo + EPS))}


FAMILIES = {"cfa": "bayer", "hf": "color", "chroma": "color", "sat": "color", "noise": "noise", "spec": "spectrum"}


def family(name: str) -> str:
    return FAMILIES.get(name.split("_")[0], "texture")


def extract(image: Image.Image) -> dict[str, float] | None:
    if min(image.size) < MIN_SIDE:
        return None
    rgb = _crop(np.asarray(image.convert("RGB"))).astype(np.float32)
    out = cfa(rgb) | color(rgb) | noise(rgb) | spectrum(rgb) | texture(rgb)
    return {k: v if np.isfinite(v) else 0.0 for k, v in out.items()}
