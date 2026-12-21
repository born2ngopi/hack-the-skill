#!/usr/bin/env bash
set -euo pipefail

FLAG=$(python3 - "${TARGET_HOST}" "${TARGET_PORT}" <<'PY'
import socket
import sys

host, port = sys.argv[1], int(sys.argv[2])

sock = socket.create_connection((host, port), timeout=10)
f = sock.makefile("rb")


def read_reply():
    line = f.readline()
    if not line:
        raise SystemExit("connection closed")
    kind, rest = line[:1], line[1:].rstrip(b"\r\n")
    if kind == b"+":
        return rest.decode()
    if kind == b"-":
        raise SystemExit(f"redis error: {rest.decode()}")
    if kind == b":":
        return int(rest)
    if kind == b"$":
        n = int(rest)
        if n == -1:
            return None
        data = f.read(n)
        f.read(2)
        return data.decode()
    if kind == b"*":
        n = int(rest)
        return [read_reply() for _ in range(n)]
    raise SystemExit(f"unexpected reply: {line!r}")


def send(*args):
    payload = f"*{len(args)}\r\n".encode()
    for arg in args:
        raw = arg.encode()
        payload += f"${len(raw)}\r\n".encode() + raw + b"\r\n"
    sock.sendall(payload)
    return read_reply()


keys = send("KEYS", "*")
secrets_key = next((k for k in keys if "secret" in k), "app:secrets")
flat = send("HGETALL", secrets_key)
pairs = dict(zip(flat[0::2], flat[1::2]))
print(pairs["verification_flag"].strip())
PY
)

ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')
if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
