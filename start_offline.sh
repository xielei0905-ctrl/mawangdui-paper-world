#!/usr/bin/env bash
# Mac / Linux offline launcher for 《漆上狸猫 · 马王堆 3D 纸艺微缩世界》
set -e
cd "$(dirname "$0")"
PORT="${1:-8765}"
URL="http://127.0.0.1:${PORT}/"
echo "正在启动本地离线服务: ${URL}"
if command -v open >/dev/null 2>&1; then
  (sleep 1 && open "${URL}") &
elif command -v xdg-open >/dev/null 2>&1; then
  (sleep 1 && xdg-open "${URL}") &
fi
exec python3 -m http.server "${PORT}" --bind 127.0.0.1
