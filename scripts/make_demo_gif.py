#!/usr/bin/env python3
"""README demo GIF'ini çalışan uygulamadan kare kare alır.

Önce isai API'si ve arayüzü açık olmalı (`./run.sh`). WebGL'in hızlı çizilmesi için
tarayıcı görünür pencerede açılır; ekran yoksa `xvfb-run` ile çalıştır:

    ./run.sh                                        # başka bir terminalde
    xvfb-run -a .venv/bin/python scripts/make_demo_gif.py

Kullanılan görsel `docs/assets/intro.jpg`, çıktı `docs/assets/demo.gif` olur.
"""
from __future__ import annotations

import argparse
import io
import time
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def capture(page, frames: list[bytes], fps: int, ms: int | None = None, until=None, timeout_ms: int = 30_000):
    """Belirtilen süre (ya da koşul) boyunca sabit aralıkla kare alır."""
    step = 1.0 / fps
    end = time.monotonic() + (ms or 0) / 1000
    deadline = time.monotonic() + timeout_ms / 1000
    nxt = time.monotonic()
    while True:
        now = time.monotonic()
        if ms is not None and now >= end:
            break
        if until is not None and (until() or now >= deadline):
            break
        frames.append(page.screenshot(type="png"))
        nxt += step
        delay = nxt - time.monotonic()
        if delay > 0:
            page.wait_for_timeout(int(delay * 1000))
        else:
            nxt = time.monotonic()


def encode_gif(frames: list[bytes], out: Path, width: int, fps: int, colors: int = 96):
    """Kareleri ortak paletli tek bir GIF'e çevirir."""
    first = Image.open(io.BytesIO(frames[0]))
    height = round(first.height * width / first.width)
    images = [Image.open(io.BytesIO(f)).convert("RGB").resize((width, height), Image.LANCZOS) for f in frames]
    # Paleti bütün akıştan örnekleyerek çıkar; sabit palet titremeyi ve boyutu azaltır.
    picks = images[::max(1, len(images) // 16)]
    sheet = Image.new("RGB", (width, height * len(picks)))
    for i, im in enumerate(picks):
        sheet.paste(im, (0, i * height))
    palette = sheet.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)
    quantized = [im.quantize(palette=palette, dither=Image.Dither.NONE) for im in images]
    out.parent.mkdir(parents=True, exist_ok=True)
    quantized[0].save(
        out,
        save_all=True,
        append_images=quantized[1:],
        duration=round(1000 / fps),
        loop=0,
        optimize=True,
        disposal=1,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--url", default="http://127.0.0.1:7861/", help="açık arayüz adresi")
    parser.add_argument("--image", type=Path, default=ROOT / "docs/assets/intro.jpg", help="incelenecek görsel")
    parser.add_argument("--out", type=Path, default=ROOT / "docs/assets/demo.gif", help="çıktı GIF")
    parser.add_argument("--width", type=int, default=960, help="GIF genişliği (piksel)")
    parser.add_argument("--fps", type=int, default=10, help="kare hızı")
    parser.add_argument("--headless", action="store_true", help="görünür pencere açmadan dene (WebGL yavaş olabilir)")
    args = parser.parse_args()

    frames: list[bytes] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=args.headless, args=["--ignore-gpu-blocklist"])
        page = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1).new_page()
        page.goto(args.url, wait_until="domcontentloaded")
        page.wait_for_timeout(3000)  # açılış sahnesi otursun

        # Açılış: imleç geziniyor, "Yalan" küresine tıklanıyor.
        page.mouse.move(520, 450)
        capture(page, frames, args.fps, 400)
        page.mouse.move(940, 390, steps=8)
        capture(page, frames, args.fps, 800)
        page.click("[data-pick=fake]", force=True)
        capture(page, frames, args.fps, 1200)

        # Ana ekran ve görsel yükleme.
        page.wait_for_selector("#main[data-state=empty]", timeout=20_000)
        capture(page, frames, args.fps, 1100)
        page.set_input_files("#file", str(args.image))
        capture(
            page, frames, args.fps,
            until=lambda: page.locator("#report .result:not(.pending)").count() > 0,
            timeout_ms=30_000,
        )
        page.wait_for_selector("#report .result:not(.pending)", timeout=30_000)
        capture(page, frames, args.fps, 1900)

        # Sonuç: model oyları ve metadata görünene kadar kaydır.
        page.evaluate(
            """() => {
              const h = [...document.querySelectorAll('.block h3')].find((e) => e.textContent.includes('Modeller'));
              if (h) h.closest('.block').scrollIntoView({ behavior: 'smooth', block: 'start' });
            }"""
        )
        capture(page, frames, args.fps, 900)
        page.evaluate("window.scrollBy({ top: 430, behavior: 'smooth' })")
        capture(page, frames, args.fps, 1300)
        browser.close()

    encode_gif(frames, args.out, args.width, args.fps)
    print(f"{len(frames)} kare, {len(frames) / args.fps:.1f} sn → {args.out} ({args.out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
