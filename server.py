#!/usr/bin/env python3
"""Serve Near Work and save interest registrations."""

import json
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data" / "interest.jsonl"
PUBLIC = {
    "/", "/index.html", "/favicon.svg", "/css/styles.css",
    "/js/main.js", "/images/concept.svg", "/images/plan.svg",
    "/images/plan-portrait.svg", "/images/share.jpg",
}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        # Serve only the page and its assets; registrations stay off the web.
        if urlsplit(self.path).path not in PUBLIC:
            self.send_error(404)
            return None
        return super().send_head()

    def do_POST(self):
        if self.path != "/api/interest":
            self.send_error(404)
            return

        if self.headers.get_content_type() != "application/json":
            self.send_error(415)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 8000:
                raise ValueError
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict) or not all(
                isinstance(body.get(key, ""), str) for key in ("name", "contact", "area", "company")
            ):
                raise ValueError
        except ValueError:
            self.send_error(400)
            return

        entry = {
            "name": body.get("name", "").strip()[:80],
            "contact": body.get("contact", "").strip()[:120],
            "area": body.get("area", "").strip()[:40],
            "company": body.get("company", "").strip()[:80],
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
