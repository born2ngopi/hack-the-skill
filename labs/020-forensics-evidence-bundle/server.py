import base64
import hashlib
import io
import json
import struct
import zipfile
import zlib
from http.server import BaseHTTPRequestHandler, HTTPServer

FLAG = "HTS{z1p_m4n1f3st_png_t3xt_tr4c3}"


def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def build_png(rgb: tuple[int, int, int], metadata: dict[str, str]) -> bytes:
    width, height = 16, 16
    signature = b"\x89PNG\r\n\x1a\n"
    ihdr = png_chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))

    text_chunks = b"".join(
        png_chunk(b"tEXt", k.encode("latin1") + b"\x00" + v.encode("latin1"))
        for k, v in metadata.items()
    )

    row = b"\x00" + bytes(rgb) * width
    raw_pixels = row * height
    idat = png_chunk(b"IDAT", zlib.compress(raw_pixels, level=9))
    iend = png_chunk(b"IEND", b"")
    return signature + ihdr + text_chunks + idat + iend


def sha256_hex(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def build_artifacts() -> tuple[bytes, bytes]:
    cap1 = build_png(
        (28, 45, 68),
        {"Comment": "baseline-capture-01", "Capture-Host": "ws-ops-01"},
    )
    cap2_baseline = build_png(
        (36, 58, 84),
        {"Comment": "baseline-capture-02", "Capture-Host": "ws-ops-02"},
    )
    encoded_trace = base64.b64encode(f"trace_token={FLAG}".encode("utf-8")).decode("ascii")
    cap2_modified = build_png(
        (36, 58, 84),
        {
            "Comment": "baseline-capture-02",
            "Capture-Host": "ws-ops-02",
            "Audit-Trace": encoded_trace,
        },
    )
    cap3 = build_png(
        (44, 70, 96),
        {"Comment": "baseline-capture-03", "Capture-Host": "ws-ops-03"},
    )

    manifest_lines = [
        f"{sha256_hex(cap1)}  capture-01.png",
        f"{sha256_hex(cap2_baseline)}  capture-02.png",
        f"{sha256_hex(cap3)}  capture-03.png",
    ]
    manifest_bytes = ("\n".join(manifest_lines) + "\n").encode("utf-8")

    readme_bytes = (
        "Incident Case: IR-2026-12\n"
        "Contents: Three workstation PNG captures and baseline manifest.sha256.\n"
        "Note: One capture was re-packaged by the collector daemon after baseline hashing.\n"
    ).encode("utf-8")

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("README.txt", readme_bytes)
        zf.writestr("manifest.sha256", manifest_bytes)
        zf.writestr("capture-01.png", cap1)
        zf.writestr("capture-02.png", cap2_modified)
        zf.writestr("capture-03.png", cap3)

    return buf.getvalue(), manifest_bytes


ZIP_BUNDLE, MANIFEST_BYTES = build_artifacts()


class PortalHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: object) -> None:
        return

    def send_bytes(self, status: int, content_type: str, body: bytes, extra_headers: dict[str, str] | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/health":
            self.send_bytes(200, "application/json", json.dumps({"status": "ok"}).encode("utf-8"))
            return

        if self.path == "/":
            payload = {
                "service": "incident-evidence-portal",
                "case_id": "IR-2026-12",
                "artifacts": [
                    {
                        "name": "incident-2026-12.zip",
                        "url": "/artifacts/incident-2026-12.zip",
                        "sha256": sha256_hex(ZIP_BUNDLE),
                    },
                    {
                        "name": "manifest.sha256",
                        "url": "/artifacts/manifest.sha256",
                    },
                ],
            }
            self.send_bytes(200, "application/json", json.dumps(payload, indent=2).encode("utf-8"))
            return

        if self.path == "/artifacts/incident-2026-12.zip":
            self.send_bytes(
                200,
                "application/zip",
                ZIP_BUNDLE,
                {"Content-Disposition": 'attachment; filename="incident-2026-12.zip"'},
            )
            return

        if self.path == "/artifacts/manifest.sha256":
            self.send_bytes(200, "text/plain; charset=utf-8", MANIFEST_BYTES)
            return

        self.send_bytes(404, "application/json", json.dumps({"error": "not found"}).encode("utf-8"))


if __name__ == "__main__":
    server = HTTPServer(("0.0.0.0", 3000), PortalHandler)
    print("Lab 020 listening on 3000", flush=True)
    server.serve_forever()
