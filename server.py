"""ACE Music Flash Studio - FastAPI bridge between the web UI and ComfyUI.

What it does
------------
* Serves the static studio UI from ``web_ui/``.
* Turns a simple JSON request (caption, lyrics, duration, seed ...) into a
  ComfyUI API prompt using ``workflows/ace_music_flash_api.json``.
* Proxies the ComfyUI websocket (``/ws``) so the browser gets live progress
  through a single public URL (Cloudflare Tunnel).
* Watches every job it queues and, when ComfyUI finishes, copies the audio
  into the Google Drive library folder together with a ``.json`` sidecar that
  stores the settings used, so tracks survive the Colab runtime.

Configuration is done with environment variables (all optional):

    COMFY_URL            http://127.0.0.1:8188
    RMB_OUTPUT_DIR       /content/drive/MyDrive/ComfyUI/RMB_Music_Output
    RMB_WORKFLOW         <repo>/workflows/ace_music_flash_api.json
    RMB_CHECKPOINT       ace_music_v1_flash_int8_convrot.safetensors
    RMB_HOST / RMB_PORT  0.0.0.0 / 8000
    RMB_IDLE_FREE        seconds of idle queue before ComfyUI is asked to free GPU / RAM (0 = off, default 900)
    RMB_CU_LEDGER        shared Colab CU ledger, default /content/drive/MyDrive/ComfyUI/colab_cu_ledger.json
                         (the same file rmb-video-colab uses; RMB_CU=0 turns CU tracking off)
    RMB_TZ               time zone for the ledger's daily totals (default Asia/Bangkok)
    RMB_AUTOFLOW_ROOT    RMB Studio / AutoFlow folder on Drive (RMB_STUDIO_ROOT wins; default MyDrive/RMB_Studio, then RMB_AutoFlow)
    RMB_BROKER_URL / RMB_BROKER_TOKEN (= TOKEN_COLAB_MUSIC) / RMB_BROKER_SECRET
                         State Broker used by the [🎬 ส่งเพลงเข้า AutoFlow] button
"""

from __future__ import annotations

import array
import asyncio
import copy
import gc
import json
import logging
import os
import random
import re
import shutil
import subprocess
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Literal, Optional
from urllib.parse import quote

import aiohttp
import websockets
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

import autoflow_send
import music_handoff
from cu_ledger import CULedger

# --------------------------------------------------------------------------- #
# Configuration
# --------------------------------------------------------------------------- #
BASE_DIR = Path(__file__).resolve().parent
COMFY_URL = os.environ.get("COMFY_URL", "http://127.0.0.1:8188").rstrip("/")
COMFY_WS_URL = re.sub(r"^http", "ws", COMFY_URL) + "/ws"
# Shared RMB layout on Google Drive (also used by rmb-video-colab):
#   MyDrive/ComfyUI/RMB_Music_Source  - ACE Music checkpoint
#   MyDrive/ComfyUI/RMB_Music_Output  - generated songs (+ .json patches)
#   MyDrive/ComfyUI/RMB_Video_Source  - rmb-video-colab WORK_DIR (outputs/, refmods/, audio/ ...)
DRIVE_ROOT = Path(os.environ.get("RMB_DRIVE_ROOT", "/content/drive/MyDrive/ComfyUI"))
OUTPUT_DIR = Path(os.environ.get("RMB_OUTPUT_DIR", DRIVE_ROOT / "RMB_Music_Output"))
VIDEO_DIR = Path(os.environ.get("RMB_VIDEO_DIR", DRIVE_ROOT / "RMB_Video_Source"))
DRIVE_MOUNT = Path(os.environ.get("RMB_DRIVE_MOUNT", "/content/drive"))
WORKFLOW_PATH = Path(os.environ.get("RMB_WORKFLOW", BASE_DIR / "workflows" / "ace_music_flash_api.json"))
CHECKPOINT = os.environ.get("RMB_CHECKPOINT", "ace_music_v1_flash_int8_convrot.safetensors")
WEB_DIR = BASE_DIR / "web_ui"
POLL_SECONDS = float(os.environ.get("RMB_POLL_SECONDS", "2"))
JOB_TIMEOUT_SECONDS = float(os.environ.get("RMB_JOB_TIMEOUT", str(60 * 60)))
IDLE_FREE_SECONDS = float(os.environ.get("RMB_IDLE_FREE", "900"))
CU_PROJECT = "Ace Music Flash"
CU_ENABLED = os.environ.get("RMB_CU", "1") != "0"
CU_LEDGER_PATH = os.environ.get("RMB_CU_LEDGER") or str(DRIVE_ROOT / "colab_cu_ledger.json")
PROGRESS_RELAY_INTERVAL = 0.2   # at most ~5 progress messages per node per second reach the browser
LOG_LINE_MAX = 1200             # characters; longer log lines are cut
STATUS_TIMEOUT = aiohttp.ClientTimeout(total=5)   # status calls to ComfyUI must never hang the UI

