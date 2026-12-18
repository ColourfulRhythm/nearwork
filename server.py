#!/usr/bin/env python3
"""Serve Near Work and save interest registrations."""

import json
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data" / "interest.jsonl"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_POST(self):
        if self.path != "/api/interest":
            self.send_error(404)
            return

        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 8000:
            self.send_error(400)
            return

        try:
            body = json.loads(self.rfile.read(length))
        except json.JSONDecodeError:
            self.send_error(400)
            return

        entry = {
            "name": str(body.get("name", "")).strip()[:80],
            "contact": str(body.get("contact", "")).strip()[:120],
            "area": str(body.get("area", "")).strip()[:80],
            "company": str(body.get("company", "")).strip()[:80],
            "consent": body.get("consent") is True,
            "submittedAt": datetime.now(timezone.utc).isoformat(),
        }
        if not entry["name"] or not entry["contact"] or not entry["area"] or not entry["consent"]:
            self.send_error(400)
            return

        DATA.parent.mkdir(exist_ok=True)
        with DATA.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(entry, ensure_ascii=False) + "\n")

        payload = b'{"ok":true}\n'
        self.send_response(201)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8753), Handler).serve_forever()
