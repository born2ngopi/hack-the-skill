#!/usr/bin/env bash
set -euo pipefail

# Root-owned ops watchdog: runs the healthcheck script every few seconds.
(
  while true; do
    echo "[watchdog] running /opt/ops/healthcheck.sh" >> /var/log/ops-health.log
    /opt/ops/healthcheck.sh >> /var/log/ops-health.log 2>&1 || true
    sleep 5
  done
) &

exec /usr/sbin/sshd -D -e
