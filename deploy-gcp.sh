#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# AEROFIELD Web (Avionics Edition) — GCP VM 一鍵部署腳本
# 支援兩種部署模式：
#   1) ./deploy-gcp.sh docker [PORT]        -> 使用 Docker + Nginx 啟動（預設埠 8080）
#   2) ./deploy-gcp.sh nginx [TARGET_DIR]   -> 建置 dist/ 並同步至本機 Nginx 網站目錄
# ==============================================================================

MODE="${1:-docker}"

if [ "$MODE" = "docker" ]; then
  PORT="${2:-8080}"
  echo ">>> [Docker 模式] 建置並啟動 AEROFIELD Web (Port: ${PORT})..."
  AEROFIELD_PORT="${PORT}" docker compose up -d --build
  echo ">>> 部署完成！本機測試位址：http://127.0.0.1:${PORT}"
  echo ">>> 若使用既有 Nginx / Caddy / Cloudflare Tunnel，將 aerofield-hud.peterswork.dpdns.org 反向代理至 http://127.0.0.1:${PORT} 即可。"

elif [ "$MODE" = "nginx" ]; then
  TARGET_DIR="${2:-/var/www/aerofield}"
  echo ">>> [Nginx 靜態目錄模式] 安裝相依套件並建置正式版..."
  npm ci
  npm run build

  echo ">>> 同步 dist/ 至 ${TARGET_DIR} ..."
  sudo mkdir -p "${TARGET_DIR}"
  sudo rsync -av --delete dist/ "${TARGET_DIR}/"

  echo ">>> 複製範例 Nginx 設定或重新載入 Nginx..."
  if command -v nginx >/dev/null 2>&1; then
    sudo nginx -t && sudo systemctl reload nginx
  fi
  echo ">>> 部署完成！靜態檔案已更新至 ${TARGET_DIR}。"

else
  echo "使用方式："
  echo "  ./deploy-gcp.sh docker [PORT]        (預設 8080)"
  echo "  ./deploy-gcp.sh nginx [TARGET_DIR]   (預設 /var/www/aerofield)"
  exit 1
fi
