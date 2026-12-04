import http.server
import json
import os
import sys
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BOOT_JS_PATH = os.path.join(BASE_DIR, "boot.js")
LOG_FILE_PATH = os.path.join(BASE_DIR, "captured_logs.jsonl")
HOST = "127.0.0.1"
PORT = 8080


class MockHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Suppress default noisy HTTP logs; we print structured logs ourselves
        pass

    def _send_bytes(self, code, content_type, data: bytes):
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/boot.js":
            try:
                with open(BOOT_JS_PATH, "rb") as f:
                    data = f.read()
                print(f"[{datetime.now().strftime('%H:%M:%S')}] [SERVE] /boot.js ({len(data)} bytes)", flush=True)
                self._send_bytes(200, "application/javascript; charset=utf-8", data)
            except Exception as e:
                self._send_bytes(500, "text/plain", str(e).encode("utf-8"))
            return

        if path == "/ping":
            self._send_bytes(200, "application/json", b'{"ok":true}')
            return

        self._send_bytes(404, "text/plain", b"Not Found")

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        length = int(self.headers.get("Content-Length", "0") or "0")
        raw = self.rfile.read(length) if length > 0 else b""

        if path == "/log":
            text = raw.decode("utf-8", errors="replace")
            try:
                obj = json.loads(text)
            except Exception:
                obj = {"raw": text}
            obj["ts"] = datetime.now().strftime("%H:%M:%S.%f")[:-3]
            with open(LOG_FILE_PATH, "a", encoding="utf-8") as lf:
                lf.write(json.dumps(obj, ensure_ascii=False) + "\n")
            kind = obj.get("kind", "LOG")
            msg = obj.get("msg", text)
            print(f"[{obj['ts']}] [{kind}] {msg}", flush=True)
            self._send_bytes(200, "application/json", b'{"ok":true}')
            return

        self._send_bytes(404, "text/plain", b"Not Found")


def main():
    # Clear previous session log on fresh start
    with open(LOG_FILE_PATH, "w", encoding="utf-8") as lf:
        lf.write("")
    server = http.server.ThreadingHTTPServer((HOST, PORT), MockHandler)
    print(f"Offline Mock Server listening on http://{HOST}:{PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server...", flush=True)
        server.server_close()


if __name__ == "__main__":
    main()