AUDIO_EXTS = {".mp3", ".flac", ".opus", ".wav", ".ogg", ".m4a"}
VIDEO_EXTS = {".mp4", ".webm", ".mov", ".mkv"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
MEDIA_TYPES = {".mp3": "audio/mpeg", ".flac": "audio/flac", ".opus": "audio/ogg", ".m4a": "audio/mp4",
               ".ogg": "audio/ogg", ".wav": "audio/wav", ".mp4": "video/mp4", ".webm": "video/webm",
               ".mov": "video/quicktime", ".mkv": "video/x-matroska", ".png": "image/png",
               ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}

# Node titles inside the API workflow (falls back to the node ids below).
NODE_TITLES = {
    "checkpoint": ("Load ACE Music Flash", "1"),
    "caption": ("Caption", "2"),
    "lyrics": ("Lyrics", "3"),
    "duration": ("Duration", "4"),
    "seed": ("Seed", "5"),
    "abc": ("ACE Music Flash Generate ABC", "6"),
    "encode": ("ACE Music Flash Generate Music", "7"),
    "sampler": ("KSampler", "10"),
    "save": ("Save Audio", "13"),
}

logging.basicConfig(level=logging.INFO, format="%(asctime)s [rmb] %(levelname)s %(message)s")
log = logging.getLogger("rmb")


# --------------------------------------------------------------------------- #
# Live log hub: studio log records + ComfyUI's own log, streamed to the browser (SSE)
# --------------------------------------------------------------------------- #
class LogHub:
    def __init__(self, size: int = 1500) -> None:
        self.buffer: deque[dict[str, Any]] = deque(maxlen=size)
        self.subscribers: set[asyncio.Queue] = set()
        self.loop: Optional[asyncio.AbstractEventLoop] = None
        self.seq = 0

    def publish(self, src: str, level: str, msg: str, ts: Optional[float] = None) -> None:
        for line in str(msg).rstrip("\n").splitlines() or [""]:
            self.seq += 1
            item = {"id": self.seq, "t": ts or time.time(), "src": src, "level": level, "msg": line}
            self.buffer.append(item)
            for q in list(self.subscribers):
                if q.full():
                    continue
                q.put_nowait(item)

    def publish_threadsafe(self, src: str, level: str, msg: str) -> None:
        if self.loop and self.loop.is_running():
            try:
                if asyncio.get_running_loop() is self.loop:
                    self.publish(src, level, msg)
                    return
            except RuntimeError:
                pass
            self.loop.call_soon_threadsafe(self.publish, src, level, msg)
        else:
            self.publish(src, level, msg)


hub = LogHub()


class HubHandler(logging.Handler):
    def emit(self, record: logging.LogRecord) -> None:
        try:
            msg = record.getMessage()
            if record.exc_info:
                msg += "\n" + logging.Formatter().formatException(record.exc_info)
            hub.publish_threadsafe("studio", record.levelname.lower(), msg)
        except Exception:
            pass


log.addHandler(HubHandler())


def classify(line: str) -> str:
    low = line.lower()
    if "traceback" in low or "error" in low or "exception" in low or line.startswith("  File "):
        return "error"
    if "warn" in low:
        return "warning"
    return "info"


def clean_log_line(line: str) -> str:
    """Keep only the last frame of a carriage-return progress bar and cap the length."""
    if "\r" in line:
        frames = [f for f in line.split("\r") if f.strip()]
        line = frames[-1] if frames else ""
    line = line.rstrip()
    return line if len(line) <= LOG_LINE_MAX else line[:LOG_LINE_MAX] + " …"


async def comfy_log_pump() -> None:
    """Mirror ComfyUI's in-memory log (/internal/logs/raw) into the hub.

    ComfyUI keeps a 300-entry deque and *replaces* the last entry for every progress-bar
    frame (a write starting with "\r"). Entries are therefore tracked by their unique
    timestamp, a live progress frame (the last entry, not ending in a newline) is never
    treated as a finished line, and at most one frame every few seconds is shown.
    An earlier version lost its place whenever a frame was replaced and re-sent the whole
    300-line log every second, which flooded the browser during long progress bars.
    """
    seen: set = set()
    first = True
    partial = ""
    last_frame_pub = 0.0
    while True:
        try:
            assert http is not None
            async with http.get(f"{COMFY_URL}/internal/logs/raw") as resp:
                data = await resp.json(content_type=None) if resp.status < 400 else None
            entries = (data or {}).get("entries", []) or []
            keep: set = set()
            text = ""
            live_frame = None
            for i, e in enumerate(entries):
                t, m = e.get("t"), e.get("m", "") or ""
                is_last = i == len(entries) - 1
                if is_last and m.startswith("\r") and not m.endswith("\n"):
                    live_frame = m          # still updating: don't consume it yet
                    continue
                key = (t, m)
                keep.add(key)
                if key in seen or (first and i < len(entries) - 80):
                    continue
                text += m
            seen = keep
            first = False
            if text:
                text = partial + text
                lines = text.split("\n")
                partial = lines.pop()
                if len(partial) > 20000:          # runaway line without a newline
                    partial = partial[-2000:]
                for line in lines:
                    line = clean_log_line(line)
                    if line.strip():
                        hub.publish("comfy", classify(line), line)
            if live_frame is not None and time.time() - last_frame_pub > 5:
                frame = clean_log_line(live_frame)
                if frame.strip():
                    hub.publish("comfy", "info", f"⏳ {frame.strip()}")
                    last_frame_pub = time.time()
        except Exception:
            pass
        await asyncio.sleep(1.0)


# --------------------------------------------------------------------------- #
# Request model
# --------------------------------------------------------------------------- #
class GenerateRequest(BaseModel):
    caption: str = Field(..., description="Style / sound description. Must not be empty.")
    lyrics: str = Field("", description="Lyrics with [Verse]/[Chorus] tags. Empty = instrumental.")
    instrumental: bool = False
    title: str = ""
    duration: float = Field(60, ge=15, le=600, description="Maximum length in seconds.")
    seed: int = Field(-1, description="-1 = random")
    steps: int = Field(15, ge=1, le=100)
    cfg: float = Field(1.0, ge=0.0, le=20.0)
    sampler_name: str = Field("ab3", description="KSampler sampler (official template: ab3)")
    scheduler: str = Field("simple", description="KSampler scheduler (official template: simple)")
    score_mode: Literal["abc", "auto", "fast"] = Field(
        "abc",
        description="abc = separate score node (best structure), auto = encoder writes its own score, "
                    "fast = no score (quickest).",
    )
    # Language-model sampling of TextEncodeAceMusicFlash (music tokens) and the ABC score.
    music_temperature: float = Field(1.0, ge=0.05, le=2.0)
    music_top_p: float = Field(0.95, ge=0.01, le=1.0)
    abc_temperature: float = Field(0.7, ge=0.05, le=2.0)
    # Optional "supplied plan" (YAML) that pins tempo / key / metre / language exactly.
    lock_plan: bool = False
    bpm: Optional[int] = Field(None, ge=30, le=300)
    keyscale: Optional[str] = Field(None, max_length=40)
    timesignature: Optional[str] = Field(None, max_length=10)
    language: Optional[str] = Field(None, max_length=12)
    variations: int = Field(1, ge=1, le=4, description="Separate renders with seed, seed+1, ...")
    format: Literal["mp3", "flac", "opus", "wav"] = "mp3"
    quality: str = "V0"
    # Natural ending (vocal mode): +15 s of token headroom for the music stage, an [Outro] section
    # when the lyrics have none, and "clean resolved ending" in the caption.
    natural_ending: bool = True
    # Mastering (ffmpeg, after ComfyUI): clean ending = trim tail silence below -45 dB keeping 0.6 s of
    # decay, then a short fade; optional EBU R128 loudness normalisation.
    fade_out: bool = True
    fade_seconds: float = Field(1.5, ge=0.5, le=10.0)
    loudnorm: bool = False
    ui: dict[str, Any] = Field(default_factory=dict, description="UI patch state, stored for 'Reuse prompt & seed'.")
    batch: str = Field("", max_length=32, description="Set by the server: groups the variations of one Generate press.")
    variation: int = Field(0, ge=0, le=4, description="Set by the server: 1-based variation number inside the batch.")
    client_id: Optional[str] = None

    @field_validator("caption")
    @classmethod
    def caption_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("caption must not be empty")
        return v

    @field_validator("quality")
    @classmethod
    def quality_known(cls, v: str) -> str:
        return v.strip() or "V0"


PLAN_TEXT_RE = re.compile(r"^[\w #/+.\-]*$", re.UNICODE)


def plan_yaml(req: "GenerateRequest") -> str:
    """Build the YAML plan read by ACE Music Flash (keys used by ComfyUI: bpm, keyscale,
    timesignature, language, caption; duration is added by the node itself)."""
    lines = []
    if req.bpm:
        lines.append(f"bpm: {int(req.bpm)}")
    lines.append("caption: " + json.dumps(req.caption, ensure_ascii=False))
    for key in ("keyscale", "language", "timesignature"):
        value = (getattr(req, key) or "").strip()
        if value:
            if not PLAN_TEXT_RE.match(value):
                raise HTTPException(422, f"Invalid {key}: {value!r}")
            lines.append(f"{key}: {value}")
    return "\n".join(lines)


ENDING_HEADROOM_SECONDS = 15
OUTRO_TAG = "[Outro]"
ENDING_CAPTION = "clean resolved ending"
SECTION_TAG_RE = re.compile(r"\[([^\]\n]{1,40})\]")


def natural_ending(req: "GenerateRequest") -> tuple["GenerateRequest", dict[str, Any]]:
    """Give the music stage room to finish (vocal mode only).

    In ComfyUI's ACE Music Flash encoder the music language model may emit at most
    floor(duration x 25) audio codes, and the plan tells it to aim for that same duration, so
    a song whose arrangement runs a little long is cut mid-bar at the ceiling. Here duration
    gets +15 s (max 600), the lyrics get an empty [Outro] section if they don't end with
    one (an empty section is played, not sung) and the caption asks for a resolved ending.
    The user's own text and duration stay as typed in the saved settings."""
    info: dict[str, Any] = {"sent_duration": req.duration, "auto_outro": False}
    lyrics = req.lyrics.strip()
    if not req.natural_ending or req.instrumental or not lyrics:
        return req, info
    update: dict[str, Any] = {"duration": min(600.0, float(req.duration) + ENDING_HEADROOM_SECONDS)}
    caption = req.caption
    if ENDING_CAPTION not in caption.lower():
        caption = caption.rstrip(" ,.") + ", " + ENDING_CAPTION
    tags = SECTION_TAG_RE.findall(lyrics)
    ends_with_outro = bool(tags) and tags[-1].strip().lower().startswith(("outro", "end", "fade"))
    if not ends_with_outro and len(caption) + len(lyrics) + len(OUTRO_TAG) + 2 <= MAX_TEXT_CHARS:
        lyrics = f"{lyrics}\n\n{OUTRO_TAG}"
        info["auto_outro"] = True
    if len(caption) + len(lyrics) <= MAX_TEXT_CHARS:
        update["caption"] = caption
    update["lyrics"] = lyrics
    info["sent_duration"] = update["duration"]
    return req.model_copy(update=update), info


MP3_QUALITIES = {"V0", "128k", "320k"}
OPUS_QUALITIES = {"64k", "96k", "128k", "192k", "320k"}
MAX_TEXT_CHARS = 4096  # caption + lyrics limit of the model


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def load_workflow() -> dict[str, Any]:
    with open(WORKFLOW_PATH, "r", encoding="utf-8") as fh:
        return json.load(fh)


def find_node(workflow: dict[str, Any], key: str) -> str:
    title, fallback_id = NODE_TITLES[key]
    for node_id, node in workflow.items():
        if node.get("_meta", {}).get("title") == title:
            return node_id
    if fallback_id in workflow:
        return fallback_id
    raise KeyError(f"Workflow node '{key}' not found (title '{title}' / id {fallback_id})")


def slugify(text: str, limit: int = 40) -> str:
    text = re.sub(r"[^\w\s-]", "", text, flags=re.UNICODE).strip().lower()
    text = re.sub(r"[\s_-]+", "-", text)
    return text[:limit].strip("-") or "track"


def build_prompt(req: GenerateRequest, job_id: str) -> tuple[dict[str, Any], int]:
    wf = copy.deepcopy(load_workflow())
    seed = req.seed if req.seed >= 0 else random.randint(0, 2**53 - 1)
    lyrics = "" if req.instrumental else req.lyrics.strip()
    if len(req.caption) + len(lyrics) > MAX_TEXT_CHARS:
        raise HTTPException(422, f"Caption + lyrics must be at most {MAX_TEXT_CHARS} characters.")

    wf[find_node(wf, "checkpoint")]["inputs"]["ckpt_name"] = CHECKPOINT
    wf[find_node(wf, "caption")]["inputs"]["value"] = req.caption
    wf[find_node(wf, "lyrics")]["inputs"]["value"] = lyrics
    wf[find_node(wf, "duration")]["inputs"]["value"] = float(req.duration)
    wf[find_node(wf, "seed")]["inputs"]["seed"] = seed

    sampler = wf[find_node(wf, "sampler")]["inputs"]
    sampler["steps"] = req.steps
    sampler["cfg"] = req.cfg
    sampler["sampler_name"] = req.sampler_name
    sampler["scheduler"] = req.scheduler

    plan = plan_yaml(req) if req.lock_plan else ""
    abc_id = find_node(wf, "abc")
    enc = wf[find_node(wf, "encode")]["inputs"]
    enc["music_temperature"] = req.music_temperature
    enc["music_top_p"] = req.music_top_p
    enc["abc_temperature"] = req.abc_temperature
    if req.score_mode == "abc":
        abc = wf[abc_id]["inputs"]
        abc["abc_temperature"] = req.abc_temperature
        for k in [k for k in abc if k.startswith("plan_mode.")]:
            abc.pop(k)
        if plan:
            abc["plan_mode"] = "use supplied plan"
            abc["plan_mode.plan"] = plan
        else:
            abc["plan_mode"] = "generate"
        enc["use_abc"] = False
        enc["plan_mode"] = "use supplied plan"
        enc["plan_mode.plan"] = [abc_id, 1]
        enc["abc"] = [abc_id, 0]
    else:
        # Remove the separate score node; the encoder plans by itself.
        wf.pop(abc_id, None)
        enc["use_abc"] = req.score_mode == "auto"
        enc["abc"] = ""
        if plan:
            enc["plan_mode"] = "use supplied plan"
            enc["plan_mode.plan"] = plan
        else:
            enc["plan_mode"] = "generate"
            enc.pop("plan_mode.plan", None)

    save = wf[find_node(wf, "save")]["inputs"]
    save["filename_prefix"] = f"audio/rmb_{job_id}"
    # SaveAudioAdvanced has no WAV option: render FLAC (lossless) and convert after download.
    save["format"] = "flac" if req.format == "wav" else req.format
    save.pop("format.quality", None)
    if req.format == "mp3":
        save["format.quality"] = req.quality if req.quality in MP3_QUALITIES else "V0"
    elif req.format == "opus":
        save["format.quality"] = req.quality if req.quality in OPUS_QUALITIES else "128k"
    return wf, seed


def extract_files(history_entry: dict[str, Any]) -> list[dict[str, str]]:
    files: list[dict[str, str]] = []
    for node_out in (history_entry.get("outputs") or {}).values():
        for value in node_out.values():
            if not isinstance(value, list):
                continue
            for item in value:
                if isinstance(item, dict) and "filename" in item:
                    if Path(item["filename"]).suffix.lower() in AUDIO_EXTS:
                        files.append({"filename": item["filename"],
                                      "subfolder": item.get("subfolder", ""),
                                      "type": item.get("type", "output")})
    return files


def probe_duration(path: Path) -> Optional[float]:
    """Audio length in seconds via ffprobe (present on Colab); None if unavailable."""
    if not shutil.which("ffprobe"):
        return None
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                              "-of", "default=nw=1:nk=1", str(path)],
                             capture_output=True, text=True, timeout=30)
        return round(float(out.stdout.strip()), 2)
    except (ValueError, OSError, subprocess.SubprocessError):
        return None


