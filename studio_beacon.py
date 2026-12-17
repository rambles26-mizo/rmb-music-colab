"""Announce this studio's public link to RMB Video Studio through Google Drive.

The Colab notebook writes the current Cloudflare link into a small local text file
(``RMB_PUBLIC_URL_FILE``, default ``/content/logs/rmb_music_public_url.txt``) when the
tunnel starts or restarts. The server reads that file every ``RMB_BEACON_EVERY`` seconds
(default 60) and writes a beacon:

    $RMB_AUTOFLOW_ROOT/_System/studios/<RMB_STUDIO_ID>.json
    {"id": "music", "url": "https://….trycloudflare.com", "state": "running" | "stopped",
     "updated_at": <epoch seconds>, "ttl_s": 180}

RMB Video Studio (v2.16+) reads the folder and shows the link with a live / stale / off light,
so nobody has to paste the link into Colab Secrets. The file is written as ``.part`` then
renamed, and on shutdown the server writes ``state: "stopped"``. Drive stays the only shared
store (the NAS keeps nothing), and no new HTTP endpoint is opened.

Environment (all optional): RMB_AUTOFLOW_ROOT, RMB_PUBLIC_URL_FILE, RMB_STUDIO_ID (default
``music``), RMB_BEACON_EVERY (seconds, 0 = off), RMB_BEACON_TTL (seconds, default 180).
"""

from __future__ import annotations

import json
import os
import re
import time
from pathlib import Path
from typing import Optional

DEFAULT_ROOT = "/content/drive/MyDrive/RMB_AutoFlow"
DEFAULT_URL_FILE = "/content/logs/rmb_music_public_url.txt"
_ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,39}$")
_URL = re.compile(r"^https?://[^\s\"'<>]{3,500}$")


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


class StudioBeacon:
    def __init__(self, studio_id: Optional[str] = None, root: Optional[str] = None,
                 url_file: Optional[str] = None, ttl_s: Optional[int] = None,
                 every_s: Optional[int] = None) -> None:
        sid = (studio_id or os.environ.get("RMB_STUDIO_ID") or "music").strip().lower()
        if not _ID.match(sid):
            raise ValueError(f"bad studio id {sid!r}")
        self.id = sid
        self.root = Path(root or os.environ.get("RMB_AUTOFLOW_ROOT") or DEFAULT_ROOT)
        self.url_file = Path(url_file or os.environ.get("RMB_PUBLIC_URL_FILE") or DEFAULT_URL_FILE)
        self.ttl_s = max(30, min(3600, ttl_s if ttl_s is not None else _env_int("RMB_BEACON_TTL", 180)))
        self.every_s = max(0, every_s if every_s is not None else _env_int("RMB_BEACON_EVERY", 60))
        self.last_url: Optional[str] = None

    @property
    def path(self) -> Path:
        return self.root / "_System" / "studios" / f"{self.id}.json"

    @property
    def enabled(self) -> bool:
        return self.every_s > 0

    def read_url(self) -> Optional[str]:
        """The link the notebook wrote, or None when missing / not an http(s) URL."""
        try:
            text = self.url_file.read_text(encoding="utf-8", errors="replace").strip()
        except OSError:
            return None
        line = text.splitlines()[0].strip() if text else ""
        return line if _URL.match(line) else None

    def drive_ready(self) -> bool:
        """Write only into a mounted Drive: the AutoFlow root or its parent (MyDrive) must exist,
        so a missing mount never fills the local disk with a fake /content/drive tree."""
        return self.root.is_dir() or self.root.parent.is_dir()

    def write(self, state: str = "running", now: Optional[float] = None) -> Optional[Path]:
        """Write the beacon atomically. Returns the path, or None when there is nothing to announce."""
        if state not in ("running", "stopped"):
            raise ValueError(f"bad state {state!r}")
        url = self.read_url()
        if state == "running" and not url:
            return None
        if not self.drive_ready():
            return None
        body = {"id": self.id, "url": url or self.last_url, "state": state,
                "updated_at": round(now if now is not None else time.time(), 1), "ttl_s": self.ttl_s}
        dst = self.path
        dst.parent.mkdir(parents=True, exist_ok=True)
        part = dst.with_name(dst.name + ".part")
        with open(part, "w", encoding="utf-8") as fh:
            json.dump(body, fh, ensure_ascii=False)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(part, dst)
        self.last_url = body["url"]
        return dst

    def tick(self) -> Optional[Path]:
        """One heartbeat; never raises (Drive hiccups must not hurt the studio)."""
        try:
            return self.write("running")
        except Exception:
            return None

    def stop(self) -> Optional[Path]:
        """Mark this studio closed, but only if we announced it before."""
        if self.last_url is None:
            return None
        try:
            return self.write("stopped")
        except Exception:
            return None
