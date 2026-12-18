"""[🎬 ส่งเพลงเข้า AutoFlow]: hand a finished song from the library to RMB AutoFlow.

1. Copy the master audio (.wav / .mp3; FLAC/Opus/others are converted to 16-bit 48 kHz WAV) into
   /RMB_AutoFlow/00_Inbox/{ticket_id}_master.wav|mp3, plus {ticket_id}_song.json (lyrics, style_prompt, bpm,
   duration_s, ...) and {ticket_id}_lyrics.txt. Every file is written as .part and then renamed.
2. Create the inbox_ticket through the State Broker (action put_ticket, actor colab_music, signed with BROKER_SECRET,
   idempotency key "ticket:{ticket_id}"). n8n picks the ticket up and starts the MV project.
3. If the Broker cannot be reached, the ticket file itself is written to 00_Inbox/ (n8n lists the inbox through the
   Broker, so it is still picked up once the Broker is back).

Environment: RMB_STUDIO_ROOT / RMB_AUTOFLOW_ROOT (default: MyDrive/RMB_Studio, then MyDrive/RMB_AutoFlow), RMB_BROKER_URL,
             RMB_BROKER_TOKEN (= TOKEN_COLAB_MUSIC), RMB_BROKER_SECRET
"""
from __future__ import annotations

import json
import os
import random
import re
import shutil
import string
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

from autoflow_broker import BrokerClient, BrokerError, copy_atomic, write_atomic

TICKET_SCHEMA = "rmb-autoflow/inbox_ticket@1"
CHANNEL = "rmb_music_button"
MIME = {".wav": "audio/wav", ".mp3": "audio/mpeg"}
PROJECT_NAME_RE = re.compile(r"[^A-Za-z0-9_-]+")


ROOT_NAMES = ("RMB_Studio", "RMB_AutoFlow")   # RMB Studio v3 P7: RMB_AutoFlow renamed in place to RMB_Studio
DEFAULT_PARENT = "/content/drive/MyDrive"


def autoflow_root(env: Optional[dict] = None, parent: str = DEFAULT_PARENT) -> Path:
    """RMB_STUDIO_ROOT / RMB_AUTOFLOW_ROOT that exists, else the renamed sibling (RMB_Studio / RMB_AutoFlow),
    else MyDrive/RMB_Studio or MyDrive/RMB_AutoFlow, else the env value (or the old default)."""
    env = os.environ if env is None else env
    given = [Path(env[k]) for k in ("RMB_STUDIO_ROOT", "RMB_AUTOFLOW_ROOT") if env.get(k)]
    for p in given:
        if p.is_dir():
            return p
    for base in [p.parent for p in given if p.name in ROOT_NAMES] + ([] if given else [Path(parent)]):
        for n in ROOT_NAMES:
            if (base / n).is_dir():
                return base / n
    return given[0] if given else Path(parent) / ROOT_NAMES[1]


def broker_from_env() -> BrokerClient:
    root = autoflow_root()
    return BrokerClient(os.environ.get("RMB_BROKER_URL", ""), os.environ.get("RMB_BROKER_TOKEN", ""),
                        secret=os.environ.get("RMB_BROKER_SECRET", ""), actor="colab_music",
                        events_dir=str(root / "_System" / "events"), retries=3)


def status() -> dict[str, Any]:
    root = autoflow_root()
    b = broker_from_env()
    return {"root": str(root), "root_exists": (root / "00_Inbox").is_dir() or root.is_dir(), "broker": b.enabled}


def new_ticket_id(now: Optional[datetime] = None) -> str:
    now = now or datetime.now()
    tail = "".join(random.choice(string.ascii_lowercase + string.digits) for _ in range(4))
    return f"{now.strftime('%Y%m%d-%H%M%S')}_{CHANNEL}_{tail}"


def project_name(title: str) -> Optional[str]:
    s = PROJECT_NAME_RE.sub("", "".join(w[:1].upper() + w[1:] for w in re.split(r"[\s_-]+", title or "") if w))
    s = re.sub(r"^[^A-Za-z0-9]+", "", s)[:48]
    return s or None                                    # Thai-only title → n8n lets Gemini pick an English name


def to_wav(src: Path, dst: Path) -> None:
    part = dst.with_name(dst.name + ".part")
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(src), "-ar", "48000", "-c:a", "pcm_s16le",
                        "-f", "wav", str(part)], capture_output=True, text=True, timeout=600)
    if r.returncode != 0 or not part.exists():
        part.unlink(missing_ok=True)
        raise RuntimeError(f"แปลงเป็น WAV ไม่ได้: {r.stderr.strip()[:300]}")
    os.replace(part, dst)


def _num(v: Any, lo: float, hi: float) -> Optional[float]:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if lo <= x <= hi else None