def codec_args(ext: str, quality: str) -> list[str]:
    """ffmpeg encoder arguments that match the format chosen in the UI."""
    if ext == ".mp3":
        return ["-c:a", "libmp3lame", "-q:a", "0"] if quality.upper() == "V0" else ["-c:a", "libmp3lame", "-b:a", quality or "320k"]
    if ext == ".opus":
        return ["-c:a", "libopus", "-b:a", quality if quality.endswith("k") else "128k"]
    if ext == ".wav":
        return ["-c:a", "pcm_s24le"]
    return ["-c:a", "flac"]


def master_audio(src: Path, dst: Path, settings: dict[str, Any], title: str) -> tuple[bool, str]:
    """One ffmpeg pass on disk (nothing is held in Python memory): optional loudness
    normalisation, a smooth fade-out at the real end of the song, and the final codec.
    Returns (ok, description)."""
    if not shutil.which("ffmpeg"):
        return False, "ffmpeg missing"
    filters, notes = [], []
    if settings.get("loudnorm"):
        filters.append("loudnorm=I=-14:TP=-1.0:LRA=11")
        notes.append("loudnorm −14 LUFS")
    if settings.get("loudnorm"):
        filters.append("aresample=48000")   # loudnorm works at 192 kHz internally
    if settings.get("fade_out", True):
        # Clean ending, done on the reversed signal so no second probe is needed: drop the
        # silent tail (below -45 dB) but keep 0.6 s of natural decay, then fade the last 1.5 s.
        fade = float(settings.get("fade_seconds") or 1.5)
        filters += ["areverse",
                    "silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB:start_silence=0.6",
                    f"afade=t=in:d={fade:.2f}:curve=qsin", "areverse"]
        notes.append(f"tail trim + {fade:g}s fade")
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", str(src), "-map_metadata", "-1", "-metadata", f"title={title[:120]}"]
    if filters:
        cmd += ["-af", ",".join(filters)]
    cmd += ["-ar", "48000"] + codec_args(dst.suffix.lower(), str(settings.get("quality") or "")) + [str(dst)]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=900)
    ok = r.returncode == 0 and dst.exists() and dst.stat().st_size > 44
    if not ok:
        log.warning("ffmpeg mastering failed: %s", (r.stderr or "").strip()[-400:])
    return ok, ", ".join(notes) or "re-encoded"


def compute_peaks(path: Path, n: int = 600) -> Optional[list[float]]:
    """Waveform overview for the seek bar, computed by streaming ffmpeg output
    (mono, 4 kHz, 16-bit) so the browser never has to download and decode the whole file."""
    if not shutil.which("ffmpeg"):
        return None
    dur = probe_duration(path) or 0
    if dur <= 0:
        return None
    rate = 4000
    per = max(1, int(dur * rate / n))
    peaks = [0.0] * n
    proc = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(rate), "-f", "s16le", "-"],
                            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    idx, pos = 0, 0
    try:
        assert proc.stdout is not None
        while True:
            chunk = proc.stdout.read(1 << 16)
            if not chunk:
                break
            if len(chunk) % 2:
                chunk = chunk[:-1]
            samples = array.array("h")
            samples.frombytes(chunk)
            for i in range(0, len(samples), per):
                block = samples[i:i + per]
                b = (pos + i) // per
                if b >= n:
                    break
                v = max(max(block), -min(block)) / 32768.0
                if v > peaks[b]:
                    peaks[b] = v
            pos += len(samples)
            idx += 1
    finally:
        proc.stdout.close() if proc.stdout else None
        proc.wait(timeout=30)
    top = max(peaks) or 1.0
    return [round(p / top, 3) for p in peaks]


def safe_track_path(name: str) -> Path:
    if "/" in name or "\\" in name or name.startswith("."):
        raise HTTPException(400, "Invalid track name")
    path = (OUTPUT_DIR / name).resolve()
    if path.parent != OUTPUT_DIR.resolve():
        raise HTTPException(400, "Invalid track name")
    return path


def _read_sidecar(meta_path: Path) -> dict[str, Any]:
    try:
        return json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    except (OSError, json.JSONDecodeError):
        return {}


def read_track(audio_path: Path) -> dict[str, Any]:
    meta_path = audio_path.with_suffix(".json")
    meta: dict[str, Any] = {}
    if meta_path.exists():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            meta = {}
    if "duration_sec" not in meta:
        dur = probe_duration(audio_path)
        if dur is not None:
            meta["duration_sec"] = dur
            try:  # cache it in the sidecar so the next listing is instant
                meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
            except OSError:
                pass
    stat = audio_path.stat()
    cover_path = audio_path.with_suffix(".cover.png")
    cover_url = f"/api/library/{audio_path.name}/cover?v={int(cover_path.stat().st_mtime)}" if cover_path.exists() else None
    return {
        "name": audio_path.name,
        "title": meta.get("title") or audio_path.stem,
        "url": f"/api/library/{audio_path.name}/audio",
        "cover_url": cover_url,
        "size": stat.st_size,
        "created": meta.get("created") or datetime.fromtimestamp(stat.st_mtime).isoformat(timespec="seconds"),
        "mtime": stat.st_mtime,
        "duration_sec": meta.get("duration_sec"),
        "settings": meta.get("settings", {}),
        "has_peaks": bool(meta.get("peaks")),
        "autoflow": meta.get("autoflow"),
    }


# --------------------------------------------------------------------------- #
# Job tracking
# --------------------------------------------------------------------------- #
class JobStore:
    def __init__(self) -> None:
        self.jobs: dict[str, dict[str, Any]] = {}

    def add(self, job: dict[str, Any]) -> None:
        self.jobs[job["prompt_id"]] = job
        # keep memory bounded
        if len(self.jobs) > 200:
            for pid in sorted(self.jobs, key=lambda p: self.jobs[p]["queued_at"])[:50]:
                self.jobs.pop(pid, None)

    def get(self, prompt_id: str) -> Optional[dict[str, Any]]:
        return self.jobs.get(prompt_id)

    def list(self) -> list[dict[str, Any]]:
        return sorted(self.jobs.values(), key=lambda j: j["queued_at"], reverse=True)


jobs = JobStore()
http: Optional[aiohttp.ClientSession] = None


async def comfy_get(path: str, **kwargs: Any) -> Any:
    assert http is not None
    async with http.get(f"{COMFY_URL}{path}", **kwargs) as resp:
        if resp.status >= 400:
            raise HTTPException(resp.status, await resp.text())
        return await resp.json(content_type=None)


