#!/usr/bin/env python3
"""Customer lookup service (intentionally vulnerable training target)."""

import json
import os
import sqlite3
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB_PATH = os.environ.get("DB_PATH", "/app/data/app.db")
FLAG = "HTS{bl1nd_b00l34n_sql1_0r4cl3}"


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE);
            CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
            """
        )
        if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO users (email) VALUES (?)",
                [("alice@example.com",), ("bob@example.com",), ("carol@example.com",)],
            )
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('verification_flag', ?)",
                (FLAG,),
            )
        conn.commit()
    finally:
        conn.close()


class Handler(BaseHTTPRequestHandler):
    server_version = "Lookup/2.1.0"

    def log_message(self, fmt, *args):
        print("[lookup] " + fmt % args, flush=True)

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
            self._json(200, {"service": "lookup", "version": "2.1.0"})
            return

        if parsed.path == "/api/lookup":
            email = (query.get("email") or [""])[0]
            if not email:
                self._json(400, {"error": "email parameter required"})
                return

            sql = "SELECT COUNT(*) FROM users WHERE email = '" + email + "'"
            registered = False
            try:
                conn = sqlite3.connect(DB_PATH)
                try:
                    registered = conn.execute(sql).fetchone()[0] > 0
                finally:
                    conn.close()
            except sqlite3.Error:
                # Never leak driver errors to clients.
                registered = False

            self._json(200, {"registered": registered})
            return

        self._json(404, {"error": "not found"})


def main():
    init_db()
    server = ThreadingHTTPServer(("0.0.0.0", 3000), Handler)
    print("lookup listening on 0.0.0.0:3000", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
