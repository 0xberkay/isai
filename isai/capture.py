"""Ekrandan ve panodan görsel alma (Wayland: grim/slurp/wl-paste, X11: maim/xclip)."""

import os
import shutil
import subprocess

from .loader import InputError


def _need(*tools):
    if missing := [t for t in tools if not shutil.which(t)]:
        raise InputError(f"Bu iş için kurulu olması gerekenler: {', '.join(missing)}")


def screenshot(select=True) -> bytes:
    if os.environ.get("WAYLAND_DISPLAY"):
        command = ["grim"]
        if select:
            _need("grim", "slurp")
            area = subprocess.run(["slurp"], capture_output=True, text=True)
            if area.returncode:
                raise InputError("Seçim iptal edildi.")
            command += ["-g", area.stdout.strip()]
        _need("grim")
        run = subprocess.run([*command, "-"], capture_output=True)
    else:
        _need("maim")
        run = subprocess.run(["maim", *(["-s"] if select else [])], capture_output=True)
    if run.returncode or not run.stdout:
        raise InputError("Ekran görüntüsü alınamadı veya iptal edildi.")
    return run.stdout


def clipboard() -> bytes:
    if os.environ.get("WAYLAND_DISPLAY"):
        _need("wl-paste")
        kinds = subprocess.run(["wl-paste", "-l"], capture_output=True, text=True).stdout.split()
        paste = lambda kind: ["wl-paste", "-n", "-t", kind]
    else:
        _need("xclip")
        base = ["xclip", "-selection", "clipboard", "-o", "-t"]
        kinds = subprocess.run([*base, "TARGETS"], capture_output=True, text=True).stdout.split()
        paste = lambda kind: [*base, kind]
    kind = next((k for k in ("image/png", "image/jpeg", "image/webp", *kinds) if k in kinds and k.startswith("image/")), None)
    if not kind:
        raise InputError("Panoda görsel yok.")
    return subprocess.run(paste(kind), capture_output=True).stdout
