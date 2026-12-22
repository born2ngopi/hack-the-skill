#!/usr/bin/env bash
set -euo pipefail

FLAG=$(python3 - "${TARGET_HOST}" "${TARGET_PORT}" <<'PY'
import json
import socket
import sys

host, port = sys.argv[1], int(sys.argv[2])
sock = socket.create_connection((host, port), timeout=10)
stream = sock.makefile("rwb", buffering=0)


def readline():
    line = stream.readline()
    if not line:
        raise SystemExit("connection closed")
    return line.decode().rstrip("\r\n")


def send(line):
    stream.write((line + "\n").encode())
    return readline()


readline()  # banner
keys = []
stream.write(b"LIST\n")
while True:
    line = readline()
    if line == "END":
        break
    if line.startswith("ERR"):
        raise SystemExit("LIST failed")
    keys.append(line)

bootstrap = send("GET bootstrap")
token = json.loads(bootstrap)["admin_token"]
reply = send("AUTH " + token)
if not reply.startswith("OK"):
    raise SystemExit("authentication failed")

flag = send("GET verification_flag")
sock.close()
print(flag.strip())
PY
)

ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')
if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
