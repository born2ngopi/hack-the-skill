#!/usr/bin/env python3
"""Network diagnostics microservice (intentionally vulnerable training target)."""

import json
import subprocess
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BLOCKED_CHARS = [";", "|", "&", "`", ">", "<"]
MAX_NAME_LENGTH = 512


class Handler(BaseHTTPRequestHandler):
    server_version = "Diagnostics/0.9.4"

    def log_message(self, fmt, *args):
        print("[diagnostics] " + fmt % args, flush=True)

    def _json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        query = urllib.parse.parse_qs(parsed.query)

        if parsed.path == "/health":
            self._json(200, {"status": "ok"})
            return

        if parsed.path == "/":
            self._json(
                200,
                {
                    "service": "diagnostics",
                    "version": "0.9.4",
                    "endpoints": {
                        "GET /health": "liveness probe",
                        "GET /api/dns?name=<host>": "resolve a hostname with getent",
                    },
                },
            )
            return

        if parsed.path == "/api/dns":
            name = (query.get("name") or [""])[0].strip()
            if not name:
                self._json(400, {"error": "name parameter required"})
                return
            if len(name) > MAX_NAME_LENGTH:
                self._json(400, {"error": "name parameter too long"})
                return
            if any(ch in name for ch in BLOCKED_CHARS):
                self._json(400, {"error": "name contains forbidden characters"})
                return

            # Support engineers asked for a quick resolver. The name is passed
            # straight into the shell so both short and FQDN lookups work.
            try:
                result = subprocess.run(
                    "getent hosts " + name,
                    shell=True,
                    capture_output=True,
                    text=True,
                    timeout=5,
                )
            except subprocess.TimeoutExpired:
                self._json(504, {"error": "lookup timed out"})
                return

            self._json(
                200,
                {
                    "name": name,
                    "exit_code": result.returncode,
                    "stdout": result.stdout,
                    "stderr": result.stderr,
                },
            )
            return

        self._json(404, {"error": "not found"})


def main():
    server = ThreadingHTTPServer(("0.0.0.0", 3000), Handler)
    print("diagnostics listening on 0.0.0.0:3000", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