def song_info(track: dict[str, Any]) -> dict[str, Any]:
    """lyrics / style_prompt / bpm / duration_s from the library sidecar (.json next to the audio)."""
    s = track.get("settings") or {}
    ui = s.get("ui") or {}
    lyrics = (s.get("lyrics") or "").strip()
    if s.get("instrumental"):
        lyrics = ""
    bpm = _num(s.get("bpm") or ui.get("bpm"), 30, 260)
    return {
        "title": (track.get("title") or "").strip()[:120] or Path(track["name"]).stem[:120],
        "lyrics": lyrics,
        "style_prompt": (s.get("caption") or "").strip(),
        "bpm": int(bpm) if bpm and float(bpm).is_integer() else bpm,
        "key": (s.get("keyscale") or ui.get("key") or None),
        "duration_s": round(float(track["duration_sec"]), 3) if track.get("duration_sec") else None,
        "language": s.get("language") or ui.get("lang") or None,
        "instrumental": bool(s.get("instrumental")),
        "seed": s.get("seed"),
        "source_take": track["name"],
    }


def send(audio: Path, track: dict[str, Any], *, aspect: str = "16:9", brief: Optional[str] = None,
         storyboard_by: str = "claude_desktop", upscale_recipe: str = "smart", subtitles: Optional[bool] = None,
         broker: Optional[BrokerClient] = None, root: Optional[Path] = None, now: Optional[datetime] = None) -> dict[str, Any]:
    root = root or autoflow_root()
    if not root.is_dir():
        raise FileNotFoundError(f"ไม่พบโฟลเดอร์ {root} บน Drive (สร้าง RMB_AutoFlow ตามคู่มือก่อน)")
    if aspect not in ("16:9", "9:16"):
        raise ValueError("aspect ต้องเป็น 16:9 หรือ 9:16")
    if storyboard_by not in ("claude_desktop", "gemini"):
        raise ValueError("storyboard_by ต้องเป็น claude_desktop หรือ gemini")
    if upscale_recipe not in ("seedvr2", "flashvsr", "seedvr2_flashvsr", "smart", "none"):
        raise ValueError("upscale_recipe ไม่ถูกต้อง")
    info = song_info(track)
    inbox = root / "00_Inbox"
    inbox.mkdir(parents=True, exist_ok=True)
    tid = new_ticket_id(now)
    files: list[dict[str, Any]] = []

    ext = audio.suffix.lower()
    master = inbox / f"{tid}_master{ext if ext in MIME else '.wav'}"
    if ext in MIME:
        copy_atomic(str(audio), str(master))
    else:
        if not shutil.which("ffmpeg"):
            raise RuntimeError("ต้องมี ffmpeg เพื่อแปลงไฟล์เป็น WAV")
        to_wav(audio, master)
    files.append({"role": "master_audio", "name": master.name, "mime": MIME[master.suffix], "bytes": master.stat().st_size})

    meta = dict(info, ticket_id=tid, sent_at=(now or datetime.now()).astimezone().isoformat(timespec="seconds"),
                master=master.name, sample_rate=None)
    data = json.dumps(meta, ensure_ascii=False, indent=2).encode("utf-8")
    write_atomic(str(inbox / f"{tid}_song.json"), data)
    files.append({"role": "song_meta", "name": f"{tid}_song.json", "mime": "application/json", "bytes": len(data)})
    if info["lyrics"]:
        ly = info["lyrics"].encode("utf-8")
        write_atomic(str(inbox / f"{tid}_lyrics.txt"), ly)
        files.append({"role": "lyrics", "name": f"{tid}_lyrics.txt", "mime": "text/plain", "bytes": len(ly)})

    request: dict[str, Any] = {
        "mode": "mv", "entry_type": "song_first", "timing_mode": "beat_grid",   # เพลงคือจุดเริ่ม ล็อกช็อตตามจังหวะเพลง
        "title": info["title"], "project_name": project_name(info["title"]),
        "brief_th": (brief or "").strip()[:4000] or None, "aspect": aspect, "upscale_recipe": upscale_recipe,
        "target_duration_s": None, "storyboard_by": storyboard_by, "storyboard_rev": None,
        "music": {"song_title": info["title"], "artist": "RMB", "bpm": info["bpm"], "key": (info["key"] or None) and str(info["key"])[:12],
                  "lyrics_text": info["lyrics"][:10000] or None, "source_take": info["source_take"][:240],
                  "style_prompt": info["style_prompt"][:2000] or None, "duration_s": info["duration_s"]},
    }
    if subtitles is not None:
        request["subtitle_enabled"] = bool(subtitles)
    ticket = {"schema": TICKET_SCHEMA, "ticket_id": tid, "action": "new_project", "channel": CHANNEL,
              "created_at": meta["sent_at"], "created_by": "colab_music", "project_id": None, "request": request,
              "files": files, "line": None, "status": "new"}

    b = broker or broker_from_env()
    via, note = "broker", None
    try:
        if not b.enabled:
            raise BrokerError("CONFIG", "ยังไม่ได้ตั้ง RMB_BROKER_URL / RMB_BROKER_TOKEN")
        b.call("put_ticket", {"ticket": ticket}, "ticket:" + tid)
    except BrokerError as e:
        if e.code not in ("NETWORK", "BUSY", "INTERNAL", "CONFIG"):
            raise
        # Broker unreachable: drop the ticket file next to the media; n8n's inbox scan picks it up later
        write_atomic(str(inbox / f"{tid}.ticket.json"), (json.dumps(ticket, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
        via, note = "inbox_file", str(e)
    return {"ok": True, "ticket_id": tid, "via": via, "note": note, "files": files, "ticket": ticket,
            "inbox": str(inbox)}
