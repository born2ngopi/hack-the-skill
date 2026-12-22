#!/usr/bin/env bash
set -euo pipefail

python3 - <<'PY'
import base64
import hashlib
import io
import json
import os
import struct
import sys
import urllib.request
import zipfile

host = os.environ["TARGET_HOST"]
port = os.environ["TARGET_PORT"]
expected_sha256 = os.environ["EXPECTED_FLAG_SHA256"]
base_url = f"http://{host}:{port}"

with urllib.request.urlopen(f"{base_url}/", timeout=5) as resp:
    index_data = json.loads(resp.read().decode("utf-8"))

zip_url = None
for item in index_data.get("artifacts", []):
    if str(item.get("name", "")).endswith(".zip"):
        zip_url = item["url"]
        break

if not zip_url:
    print("ZIP artifact URL missing from portal index", file=sys.stderr)
    sys.exit(1)

with urllib.request.urlopen(f"{base_url}{zip_url}", timeout=5) as resp:
    zip_bytes = resp.read()

with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
    manifest_text = zf.read("manifest.sha256").decode("utf-8")
    mismatched_png = None
    for line in manifest_text.splitlines():
        line = line.strip()
        if not line:
            continue
        recorded_hash, filename = line.split(None, 1)
        filename = filename.strip()
        file_bytes = zf.read(filename)
        actual_hash = hashlib.sha256(file_bytes).hexdigest()
        if actual_hash != recorded_hash:
            mismatched_png = file_bytes
            break

if mismatched_png is None:
    print("No modified PNG detected against manifest.sha256", file=sys.stderr)
    sys.exit(1)

if not mismatched_png.startswith(b"\x89PNG\r\n\x1a\n"):
    print("Modified artifact is not a valid PNG", file=sys.stderr)
    sys.exit(1)

offset = 8
audit_trace = None
while offset < len(mismatched_png):
    length = struct.unpack(">I", mismatched_png[offset : offset + 4])[0]
    chunk_type = mismatched_png[offset + 4 : offset + 8]
    chunk_data = mismatched_png[offset + 8 : offset + 8 + length]
    offset += 12 + length
    if chunk_type == b"tEXt" and b"\x00" in chunk_data:
        key, val = chunk_data.split(b"\x00", 1)
        if key.decode("latin1") == "Audit-Trace":
            audit_trace = val.decode("latin1")
            break

if not audit_trace:
    print("Audit-Trace tEXt chunk not found", file=sys.stderr)
    sys.exit(1)

decoded = base64.b64decode(audit_trace).decode("utf-8").strip()
token = decoded.split("=", 1)[-1].strip()
actual_flag_sha256 = hashlib.sha256(token.encode("utf-8")).hexdigest()

if actual_flag_sha256 != expected_sha256:
    print("Recovered flag digest mismatch", file=sys.stderr)
    sys.exit(1)
PY