async def save_to_library(job: dict[str, Any], files: list[dict[str, str]]) -> list[str]:
    assert http is not None
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    saved: list[str] = []
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    base = f"{stamp}_{slugify(job['title'] or job['settings']['caption'])}_{job['seed']}"
    for idx, f in enumerate(files):
        ext = Path(f["filename"]).suffix.lower()
        name = f"{base}{'' if idx == 0 else f'_{idx + 1}'}{ext}"
        target = OUTPUT_DIR / name
        tmp = target.with_suffix(ext + ".part")
        async with http.get(f"{COMFY_URL}/view", params=f) as resp:
            if resp.status >= 400:
                raise RuntimeError(f"ComfyUI /view failed ({resp.status}) for {f['filename']}")
            with open(tmp, "wb") as out:
                async for chunk in resp.content.iter_chunked(1 << 20):
                    out.write(chunk)
        os.replace(tmp, target)
        log.info("downloaded %s → %s", f["filename"], target)
        settings = job["settings"]
        want_wav = settings.get("format") == "wav" and ext == ".flac"
        if want_wav or settings.get("fade_out", True) or settings.get("loudnorm"):
            job["stage"] = "mastering"
            final = target.with_suffix(".wav") if want_wav else target
            work = final.with_name(final.stem + ".master" + final.suffix)
            ok, what = await asyncio.to_thread(master_audio, target, work, settings,
                                               job["title"] or settings["caption"][:60])
            if ok:
                target.unlink()
                os.replace(work, final)
                target, name = final, final.name
                log.info("mastered %s (%s%s)", name, what, ", FLAC → 24-bit WAV" if want_wav else "")
            else:
                work.unlink(missing_ok=True)
                log.warning("mastering skipped for %s: keeping the file as rendered", name)
        job["stage"] = "saving"
        meta = {
            "title": job["title"] or job["settings"]["caption"][:60],
            "created": datetime.now().isoformat(timespec="seconds"),
            "prompt_id": job["prompt_id"],
            "comfy_file": f,
            "duration_sec": await asyncio.to_thread(probe_duration, target),
            "settings": {**job["settings"], "seed": job["seed"]},
        }
        try:
            meta["peaks"] = await asyncio.to_thread(compute_peaks, target)
        except Exception as exc:  # never fail a render because of the overview
            log.warning("waveform overview failed for %s: %s", name, exc)
        target.with_suffix(".json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        saved.append(name)
    gc.collect()
    return saved


async def watch_job(prompt_id: str) -> None:
    """Poll ComfyUI history until the prompt finishes, then archive the result."""
    job = jobs.get(prompt_id)
    if job is None:
        return
    deadline = time.time() + JOB_TIMEOUT_SECONDS
    while time.time() < deadline:
        await asyncio.sleep(POLL_SECONDS)
        try:
            hist = await comfy_get(f"/history/{prompt_id}")
        except Exception as exc:  # ComfyUI restarting, network blip ...
            log.warning("history poll failed for %s: %s", prompt_id, exc)
            continue
        entry = hist.get(prompt_id) if isinstance(hist, dict) else None
        if not entry:
            if job["status"] == "cancelled":
                return
            try:
                q = await comfy_get("/queue")
                if any(item[1] == prompt_id for item in q.get("queue_running", [])):
                    if job["status"] != "running":
                        job["started_at"] = time.time()
                        log.info("job %s started rendering (%s)", prompt_id[:8], job["title"] or job["settings"]["caption"][:40])
                    job["status"] = "running"
                elif job["status"] == "running" and not any(
                        item[1] == prompt_id for item in q.get("queue_pending", [])):
                    pass  # just finished; history will appear on the next poll
            except Exception:
                pass
            continue
        status = entry.get("status") or {}
        if status.get("status_str") == "error":
            msgs = [m for m in status.get("messages", []) if m and m[0] == "execution_error"]
            detail = msgs[-1][1].get("exception_message", "error") if msgs else "ComfyUI execution error"
            if re.search(r"out of memory|OutOfMemory|CUBLAS_STATUS_ALLOC_FAILED|Allocation on device", detail, re.I):
                # Free VRAM before the next job instead of letting every following render fail the same way
                detail += (" · The studio asked ComfyUI to unload the model and clear its cache. Retry, or use a "
                           "shorter duration / one variation at a time.")
                asyncio.create_task(comfy_free(unload_models=True))
                job["oom"] = True
            job.update(status="error", error=detail, finished_at=time.time())
            tb = msgs[-1][1].get("traceback") if msgs else None
            log.error("job %s failed on node %s (%s): %s%s", prompt_id, msgs[-1][1].get("node_id") if msgs else "?",
                      msgs[-1][1].get("node_type") if msgs else "?", detail,
                      ("\n" + "".join(tb)) if isinstance(tb, list) else "")
            return
        if not status.get("completed", False) and status.get("status_str") != "success":
            continue
        files = extract_files(entry)
        if not files:
            job.update(status="error", error="ComfyUI finished but produced no audio file.", finished_at=time.time())
            return
        try:
            job["status"] = "saving"
            job.setdefault("started_at", job["queued_at"])
            job["rendered_at"] = time.time()
            job["tracks"] = await save_to_library(job, files)
            job.update(status="done", finished_at=time.time())
            log.info("job %s saved: %s (%.0fs)", prompt_id, job["tracks"], job["finished_at"] - job["started_at"])
        except Exception as exc:
            job.update(status="error", error=f"Saving to library failed: {exc}", finished_at=time.time())
            log.exception("saving %s failed", prompt_id)
        return
    job.update(status="error", error="Timed out waiting for ComfyUI.", finished_at=time.time())


async def comfy_free(unload_models: bool) -> bool:
    """Ask ComfyUI to drop cached node outputs (and optionally unload the model) at its next idle
    moment, then collect garbage in this process too. ComfyUI's /free only sets a flag that its
    prompt worker handles between jobs, so it never interrupts a render."""
    assert http is not None
    try:
        async with http.post(f"{COMFY_URL}/free", json={"unload_models": unload_models, "free_memory": True}) as resp:
            ok = resp.status < 400
    except aiohttp.ClientError:
        ok = False
    gc.collect()
    log.info("asked ComfyUI to free memory (%s)%s", "unload model + cache" if unload_models else "cache",
             "" if ok else " — ComfyUI did not accept it")
    return ok


def queue_busy() -> bool:
    return any(j["status"] in ("queued", "running", "saving") for j in jobs.jobs.values())


async def idle_free_loop() -> None:
    """When nothing has rendered for IDLE_FREE_SECONDS, free GPU / system RAM once.
    Within a batch of variations the model stays loaded on purpose: reloading the 6.9 GB
    checkpoint for every variation is what causes RAM spikes on a 12.7 GB Colab VM."""
    if IDLE_FREE_SECONDS <= 0:
        return
    freed_for: Optional[float] = None
    while True:
        await asyncio.sleep(30)
        try:
            if queue_busy():
                freed_for = None
                continue
            last = max((j.get("finished_at") or 0 for j in jobs.jobs.values()), default=0)
            if last and freed_for != last and time.time() - last > IDLE_FREE_SECONDS:
                await comfy_free(unload_models=True)
                freed_for = last
        except Exception as exc:
            log.warning("idle free failed: %s", exc)


# --------------------------------------------------------------------------- #
# Shared CU ledger, I/O throughput and Drive health (top HUD + Dashboard)
# --------------------------------------------------------------------------- #
cu = CULedger(CU_PROJECT, path=CU_LEDGER_PATH)
_cu_read_at = 0.0


def _disk_rw() -> tuple[int, int]:
    rd = wr = 0
    try:
        whole = set(os.listdir("/sys/block"))
        with open("/proc/diskstats", encoding="utf-8") as fh:
            for line in fh:
                f = line.split()
                if len(f) >= 10 and f[2] in whole and not f[2].startswith(("loop", "ram", "zram")):
                    rd += int(f[5]) * 512
                    wr += int(f[9]) * 512
    except (OSError, ValueError):
        pass
    return rd, wr


def _net_rx_tx() -> tuple[int, int]:
    rx = tx = 0
    try:
        with open("/proc/net/dev", encoding="utf-8") as fh:
            for line in fh.readlines()[2:]:
                name, data = line.split(":", 1)
                if name.strip() == "lo":
                    continue
                f = data.split()
                rx += int(f[0])
                tx += int(f[8])
    except (OSError, ValueError, IndexError):
        pass
    return rx, tx


io_rates: dict[str, Any] = {"read_bps": 0.0, "write_bps": 0.0, "net_rx_bps": 0.0, "net_tx_bps": 0.0, "at": None}
drive_state: dict[str, Any] = {"mounted": False, "ok": False, "latency_ms": None, "at": None}
gpu_state: dict[str, Any] = {"available": None, "name": None, "util": None, "mem_used": None, "mem_total": None, "temp_c": None, "at": None}
# 5 s samples for the Dashboard sparklines: [t, gpu_util %, vram %, ram %, disk %] — 144 points = 12 minutes
telemetry_history: deque[list[Any]] = deque(maxlen=144)
mem_guard: dict[str, Any] = {"last_free": 0.0, "pressure": False}
MEM_PRESSURE_RAM = 0.90          # host RAM fraction that counts as "nearly full"
MEM_GUARD_COOLDOWN = 300         # seconds between automatic cache frees


async def _sample_gpu() -> None:
    """nvidia-smi utilisation / memory / temperature (one short subprocess, ~20 ms)."""
    if gpu_state["available"] is False:
        return
    try:
        proc = await asyncio.create_subprocess_exec(
            "nvidia-smi", "--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu",
            "--format=csv,noheader,nounits", stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
        out, _ = await asyncio.wait_for(proc.communicate(), 5)
        name, util, used, total, temp = [x.strip() for x in out.decode().splitlines()[0].split(",")]
        gpu_state.update(available=True, name=name, util=float(util), mem_used=float(used) * 2**20,
                         mem_total=float(total) * 2**20, temp_c=float(temp) if temp.replace(".", "").isdigit() else None,
                         at=time.time())
    except FileNotFoundError:
        gpu_state.update(available=False, at=time.time())        # no driver: stop asking
    except Exception:
        gpu_state.update(at=time.time())


def _ram_frac() -> Optional[float]:
    r = host_ram()
    return (r["total"] - r["free"]) / r["total"] if r and r["total"] else None


async def _memory_guard(ram: Optional[float]) -> None:
    """Between jobs only: if host RAM is nearly full, ask ComfyUI to drop its node cache (the model stays
    loaded). ComfyUI handles /free between prompts, so this never interrupts a render."""
    mem_guard["pressure"] = bool(ram and ram >= MEM_PRESSURE_RAM)
    if not mem_guard["pressure"] or queue_busy() or time.time() - mem_guard["last_free"] < MEM_GUARD_COOLDOWN:
        return
    mem_guard["last_free"] = time.time()
    log.warning("host RAM at %.0f%% while idle: freeing ComfyUI's cache", ram * 100)
    await comfy_free(unload_models=False)
comfy_state: dict[str, Any] = {"online": False, "at": None}


def _probe_drive() -> dict[str, Any]:
    """Mounted, answering and writable? Timed with a stat + listdir of the ComfyUI folder."""
    mounted = (DRIVE_MOUNT / "MyDrive").is_dir() or DRIVE_ROOT.is_dir()
    if not mounted:
        return {"mounted": False, "ok": False, "latency_ms": None, "at": time.time()}
    t0 = time.perf_counter()
    try:
        os.stat(DRIVE_ROOT)
        os.listdir(DRIVE_ROOT)
        ok = os.access(DRIVE_ROOT, os.W_OK)
    except OSError:
        ok = False
    ms = round((time.perf_counter() - t0) * 1000, 1)
    info = disk_info(DRIVE_MOUNT if DRIVE_MOUNT.exists() else DRIVE_ROOT) or {}
    return {"mounted": True, "ok": ok and ms < 3000, "latency_ms": ms, "at": time.time(),
            "free": info.get("free"), "total": info.get("total"), "path": str(DRIVE_ROOT)}


async def telemetry_loop() -> None:
    """1 s samples of disk + network throughput (from /proc, no extra packages); Drive probe every 10 s."""
    prev = (time.time(), *_disk_rw(), *_net_rx_tx())
    n = 0
    while True:
        await asyncio.sleep(1.0)
        now, rd, wr = time.time(), *_disk_rw()
        rx, tx = _net_rx_tx()
        dt = max(1e-3, now - prev[0])
        io_rates.update(read_bps=max(0.0, (rd - prev[1]) / dt), write_bps=max(0.0, (wr - prev[2]) / dt),
                        net_rx_bps=max(0.0, (rx - prev[3]) / dt), net_tx_bps=max(0.0, (tx - prev[4]) / dt), at=now)
        prev = (now, rd, wr, rx, tx)
        if n % 3 == 0:
            await _sample_gpu()
        if n % 5 == 0:
            ram = _ram_frac()
            disk = disk_info(Path("/content")) or disk_info(Path("/"))
            vram = gpu_state["mem_used"] / gpu_state["mem_total"] if gpu_state.get("mem_total") else None
            telemetry_history.append([round(now, 1), gpu_state.get("util"), round(vram * 100, 1) if vram is not None else None,
                                      round(ram * 100, 1) if ram is not None else None,
                                      round(disk["used"] / disk["total"] * 100, 1) if disk else None])
            await _memory_guard(ram)
        if n % 10 == 0:
            try:
                drive_state.update(await asyncio.wait_for(asyncio.to_thread(_probe_drive), 8))
            except asyncio.TimeoutError:
                drive_state.update(ok=False, latency_ms=8000, at=time.time())
        n += 1


async def cu_summary(force: bool = False) -> dict[str, Any]:
    """Ledger summary; the shared file is re-read at most every 10 s (the other project may have written it)."""
    global _cu_read_at
    if not CU_ENABLED:
        return {"enabled": False}
    if force or time.time() - _cu_read_at > 10:
        await asyncio.to_thread(cu.refresh)
        _cu_read_at = time.time()
    return {"enabled": True, **cu.summary()}


# --------------------------------------------------------------------------- #
# App
# --------------------------------------------------------------------------- #
@asynccontextmanager
async def lifespan(_: FastAPI):
    global http
    http = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=None, sock_connect=10, sock_read=120))
    try:
        OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        log.warning("cannot create output dir %s: %s", OUTPUT_DIR, exc)
    hub.loop = asyncio.get_running_loop()
    log.info("ComfyUI: %s | library: %s | video bridge: %s", COMFY_URL, OUTPUT_DIR, music_handoff.handoff_dir(VIDEO_DIR))
    if not NOTEBOOK_OK:
        log.warning("Colab notebook copy is older than this code (notebook %s, needs %s): open ace_music_studio.ipynb "
                    "again from GitHub (File → Open notebook → GitHub), then run cells 1 → 6. The old cell 6 lacks the "
                    "tunnel DNS check and its Colab proxy link answers 404.", NOTEBOOK_REV or "none", NOTEBOOK_REV_MIN)
    pump = asyncio.create_task(comfy_log_pump())
    idler = asyncio.create_task(idle_free_loop())
    tele = asyncio.create_task(telemetry_loop())
    if CU_ENABLED:
        cu.start()                       # deducts every 60 s in a background thread (atomic write + lock file)
        log.info("CU ledger: %s (project %r)", cu.path, CU_PROJECT)
    yield
    cu.stop()
    pump.cancel()
    idler.cancel()
    tele.cancel()
    await http.close()


