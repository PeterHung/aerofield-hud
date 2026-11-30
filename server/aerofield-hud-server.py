#!/usr/bin/env python3
"""
AEROFIELD HUD 靜態檔與 Supabase SSO 驗證伺服器（監聽 127.0.0.1:8082）
- 靜態資源服務：/var/www/aerofield-unity
- /api/auth/config：向本機 Hub (127.0.0.1:8083/api/health) 讀取公開 Supabase 設定與跨子網域 Cookie Domain
- /api/auth/verify：將 Bearer Token 轉發至本機 Hub (127.0.0.1:8083/api/services) 進行伺服器端 JWKS 與白名單驗證
"""
import functools
import http.server
import json
import os
import socketserver
import urllib.error
import urllib.request

STATIC_DIR = os.environ.get("AEROFIELD_STATIC_DIR", "/var/www/aerofield-unity")
HUB_INTERNAL_URL = os.environ.get("HUB_INTERNAL_URL", "http://127.0.0.1:8083")
HUB_PUBLIC_URL = os.environ.get("HUB_PUBLIC_URL", "https://hub.peterswork.dpdns.org/")
PORT = int(os.environ.get("AEROFIELD_PORT", "8082"))

CONTENT_SECURITY_POLICY = "; ".join(
    [
        "default-src 'self'",
        "script-src 'self' https://static.cloudflareinsights.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob:",
        "connect-src 'self' https://*.supabase.co https://*.peterswork.dpdns.org https://cloudflareinsights.com",
        "object-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
    ]
)

SECURITY_HEADERS: tuple[tuple[str, str], ...] = (
    ("Content-Security-Policy", CONTENT_SECURITY_POLICY),
    ("X-Frame-Options", "DENY"),
    ("X-Content-Type-Options", "nosniff"),
    ("Referrer-Policy", "strict-origin-when-cross-origin"),
    ("Cross-Origin-Opener-Policy", "same-origin-allow-popups"),
    ("Cross-Origin-Resource-Policy", "same-origin"),
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()"),
    ("Strict-Transport-Security", "max-age=31536000; includeSubDomains"),
)


class AerofieldHudHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".wasm": "application/wasm",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
        ".json": "application/json; charset=utf-8",
    }

    def send_json(self, status_code: int, payload: dict) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        req_path = self.path.split("?", 1)[0]

        if req_path == "/api/auth/config":
            self.handle_auth_config()
            return

        if req_path == "/api/auth/verify":
            self.handle_auth_verify()
            return

        super().do_GET()

    def handle_auth_config(self) -> None:
        try:
            req = urllib.request.Request(f"{HUB_INTERNAL_URL}/api/health", method="GET")
            with urllib.request.urlopen(req, timeout=3) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            self.send_json(
                200,
                {
                    "ok": True,
                    "hubUrl": HUB_PUBLIC_URL,
                    "sharedCookieDomain": data.get("sharedCookieDomain", "peterswork.dpdns.org"),
                    "supabase": data.get("supabase", {"enabled": False, "url": "", "anonKey": ""}),
                },
            )
        except Exception as exc:
            self.send_json(503, {"ok": False, "error": f"無法連線 Hub 認證設定：{exc}"})

    def handle_auth_verify(self) -> None:
        auth_header = self.headers.get("Authorization", "").strip()
        if not auth_header.startswith("Bearer "):
            self.send_json(401, {"ok": False, "error": "尚未登入，請先透過 Hub 完成 Supabase 登入。"})
            return

        try:
            req = urllib.request.Request(
                f"{HUB_INTERNAL_URL}/api/services",
                method="GET",
                headers={"Authorization": auth_header},
            )
            with urllib.request.urlopen(req, timeout=4) as resp:
                if resp.status == 200:
                    self.send_json(200, {"ok": True})
                    return
                self.send_json(resp.status, {"ok": False, "error": "驗證失敗"})
        except urllib.error.HTTPError as http_err:
            err_msg = f"驗證失敗（HTTP {http_err.code}）"
            try:
                body = json.loads(http_err.read().decode("utf-8"))
                if isinstance(body, dict) and body.get("error"):
                    err_msg = body["error"]
            except Exception:
                pass
            self.send_json(http_err.code, {"ok": False, "error": err_msg})
        except Exception as exc:
            self.send_json(503, {"ok": False, "error": f"認證服務暫時無法使用：{exc}"})

    def end_headers(self) -> None:
        """統一輸出快取策略與現代網頁安全標頭。"""
        req_path = self.path.split("?", 1)[0]
        if req_path.startswith("/assets/"):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        elif not req_path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache, must-revalidate")
        for header_name, header_value in SECURITY_HEADERS:
            self.send_header(header_name, header_value)
        super().end_headers()


class ReuseTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    handler = functools.partial(AerofieldHudHandler, directory=STATIC_DIR)
    with ReuseTCPServer(("127.0.0.1", PORT), handler) as httpd:
        httpd.serve_forever()
