#!/bin/sh
set -eu

redis-server --save "" --appendonly no --daemonize no &
REDIS_PID=$!

sleep 1

redis-cli -h 127.0.0.1 SET "session:guest" '{"user":"guest","role":"analyst","tenant":"acme"}' >/dev/null
redis-cli -h 127.0.0.1 SET "deploy:status" "ok" >/dev/null
redis-cli -h 127.0.0.1 HSET "app:secrets" verification_flag "HTS{r3d1s_un4uth_s3ss10n_l34k}" >/dev/null

wait "$REDIS_PID"