app = FastAPI(title="ACE Music Flash Studio", version="1.0.0", lifespan=lifespan)
STARTED_AT = time.time()
# Cell 6 of ace_music_studio.ipynb passes RMB_NOTEBOOK_REV. A Colab copy of the notebook older than this
# (no value, or an older date) still runs the old cell 6 even after cell 3 pulled new code: old tunnel checks,
# and a Colab proxy link that answers "404 page not found" in a new tab. The studio says so in its live log.
NOTEBOOK_REV_MIN = "2026-12-19"
NOTEBOOK_REV = os.environ.get("RMB_NOTEBOOK_REV", "").strip()
NOTEBOOK_OK = NOTEBOOK_REV >= NOTEBOOK_REV_MIN


@app.middleware("http")
async def no_stale_ui(request, call_next):
    """The UI files must never be served from a stale cache. Cloudflare's edge caches .js / .css by
    extension and browsers keep them too, so after a git pull the old app.js could keep talking to
    the new server. "no-cache" = keep a copy but revalidate (ETag) on every load."""
    response = await call_next(request)
    path = request.url.path
    if not path.startswith("/api/") and path != "/ws" and "cache-control" not in response.headers:
        response.headers["Cache-Control"] = "no-cache"
    return response


@app.api_route("/api/ping", methods=["GET", "HEAD"])
@app.api_route("/healthz", methods=["GET", "HEAD"])
async def ping() -> dict[str, Any]:
    """Instant liveness check (no ComfyUI, no Drive): used by the Colab cell to test the public link."""
    return {"ok": True, "app": "rmb-ace-music-flash", "uptime": round(time.time() - STARTED_AT, 1),
            "notebook_rev": NOTEBOOK_REV or None, "notebook_ok": NOTEBOOK_OK}


@app.get("/api/health")
async def health() -> dict[str, Any]:
    info: dict[str, Any] = {"comfy_url": COMFY_URL, "output_dir": str(OUTPUT_DIR),
                            "checkpoint": CHECKPOINT, "comfy": False, "checkpoint_found": None,
                            "video_dir": str(VIDEO_DIR), "drive_root": str(DRIVE_ROOT),
                            "music_handoff_dir": str(music_handoff.handoff_dir(VIDEO_DIR)),
                            "notebook_rev": NOTEBOOK_REV or None, "notebook_ok": NOTEBOOK_OK,
                            "notebook_rev_min": NOTEBOOK_REV_MIN}
    try:
        stats = await comfy_get("/system_stats", timeout=STATUS_TIMEOUT)
        info["comfy"] = True
        info["system"] = stats.get("system", {})
        info["devices"] = stats.get("devices", [])
    except Exception as exc:
        info["error"] = str(exc)
        return info
    try:
        obj = await comfy_get("/object_info/CheckpointLoaderSimple", timeout=aiohttp.ClientTimeout(total=15))
        names = _combo_options(obj["CheckpointLoaderSimple"]["input"]["required"]["ckpt_name"])
        info["checkpoint_found"] = CHECKPOINT in names
    except Exception as exc:
        info["checkpoint_error"] = str(exc)
    try:
        obj = await comfy_get("/object_info/TextEncodeAceMusicFlash", timeout=aiohttp.ClientTimeout(total=15))
        info["ace_nodes"] = "TextEncodeAceMusicFlash" in obj
    except Exception:
        info["ace_nodes"] = False
    return info


