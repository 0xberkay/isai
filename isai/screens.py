"""Ekran görüntüsündeki fotoğrafları bulur: arayüz pikselleri modelleri yanılttığı için tek tek incelenirler."""

import cv2
import numpy as np
from PIL import Image

WORK = 1000
MIN_SIDE = 180


def flat_share(gray: np.ndarray) -> float:
    """Komşularıyla neredeyse aynı piksellerin oranı; arayüz zeminlerinde çok yüksek, fotoğrafta düşük."""
    return float((cv2.morphologyEx(gray, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) <= 1).mean())


def _is_photo(patch: np.ndarray) -> bool:
    """Metin ve simgeler az sayıda tonda toplanır, fotoğraflar tonlara yayılır."""
    gray = cv2.cvtColor(patch, cv2.COLOR_RGB2GRAY)
    hist = np.bincount((gray >> 3).ravel(), minlength=32) / gray.size
    entropy = -float((hist[hist > 0] * np.log2(hist[hist > 0])).sum())
    return entropy > 2.6 and hist.max() < 0.55


def _is_interface(small: np.ndarray, boxes: list, scale: float) -> bool:
    """Fotoğraf dışında kalan alan birkaç tam renkten oluşmalı. Gökyüzü gibi düz alanlarda ton hep biraz değişir."""
    rest = np.ones(small.shape[:2], bool)
    for box in boxes:
        x, y, w, h = (round(v * scale) for v in box)
        rest[y:y + h, x:x + w] = False
    pixels = small[rest].astype(np.uint32)
    if not boxes or len(pixels) < 0.03 * rest.size:
        return False
    codes = np.bincount((pixels[:, 0] >> 2) << 12 | (pixels[:, 1] >> 2) << 6 | pixels[:, 2] >> 2)
    return np.sort(codes)[-4:].sum() > 0.45 * len(pixels)


def find_panels(image: Image.Image, limit=6) -> list[tuple[int, int, int, int]]:
    """Orijinal piksellerde (x, y, genişlik, yükseklik). Görsel zaten bir fotoğrafsa boş liste."""
    scale = min(1.0, WORK / max(image.size))
    # En yakın komşu: yumuşatma, arayüzün tam düz zeminini bozar.
    small = np.asarray(image.resize((round(image.width * scale), round(image.height * scale)), Image.NEAREST))
    gray = cv2.cvtColor(small, cv2.COLOR_RGB2GRAY)
    if flat_share(gray) < 0.12:
        return []
    busy = (cv2.morphologyEx(small, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)).max(2) > 1).astype(np.uint8)
    busy = cv2.morphologyEx(busy, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    # Yoğunluk eşiği seyrek metni eler, açma işlemi ince kenarlıkları koparır.
    dense = (cv2.blur(busy.astype(np.float32), (15, 15)) > 0.6).astype(np.uint8) & busy
    solid = cv2.morphologyEx(dense, cv2.MORPH_OPEN, np.ones((41, 41), np.uint8))
    count, _, stats, _ = cv2.connectedComponentsWithStats(solid)
    found = []
    for x, y, w, h, area in stats[1:count]:
        if min(w, h) < MIN_SIDE * scale or w * h > 0.97 * gray.size or area < 0.6 * w * h:
            continue
        if not _is_photo(small[y:y + h, x:x + w]):
            continue
        inset = 2  # yuvarlak köşe ve kenarlık payı
        found.append(tuple(round(v / scale) for v in (x + inset, y + inset, w - 2 * inset, h - 2 * inset)))
    # Kareyi zaten dolduran tek fotoğraf ayrıca kırpılmaz.
    if len(found) == 1 and found[0][2] * found[0][3] > 0.75 * image.width * image.height:
        return []
    if not _is_interface(small, found, scale):
        return []
    found.sort(key=lambda b: -b[2] * b[3])
    return found[:limit]
