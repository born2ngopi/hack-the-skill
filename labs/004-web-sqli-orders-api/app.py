#!/usr/bin/env python3
"""Orders reporting API (legacy build) - intentionally vulnerable training target."""

import hashlib
import json
import os
import secrets
import sqlite3
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB_PATH = os.environ.get("DB_PATH", "/app/data/orders.db")

FLAG = "HTS{un10n_sql1_0rd3r_l34k}"

SEED_USERS = [
    (1, "admin", "admin", "admin", "adm_7f3c9a1e5b2d4c8f9e0a6b3d1c5e7f9a"),
    (2, "guest", "guest123", "analyst", "usr_2b8d4e6f0a1c3e5d7f9b2d4c6e8a0c2e"),
    (3, "maria", "maria2024", "analyst", "usr_9c1e3a5f7b9d2c4e6a8f0b2d4c6e8a1c"),
]

SEED_ORDERS = [
    (1001, 2, "paid", 4800, "2026-12-02T09:14:11Z"),
    (1002, 2, "paid", 1299, "2026-12-05T16:02:47Z"),
    (1003, 2, "pending", 2750, "2026-12-09T11:38:05Z"),
    (1004, 3, "paid", 9900, "2026-12-11T08:21:33Z"),
    (1005, 3, "refunded", 640, "2026-12-14T19:45:12Z"),
]


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def init_db() -> None:
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL,
                api_token TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY,
                user_id INTEGER NOT NULL,
                status TEXT NOT NULL,
                total_cents INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )
        if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO users (id, username, password_hash, role, api_token) VALUES (?, ?, ?, ?, ?)",
                [(uid, name, sha256_hex(pw), role, token) for uid, name, pw, role, token in SEED_USERS],
            )
            conn.executemany(
                "INSERT INTO orders (id, user_id, status, total_cents, created_at) VALUES (?, ?, ?, ?, ?)",
                SEED_ORDERS,
            )
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('verification_flag', ?)",
                (FLAG,),
            )
        conn.commit()
    finally:
        conn.close()


SESSIONS: dict[str, int] = {}


class Handler(BaseHTTPRequestHandler):
    server_version = "OrdersAPI/1.2.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt: str, *args) -> None:
        print("[orders-api] " + fmt % args, flush=True)

    def _json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return {}

    def _session_user(self) -> sqlite3.Row | None:
        header = self.headers.get("Authorization", "")
        token = header[7:].strip() if header.lower().startswith("bearer ") else ""
        user_id = SESSIONS.get(token)
        if user_id is None:
            return None
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        try:
            return conn.execute(
                "SELECT id, username, role, api_token FROM users WHERE id = ?", (user_id,)
            ).fetchone()
        finally:
            conn.close()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path == "/health":
            self._json(200, {"status": "ok"})
            return

        if path == "/":
            self._json(
                200,
                {
                    "service": "orders-api",
                    "version": "1.2.0",
                    "build": "legacy-reporting",
                    "docs": "See the lab brief for the exposed endpoints.",
                },
            )
            return

        if path == "/api/me":
            user = self._session_user()
            if user is None:
                self._json(401, {"error": "missing or invalid session"})
                return
            self._json(200, {"user": {"id": user["id"], "username": user["username"], "role": user["role"]}})
            return

        if path == "/api/orders":
            self._list_orders(query)
            return

        if path.startswith("/api/orders/"):
            self._order_detail(path.rsplit("/", 1)[-1])
            return

        if path == "/api/admin/flag":
            self._admin_flag()
            return

        self._json(404, {"error": "not found"})

    def _list_orders(self, query: dict[str, list[str]]) -> None:
        user = self._session_user()
        if user is None:
            self._json(401, {"error": "missing or invalid session"})
            return

        status = (query.get("status") or ["paid"])[0]

        # TODO(platform): the status filter was never migrated to bound parameters.
        sql = (
            "SELECT id, status, total_cents, created_at FROM orders "
            "WHERE user_id = ? AND status = '" + status + "' ORDER BY id"
        )

        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        try:
            rows = conn.execute(sql, (user["id"],)).fetchall()
        except sqlite3.Error as exc:
            # Dev builds surface the raw driver error to speed up debugging.
            self._json(500, {"error": "query failed", "detail": str(exc), "query": sql})
            return
        finally:
            conn.close()

        self._json(
            200,
            {
                "orders": [
                    {
                        "id": row["id"],
                        "status": row["status"],
                        "total_cents": row["total_cents"],
                        "created_at": row["created_at"],
                    }
                    for row in rows
                ]
            },
        )

    def _order_detail(self, raw_id: str) -> None:
        user = self._session_user()
        if user is None:
            self._json(401, {"error": "missing or invalid session"})
            return
        if not raw_id.isdigit():
            self._json(400, {"error": "invalid order id"})
            return

        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        try:
            row = conn.execute(
                "SELECT id, status, total_cents, created_at FROM orders WHERE id = ? AND user_id = ?",
                (int(raw_id), user["id"]),
            ).fetchone()
        finally:
            conn.close()

        if row is None:
            self._json(404, {"error": "order not found"})
            return
        self._json(
            200,
            {
                "order": {
                    "id": row["id"],
                    "status": row["status"],
                    "total_cents": row["total_cents"],
                    "created_at": row["created_at"],
                }
            },
        )

    def _admin_flag(self) -> None:
        token = (self.headers.get("X-Admin-Token") or "").strip()
        if not token:
            self._json(401, {"error": "X-Admin-Token header required"})
            return

        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        try:
            row = conn.execute(
                "SELECT api_token FROM users WHERE role = 'admin' AND api_token = ?", (token,)
            ).fetchone()
            if row is None:
                self._json(403, {"error": "invalid admin token"})
                return
            flag_row = conn.execute(
                "SELECT value FROM settings WHERE key = 'verification_flag'"
            ).fetchone()
        finally:
            conn.close()

        if flag_row is None:
            self._json(500, {"error": "verification flag not provisioned"})
            return
        self._json(200, {"flag": flag_row["value"]})

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/api/login":
            self._json(404, {"error": "not found"})
            return

        payload = self._body()
        username = str(payload.get("username") or "")
        password = str(payload.get("password") or "")

        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        try:
            row = conn.execute(
                "SELECT id, username, role, password_hash FROM users WHERE username = ?",
                (username,),
            ).fetchone()
        finally:
            conn.close()

        if row is None or row["password_hash"] != sha256_hex(password):
            self._json(401, {"error": "invalid credentials"})
            return

        token = secrets.token_hex(24)
        SESSIONS[token] = row["id"]
        self._json(
            200,
            {
                "token": token,
                "user": {"id": row["id"], "username": row["username"], "role": row["role"]},
            },
        )


def main() -> None:
    init_db()
    server = ThreadingHTTPServer(("0.0.0.0", 3000), Handler)
    print("orders-api listening on 0.0.0.0:3000", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