@app.post("/api/generate")
async def generate(req: GenerateRequest) -> dict[str, Any]:
    """Queue one render per variation. Variation i uses seed + i, so each one is a different song."""
    base_seed = req.seed if req.seed >= 0 else random.randint(0, 2**53 - 1)
    created = []
    batch = uuid.uuid4().hex[:10]
    for i in range(req.variations):
        one = req.model_copy(update={"seed": base_seed + i, "variations": 1, "batch": batch, "variation": i + 1})
        if req.variations > 1:
            suffix = f" (v{i + 1})"
            base = req.title.strip() or req.caption.split(",")[0].strip()[:40]
            one = one.model_copy(update={"title": base + suffix})
        created.append(await queue_one(one))
    return {"jobs": created, "seed": base_seed, "batch": batch}


async def queue_one(req: GenerateRequest) -> dict[str, Any]:
    assert http is not None
    job_id = uuid.uuid4().hex[:8]
    sent, ending = natural_ending(req)
    prompt, seed = build_prompt(sent, job_id)
    client_id = req.client_id or f"rmb-{job_id}"
    try:
        async with http.post(f"{COMFY_URL}/prompt", json={"prompt": prompt, "client_id": client_id}) as resp:
            body = await resp.json(content_type=None)
            if resp.status >= 400:
                raise HTTPException(resp.status, body)
    except aiohttp.ClientError as exc:
        raise HTTPException(503, f"ComfyUI is not reachable: {exc}") from exc

    prompt_id = body["prompt_id"]
    settings = req.model_dump(exclude={"client_id", "variations"})
    settings["lyrics"] = "" if req.instrumental else req.lyrics.strip()
    settings.update(ending)
    job = {
        "prompt_id": prompt_id, "job_id": job_id, "client_id": client_id, "status": "queued",
        "title": req.title.strip(), "seed": seed, "settings": settings,
        "queued_at": time.time(), "tracks": [], "error": None,
        "number": body.get("number"),
    }
    jobs.add(job)
    log.info("queued %s · seed %s · %ss max%s · %s · %s", prompt_id[:8], seed, req.duration,
             f" (+{ending['sent_duration'] - req.duration:g}s ending headroom{', auto [Outro]' if ending['auto_outro'] else ''})"
             if ending["sent_duration"] != req.duration else "", req.format,
             "instrumental" if req.instrumental else "vocal")
    asyncio.create_task(watch_job(prompt_id))
    return job


def disk_info(path: Path) -> Optional[dict[str, Any]]:
    try:
        if not path.exists():
            return None
        u = shutil.disk_usage(path)
        return {"path": str(path), "total": u.total, "used": u.used, "free": u.free}
    except OSError:
        return None


def host_ram() -> Optional[dict[str, int]]:
    try:
        info = {}
        with open("/proc/meminfo", encoding="utf-8") as fh:
            for line in fh:
                k, v = line.split(":", 1)
                info[k] = int(v.strip().split()[0]) * 1024
        return {"total": info["MemTotal"], "free": info.get("MemAvailable", info.get("MemFree", 0))}
    except (OSError, KeyError, ValueError):
        return None


@app.get("/api/stats")
async def stats() -> dict[str, Any]:
    """GPU / RAM / Drive telemetry for the deck LEDs and the system monitor."""
    out: dict[str, Any] = {"comfy": False}
    try:
        s = await comfy_get("/system_stats", timeout=STATUS_TIMEOUT)
        out.update(comfy=True, devices=s.get("devices", []), system=s.get("system", {}))
    except Exception as exc:
        out["error"] = str(exc)
    comfy_state.update(online=out["comfy"], at=time.time())
    out["io"] = io_rates
    out["drive_health"] = drive_state
    out["gpu"] = gpu_state
    out["history"] = list(telemetry_history)
    sysinfo = out.get("system") or {}
    ram = {"total": sysinfo["ram_total"], "free": sysinfo.get("ram_free", 0)} if sysinfo.get("ram_total") else host_ram()
    out["ram"] = ram

    def disks() -> tuple[Optional[dict[str, Any]], Optional[dict[str, Any]]]:
        # statvfs on the Drive FUSE mount can stall for seconds: keep it off the event loop
        drive = disk_info(DRIVE_MOUNT) if DRIVE_MOUNT.exists() else disk_info(OUTPUT_DIR if OUTPUT_DIR.exists() else Path("/"))
        return drive, disk_info(Path("/content")) or disk_info(Path("/"))
    try:
        out["drive"], out["disk"] = await asyncio.wait_for(asyncio.to_thread(disks), 5)
    except asyncio.TimeoutError:
        out["drive"], out["disk"] = None, None
    try:
        out["load"] = os.getloadavg()
    except OSError:
        out["load"] = None
    out["queue"] = {"running": sum(1 for j in jobs.jobs.values() if j["status"] in ("running", "saving")),
                    "pending": sum(1 for j in jobs.jobs.values() if j["status"] == "queued")}
    return out


@app.get("/api/hud")
async def hud() -> dict[str, Any]:
    """Small, cheap payload for the always-on top HUD (polled every ~2 s)."""
    if not comfy_state["at"] or time.time() - comfy_state["at"] > 10:
        try:
            await asyncio.wait_for(comfy_get("/system_stats"), 3)
            comfy_state.update(online=True, at=time.time())
        except Exception:
            comfy_state.update(online=False, at=time.time())
    cu_info: dict[str, Any] = {"enabled": False}
    if CU_ENABLED:
        s = cu.summary()                 # cached data; the ledger thread and /api/cu refresh it
        cu_info = {"enabled": True, "balance": s["balance"], "rate": s["rate"], "gpu_key": s["gpu_key"],
                   "session_cu": s["session"]["cu"], "error": s["error"]}
    running = next((j for j in jobs.jobs.values() if j["status"] in ("running", "saving")), None)
    return {"t": time.time(), "io": io_rates, "drive": drive_state, "comfy": comfy_state,
            "gpu": {"name": cu.gpu_name or gpu_state.get("name"), "key": cu_info.get("gpu_key"), "util": gpu_state.get("util"),
                    "mem_used": gpu_state.get("mem_used"), "mem_total": gpu_state.get("mem_total"), "temp_c": gpu_state.get("temp_c")},
            "pressure": {"ram": mem_guard["pressure"], "last_free": mem_guard["last_free"] or None},
            "job": {"status": running["status"], "title": running.get("title"),
                    "started_at": running.get("started_at") or running.get("queued_at")} if running else None,
            "cu": cu_info}


@app.get("/api/cu")
async def cu_get() -> dict[str, Any]:
    """Shared Colab CU ledger: balance, rate, session, runway, per-project totals and 7 daily totals."""
    return await cu_summary()


class CuRequest(BaseModel):
    action: Literal["set", "add"]
    balance: Optional[float] = None
    amount: Optional[float] = None


@app.post("/api/cu")
async def cu_update(req: CuRequest) -> dict[str, Any]:
    """{"action": "set", "balance": 387.08} matches Colab → Resources; {"action": "add", "amount": 200} for a new billing cycle."""
    if not CU_ENABLED:
        raise HTTPException(409, "CU tracking is off (RMB_CU=0)")
    try:
        if req.action == "set":
            if req.balance is None:
                raise ValueError("balance is required")
            res = await asyncio.to_thread(cu.set_balance, req.balance)
        else:
            if req.amount is None:
                raise ValueError("amount is required")
            res = await asyncio.to_thread(cu.add, req.amount)
    except ValueError as exc:
        raise HTTPException(400, str(exc) or "invalid number") from exc
    except (OSError, TimeoutError) as exc:
        raise HTTPException(503, f"cannot write the CU ledger: {exc}") from exc
    log.info("CU ledger %s → %.2f CU", "set" if req.action == "set" else f"{req.amount:+g}", res["balance_saved"])
    return {"enabled": True, **res}


@app.get("/api/logs/stream")
async def logs_stream(backlog: int = Query(300, ge=0, le=1500)) -> StreamingResponse:
    """Server-Sent Events: studio + ComfyUI log lines, newest first after a backlog."""
    q: asyncio.Queue = asyncio.Queue(maxsize=2000)
    hub.subscribers.add(q)
    history = list(hub.buffer)[-backlog:] if backlog else []

    async def gen():
        try:
            yield "retry: 3000\n\n"
            for item in history:
                yield f"data: {json.dumps(item, ensure_ascii=False)}\n\n"
            while True:
                try:
                    item = await asyncio.wait_for(q.get(), timeout=15)
                    yield f"data: {json.dumps(item, ensure_ascii=False)}\n\n"
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            hub.subscribers.discard(q)

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/api/logs")
async def logs_snapshot(limit: int = Query(500, ge=1, le=1500)) -> list[dict[str, Any]]:
    return list(hub.buffer)[-limit:]


