"""Proje kökündeki ve çalışma klasöründeki `.env` dosyasını okur.

Gerçek ortam değişkenleri `.env` değerlerini her zaman geçersiz kılar; boş değerler yok sayılır.
"""

import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINE = re.compile(r"^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$")
STAMP = {"key": None, "values": {}}


def parse(text: str) -> dict[str, str]:
    values = {}
    for line in text.splitlines():
        if line.lstrip().startswith("#") or not (match := LINE.match(line)):
            continue
        key, value = match.groups()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        elif not value.startswith("#"):
            value = re.split(r"\s+#", value, 1)[0].strip()
        if value:
            values[key] = value
    return values


def load() -> None:
    files = [ROOT / ".env", Path.cwd() / ".env"]
    stamp = tuple((p.is_file(), p.stat().st_mtime_ns if p.is_file() else 0, str(p)) for p in files)
    if stamp != STAMP["key"]:
        values = {}
        for path in files:
            if path.is_file():
                values.update(parse(path.read_text("utf-8", "replace")))
        STAMP.update(key=stamp, values=values)
    for key, value in STAMP["values"].items():
        os.environ.setdefault(key, value)
