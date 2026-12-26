#!/usr/bin/env bash
# isai projesini çalıştırır: API (uv/uvicorn) + arayüz (Vite) birlikte.
# Kullanım: ./run.sh
# Durdurmak için Ctrl+C.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

API_PORT="${ISAI_API_PORT:-7860}"
API_URL="http://127.0.0.1:${API_PORT}"
SITE_PORT=7861

cleanup() {
  if [[ -n "${API_PID:-}" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# Gerekli araçlar
for cmd in uv npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Hata: '$cmd' bulunamadı. README'deki gereksinimlere bakın." >&2
    exit 1
  fi
done

# Python bağımlılıkları
echo "→ Python bağımlılıkları senkronize ediliyor…"
uv sync

# Resmî doğrulama otomasyonu için Chromium (ilk kurulumda indirir, sonra hemen geçer)
echo "→ Playwright tarayıcısı denetleniyor…"
uv run playwright install chromium >/dev/null 2>&1 || true

# API'yi başlat
echo "→ API başlatılıyor: ${API_URL}"
uv run isai --port "$API_PORT" api &
API_PID=$!

# API hazır olana kadar bekle (en fazla ~60 sn)
for _ in $(seq 1 120); do
  if ! kill -0 "$API_PID" 2>/dev/null; then
    echo "Hata: API süreci beklenmedik şekilde sonlandı." >&2
    exit 1
  fi
  if curl -fsS "${API_URL}/api/status" >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

# Arayüz bağımlılıkları
cd "$ROOT/site"
if [[ ! -d node_modules ]]; then
  echo "→ Arayüz bağımlılıkları kuruluyor…"
  npm install
fi

echo "→ Arayüz başlatılıyor: http://localhost:${SITE_PORT}"
echo "   Durdurmak için Ctrl+C"

if [[ "$API_PORT" != "7860" ]]; then
  echo "   Not: API portu ${API_PORT}; site/.env içine VITE_API_URL=${API_URL} yazın." >&2
fi

npm run dev