def _combo_options(spec: Any) -> list[str]:
    if isinstance(spec, list) and spec:
        if isinstance(spec[0], list):
            return spec[0]
        if len(spec) > 1 and isinstance(spec[1], dict):
            return list(spec[1].get("options", []))
    return []


@app.get("/api/options")
async def options() -> dict[str, Any]:
    """Real KSampler sampler / scheduler names from the running ComfyUI."""
    out: dict[str, Any] = {"samplers": ["ab3"], "schedulers": ["simple"], "checkpoint": CHECKPOINT}
    try:
        obj = await comfy_get("/object_info/KSampler")
        req = obj["KSampler"]["input"]["required"]
        out["samplers"] = _combo_options(req["sampler_name"]) or out["samplers"]
        out["schedulers"] = _combo_options(req["scheduler"]) or out["schedulers"]
    except Exception as exc:
        out["error"] = str(exc)
    return out


@app.get("/api/jobs")
async def list_jobs() -> list[dict[str, Any]]:
    now = time.time()
    out = []
    for j in jobs.list():
        j = dict(j)
        if j.get("started_at"):
            j["elapsed"] = round((j.get("finished_at") or now) - j["started_at"], 1)
        out.append(j)
    return out


@app.post("/api/free")
async def free_memory(payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    """Free ComfyUI's cache (and unload the model unless {"unload": false}) once the queue is idle."""
    unload = bool((payload or {}).get("unload", True))
    ok = await comfy_free(unload_models=unload)
    return {"ok": ok, "queued_while_busy": queue_busy()}


@app.get("/api/jobs/{prompt_id}")
async def get_job(prompt_id: str) -> dict[str, Any]:
    job = jobs.get(prompt_id)
    if job is None:
        raise HTTPException(404, "Unknown job")
    return job


@app.get("/api/queue")
async def queue() -> Any:
    return await comfy_get("/queue")


@app.post("/api/interrupt")
async def interrupt() -> dict[str, bool]:
    assert http is not None
    async with http.post(f"{COMFY_URL}/interrupt", json={}) as resp:
        return {"ok": resp.status < 400}


@app.delete("/api/jobs/{prompt_id}")
async def cancel_job(prompt_id: str) -> dict[str, Any]:
    """Remove a pending job from the queue, or interrupt it if it is running."""
    assert http is not None
    q = await comfy_get("/queue")
    running = any(item[1] == prompt_id for item in q.get("queue_running", []))
    if running:
        async with http.post(f"{COMFY_URL}/interrupt", json={"prompt_id": prompt_id}):
            pass
    else:
        async with http.post(f"{COMFY_URL}/queue", json={"delete": [prompt_id]}):
            pass
    job = jobs.get(prompt_id)
    if job and job["status"] in ("queued", "running"):
        job.update(status="cancelled", finished_at=time.time())
    return {"ok": True, "was_running": running}


# Favorites live next to the songs on Google Drive, so they survive Colab restarts and new tunnel URLs.
FAVORITES_FILE = ".favorites.json"
_fav_lock = asyncio.Lock()


def read_favorites() -> set[str]:
    try:
        data = json.loads((OUTPUT_DIR / FAVORITES_FILE).read_text(encoding="utf-8"))
        return {str(x) for x in (data.get("favorites", []) if isinstance(data, dict) else data)}
    except (OSError, ValueError):
        return set()


def write_favorites(favs: set[str]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    target = OUTPUT_DIR / FAVORITES_FILE
    tmp = target.with_suffix(".json.part")
    tmp.write_text(json.dumps({"favorites": sorted(favs), "updated": datetime.now().isoformat(timespec="seconds")},
                              ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, target)


class FavoriteRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=300)
    favorite: bool = True


@app.get("/api/library")
@app.get("/api/tracks")
async def library() -> list[dict[str, Any]]:
    # Drive I/O and one ffprobe per new track: in a worker thread, never on the event loop.
    # (Run inline it froze every other request - HUD, monitor, live log, websocket - for as
    # long as the scan took, and through the tunnel that looked like a dead studio.)
    return await asyncio.to_thread(scan_library)


def scan_library() -> list[dict[str, Any]]:
    if not OUTPUT_DIR.exists():
        return []
    favs = read_favorites()
    tracks = [read_track(p) for p in OUTPUT_DIR.iterdir()
              if p.is_file() and p.suffix.lower() in AUDIO_EXTS]
    for tr in tracks:
        tr["favorite"] = tr["name"] in favs
    return sorted(tracks, key=lambda t: t["mtime"], reverse=True)


@app.post("/api/tracks/favorite")
async def set_favorite(req: FavoriteRequest) -> dict[str, Any]:
    """Star / unstar a track. Stored in RMB_Music_Output/.favorites.json on Drive."""
    path = safe_track_path(req.filename)
    if not path.exists() or path.suffix.lower() not in AUDIO_EXTS:
        raise HTTPException(404, "Track not found")
    async with _fav_lock:
        favs = await asyncio.to_thread(read_favorites)
        if req.favorite:
            favs.add(path.name)
        else:
            favs.discard(path.name)
        try:
            await asyncio.to_thread(write_favorites, favs)
        except OSError as exc:
            raise HTTPException(500, f"Cannot save favorites: {exc}") from exc
    log.info("%s %s", "★ starred" if req.favorite else "☆ unstarred", path.name)
    return {"ok": True, "filename": path.name, "favorite": req.favorite, "count": len(favs)}


@app.get("/api/library/{name}/audio")
async def library_audio(name: str, download: bool = Query(False)) -> FileResponse:
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    # Same origin as the UI, so the browser's Web Audio analyser can read it without CORS.
    # Starlette answers Range requests (206), which the waveform seek relies on.
    return FileResponse(path, media_type=MEDIA_TYPES.get(path.suffix.lower(), "application/octet-stream"),
                        filename=path.name if download else None,
                        headers={"Accept-Ranges": "bytes", "Cache-Control": "no-cache"})


@app.get("/api/library/{name}/peaks")
async def library_peaks(name: str) -> dict[str, Any]:
    """Waveform overview (600 values 0..1), cached in the track's .json sidecar."""
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    meta_path = path.with_suffix(".json")
    meta = await asyncio.to_thread(_read_sidecar, meta_path)
    peaks = meta.get("peaks")
    if not peaks:
        peaks = await asyncio.to_thread(compute_peaks, path)
        if peaks and meta_path.exists():
            meta["peaks"] = peaks
            try:
                await asyncio.to_thread(meta_path.write_text, json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
            except OSError:
                pass
    if not peaks:
        raise HTTPException(503, "Waveform overview unavailable (ffmpeg missing?)")
    return {"peaks": peaks}


@app.patch("/api/library/{name}")
async def rename_track(name: str, payload: dict[str, str]) -> dict[str, Any]:
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    title = (payload.get("title") or "").strip() or path.stem

    def apply() -> dict[str, Any]:
        meta_path = path.with_suffix(".json")
        meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
        meta["title"] = title
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        return read_track(path)
    return await asyncio.to_thread(apply)


@app.get("/api/library/{name}/cover")
async def library_cover(name: str) -> FileResponse:
    path = safe_track_path(name)
    cover = path.with_suffix(".cover.png")
    if not cover.exists():
        raise HTTPException(404, "Cover art not found")
    return FileResponse(cover, media_type="image/png", headers={"Cache-Control": "no-cache"})


@app.post("/api/library/{name}/cover")
async def save_library_cover(name: str, payload: dict[str, str]) -> dict[str, Any]:
    import base64

    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    raw_url = (payload.get("data_url") or "").strip()
    if "," not in raw_url or not raw_url.startswith("data:image/"):
        raise HTTPException(400, "Invalid image data URL")
    b64_part = raw_url.split(",", 1)[1]
    try:
        img_bytes = base64.b64decode(b64_part, validate=True)
    except Exception as exc:
        raise HTTPException(400, f"Invalid base64 image: {exc}") from exc
    if not img_bytes or len(img_bytes) > 8 * 1024 * 1024:
        raise HTTPException(400, "Cover image must be between 1 byte and 8 MB")

    cover = path.with_suffix(".cover.png")

    def write_cover() -> str:
        tmp = cover.with_suffix(".png.part")
        tmp.write_bytes(img_bytes)
        os.replace(tmp, cover)
        return f"/api/library/{path.name}/cover?v={int(cover.stat().st_mtime)}"

    cover_url = await asyncio.to_thread(write_cover)
    log.info("🎨 saved cover art: %s (%d KB)", cover.name, len(img_bytes) // 1024)
    return {"ok": True, "cover_url": cover_url}


@app.delete("/api/library/{name}")
async def delete_track(name: str) -> dict[str, bool]:
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    def to_trash() -> None:
        trash = OUTPUT_DIR / ".trash"
        trash.mkdir(exist_ok=True)
        shutil.move(str(path), trash / path.name)
        meta = path.with_suffix(".json")
        if meta.exists():
            shutil.move(str(meta), trash / meta.name)
        cover = path.with_suffix(".cover.png")
        if cover.exists():
            shutil.move(str(cover), trash / cover.name)
    await asyncio.to_thread(to_trash)
    async with _fav_lock:
        favs = await asyncio.to_thread(read_favorites)
        if path.name in favs:
            favs.discard(path.name)
            await asyncio.to_thread(write_favorites, favs)
    return {"ok": True}


# --------------------------------------------------------------------------- #
# RMB ecosystem bridge (rmb-video-colab)
# --------------------------------------------------------------------------- #
_handoff_lock = asyncio.Lock()


@app.post("/api/library/{name}/send-to-video")
async def send_to_video(name: str) -> dict[str, Any]:
    """Hand a track to RMB Video Studio: RMB_Video_Source/refmods/from_music/<stem>.wav|.flac + <stem>.json
    (contract: rmb-video-colab docs/MUSIC_HANDOFF.md). Written as .part then renamed, never overwrites."""
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    meta_path = path.with_suffix(".json")
    meta: dict[str, Any] = {}
    if meta_path.exists():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            meta = {}
    if path.suffix.lower() not in music_handoff.COPY_EXTS:
        log.info("send-to-video: converting %s → WAV for the video studio", path.name)
    async with _handoff_lock:  # one export at a time, so two clicks cannot pick the same name
        try:
            result = await asyncio.to_thread(music_handoff.send_track, path, VIDEO_DIR, meta)
        except music_handoff.HandoffError as exc:
            log.error("send-to-video: %s", exc)
            raise HTTPException(500, str(exc)) from exc
    log.info("send-to-video: %s → %s%s", path.name, result["path"],
             " (already there, skipped)" if result.get("already_sent") else "")
    return result


class AutoflowSendRequest(BaseModel):
    aspect: Literal["16:9", "9:16"] = "16:9"
    brief: str = Field("", max_length=4000, description="Optional idea / plot for the MV (Thai is fine).")
    storyboard_by: Literal["claude_desktop", "gemini"] = "claude_desktop"
    upscale_recipe: Literal["seedvr2", "flashvsr", "seedvr2_flashvsr", "smart", "none"] = "smart"
    subtitles: Optional[bool] = None
    force: bool = False


@app.get("/api/autoflow")
async def autoflow_status() -> dict[str, Any]:
    return autoflow_send.status()


@app.post("/api/library/{name}/send-to-autoflow")
async def send_to_autoflow(name: str, req: Optional[AutoflowSendRequest] = None) -> dict[str, Any]:
    """[🎬 ส่งเพลงเข้า AutoFlow]: master audio + song info into /RMB_AutoFlow/00_Inbox/ and an inbox_ticket via the Broker."""
    req = req or AutoflowSendRequest()
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    track = read_track(path)
    meta_path = path.with_suffix(".json")
    sidecar: dict[str, Any] = {}
    if meta_path.exists():
        try:
            sidecar = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            sidecar = {}
    prev = sidecar.get("autoflow")
    if prev and not req.force:
        raise HTTPException(409, f"เพลงนี้ส่งเข้า AutoFlow แล้ว ({prev.get('ticket_id')}) กดส่งซ้ำเพื่อสร้างโปรเจกต์ใหม่")
    try:
        res = await asyncio.to_thread(autoflow_send.send, path, track, aspect=req.aspect, brief=req.brief,
                                      storyboard_by=req.storyboard_by, upscale_recipe=req.upscale_recipe,
                                      subtitles=req.subtitles)
    except FileNotFoundError as exc:
        raise HTTPException(503, str(exc)) from exc
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(400, str(exc)) from exc
    except autoflow_send.BrokerError as exc:
        raise HTTPException(502, f"State Broker: {exc}") from exc
    sidecar["autoflow"] = {"ticket_id": res["ticket_id"], "sent_at": res["ticket"]["created_at"], "via": res["via"],
                           "aspect": req.aspect}
    try:
        meta_path.write_text(json.dumps(sidecar, ensure_ascii=False, indent=2), encoding="utf-8")
    except OSError:
        pass
    log.info("send-to-autoflow: %s → %s (%s)", name, res["ticket_id"], res["via"])
    return {k: res[k] for k in ("ok", "ticket_id", "via", "note", "files", "inbox")}


MEDIA_ROOTS = {"music": lambda: OUTPUT_DIR, "video": lambda: VIDEO_DIR}
MEDIA_SKIP_DIRS = {"models", "comfy_user", ".trash", "workflows", "custom_nodes", "__pycache__"}


def media_kind(ext: str) -> Optional[str]:
    if ext in AUDIO_EXTS:
        return "audio"
    if ext in VIDEO_EXTS:
        return "video"
    if ext in IMAGE_EXTS:
        return "image"
    return None


@app.get("/api/media")
async def media_list(limit: int = Query(800, ge=1, le=5000)) -> dict[str, Any]:
    """Audio / video / image files across RMB_Music_Output and RMB_Video_Source (models are skipped)."""
    def scan() -> dict[str, Any]:
        items: list[dict[str, Any]] = []
        roots = {}
        for root_name, getter in MEDIA_ROOTS.items():
            root = getter()
            roots[root_name] = {"path": str(root), "exists": root.exists()}
            if not root.exists():
                continue
            for dirpath, dirnames, filenames in os.walk(root):
                rel_dir = Path(dirpath).relative_to(root)
                dirnames[:] = [d for d in dirnames if d not in MEDIA_SKIP_DIRS and not d.startswith(".")]
                if len(rel_dir.parts) > 3:
                    dirnames[:] = []
                    continue
                for fn in filenames:
                    ext = Path(fn).suffix.lower()
                    kind = media_kind(ext)
                    if not kind or fn.startswith("."):
                        continue
                    full = Path(dirpath) / fn
                    try:
                        st = full.stat()
                    except OSError:
                        continue
                    rel = (rel_dir / fn).as_posix()
                    items.append({"root": root_name, "path": rel, "name": fn, "kind": kind, "size": st.st_size,
                                  "mtime": st.st_mtime, "folder": rel_dir.as_posix() if rel_dir.parts else "",
                                  "url": f"/api/media/file?root={root_name}&path={quote(rel, safe='/')}"})
        items.sort(key=lambda i: i["mtime"], reverse=True)
        return {"roots": roots, "items": items[:limit], "total": len(items)}
    return await asyncio.to_thread(scan)


@app.get("/api/media/file")
async def media_file(root: str = Query(...), path: str = Query(...), download: bool = Query(False)) -> FileResponse:
    if root not in MEDIA_ROOTS:
        raise HTTPException(400, "Unknown root")
    base = MEDIA_ROOTS[root]().resolve()
    full = (base / path).resolve()
    if base not in full.parents or not full.is_file() or not media_kind(full.suffix.lower()):
        raise HTTPException(404, "File not found")
    return FileResponse(full, media_type=MEDIA_TYPES.get(full.suffix.lower(), "application/octet-stream"),
                        filename=full.name if download else None)


@app.websocket("/ws")
async def ws_proxy(ws: WebSocket, clientId: str = Query(default="")) -> None:
    """Relay the ComfyUI websocket so the browser only needs the tunnel URL."""
    await ws.accept()
    client_id = clientId or uuid.uuid4().hex
    try:
        async with websockets.connect(f"{COMFY_WS_URL}?clientId={client_id}", max_size=None,
                                      ping_interval=20, ping_timeout=60) as upstream:

            last_sent: dict[tuple, float] = {}

            async def to_browser() -> None:
                # ComfyUI reports language-model progress once per token (the score node allows
                # up to 8192), plus a full "progress_state" snapshot each time. The studio needs
                # neither at that rate, so progress is thinned to ~5 per second per node.
                async for msg in upstream:
                    if isinstance(msg, bytes):
                        continue  # binary previews / streamed text are not used by the studio
                    if msg.startswith('{"type": "progress'):
                        try:
                            obj = json.loads(msg)
                        except ValueError:
                            obj = {}
                        kind, d = obj.get("type"), obj.get("data") or {}
                        if kind != "progress":
                            continue  # progress_state / progress_text: not used
                        key = (d.get("prompt_id"), d.get("node"))
                        now = time.monotonic()
                        final = d.get("value") == d.get("max") or (d.get("value") or 0) <= 1
                        if not final and now - last_sent.get(key, 0.0) < PROGRESS_RELAY_INTERVAL:
                            continue
                        last_sent[key] = now
                    await ws.send_text(msg)

            async def to_comfy() -> None:
                while True:
                    text = await ws.receive_text()
                    await upstream.send(text)

            tasks = [asyncio.create_task(to_browser()), asyncio.create_task(to_comfy())]
            done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for t in pending:
                t.cancel()
            for t in done:
                exc = t.exception()
                if exc and not isinstance(exc, (WebSocketDisconnect, websockets.ConnectionClosed)):
                    log.warning("ws relay ended: %s", exc)
    except (OSError, websockets.InvalidHandshake) as exc:
        log.warning("cannot reach ComfyUI websocket: %s", exc)
        try:
            await ws.send_text(json.dumps({"type": "rmb_error", "data": {"message": "ComfyUI websocket unavailable"}}))
        except Exception:
            pass
    finally:
        try:
            await ws.close()
        except Exception:
            pass


@app.exception_handler(KeyError)
async def key_error_handler(_, exc: KeyError) -> JSONResponse:
    return JSONResponse({"detail": str(exc)}, status_code=500)


app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="web_ui")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("server:app", host=os.environ.get("RMB_HOST", "0.0.0.0"),
                port=int(os.environ.get("RMB_PORT", "8000")), log_level="info")
