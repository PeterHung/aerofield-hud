# AEROFIELD · 無人多旋翼機基本級術科模擬器（純 Web 航電座艙版）

依據交通部民用航空局 **AC 107-005D（勘誤 2026.1.21）** 規範重新打造的純 Web 3D 無人機基本級術科模擬器。
透過 **Stitch（Avionics Cockpit Telemetry HUD 設計系統）** 重新設計視覺介面，徹底移除原有 Unity 6 WebGL 載入等待與原生 UGUI 風格，改採 **Vite + React + TypeScript + Tailwind CSS + Three.js** 實作。

## 核心特色

- **專業航空飛控座艙風（Stitch 設計系統）**：深色玻璃擬態 HUD、等寬航電遙測數字、戰術雷達小地圖、FPV 人工地平線、Mode 2 雙虛擬搖桿。
- **純 Web Three.js 3D 考場引擎**：秒開免等待（Gzip 僅約 200 KB），包含修剪條紋草坪、I / II / III 級標準考場標線、H 停機坪、P1–P8 反光角錐、隨來風方向即時飄動之 3D 風向袋、高細節碳纖四軸無人機與全息 3D 導引軌道。
- **完整 A–G 七大術科系統**：
  - `A` 飛行前檢查（17 步驟，不計入 30 分鐘時限）
  - `B` 定點起降及四面停懸（五段各 ≥5 秒停懸檢核）
  - `C` 8 字水平圓（左逆時針／右順時針全息軌道與偏移量測）
  - `D` 側面懸停及前進、後退
  - `E` 高度保持五邊飛行（20m 等高五邊繞飛）
  - `F` 緊急處置程序（緊急返航口令 `[R]` 確認與近側內圈降落）
  - `G` 飛行後檢查（7 步驟，不計入 30 分鐘時限）
- **雙飛行模式與真實風力模擬**：支援 `定位模式 (P-MODE)` 與 `姿態模式 (ATTI)`（含慣性滑行與 270° 西風／90° 東風側推）。
- **四視角切換與原生 JSON 匯出**：支援 `目視 (3RD)`、`跟隨 (CHASE)`、`第一人稱 (FPV HUD)`、`俯視 (TOP)` 與瀏覽器原生下載 JSON 訓練紀錄。

---

## 本機開發

```bash
npm install
npm run dev
# 開啟 http://localhost:5173
```

---

## GCP VM 部署指南

將本專案目錄上傳至您的 GCP VM（例如透過 `git push`、`gcloud compute scp` 或 `rsync`）後，可任選以下兩種方式直接替換原本的 Unity 網站：

### 方式 A：Docker + Nginx 一鍵啟動（推薦）

```bash
chmod +x deploy-gcp.sh
./deploy-gcp.sh docker 8080
```

若您的 GCP VM 已透過 Nginx / Caddy / Cloudflare Tunnel 代理 `aerofield-hud.peterswork.dpdns.org`，只需將反向代理指向 `http://127.0.0.1:8082`（或對應容器埠號）即可。

### 方式 B：直接替換 GCP VM 既有 Nginx 靜態目錄

```bash
chmod +x deploy-gcp.sh
./deploy-gcp.sh nginx /var/www/aerofield
```

或在本機執行 `npm run build` 後，直接將 `dist/` 內所有靜態檔案覆蓋至您 GCP VM 原本放置 Unity `index.html` 與 `Build/` 的目錄即可立即生效！
