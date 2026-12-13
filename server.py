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
"""

from __future__ import annotations

import asyncio
import copy
import json
import logging
import os
import random
import re
import shutil
import subprocess
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Literal, Optional

import aiohttp
import websockets
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

# --------------------------------------------------------------------------- #
# Configuration
# --------------------------------------------------------------------------- #
BASE_DIR = Path(__file__).resolve().parent
COMFY_URL = os.environ.get("COMFY_URL", "http://127.0.0.1:8188").rstrip("/")
COMFY_WS_URL = re.sub(r"^http", "ws", COMFY_URL) + "/ws"
OUTPUT_DIR = Path(os.environ.get("RMB_OUTPUT_DIR", "/content/drive/MyDrive/ComfyUI/RMB_Music_Output"))
WORKFLOW_PATH = Path(os.environ.get("RMB_WORKFLOW", BASE_DIR / "workflows" / "ace_music_flash_api.json"))
CHECKPOINT = os.environ.get("RMB_CHECKPOINT", "ace_music_v1_flash_int8_convrot.safetensors")
WEB_DIR = BASE_DIR / "web_ui"
POLL_SECONDS = float(os.environ.get("RMB_POLL_SECONDS", "2"))
JOB_TIMEOUT_SECONDS = float(os.environ.get("RMB_JOB_TIMEOUT", str(60 * 60)))

AUDIO_EXTS = {".mp3", ".flac", ".opus", ".wav", ".ogg"}
MEDIA_TYPES = {".mp3": "audio/mpeg", ".flac": "audio/flac", ".opus": "audio/ogg",
               ".ogg": "audio/ogg", ".wav": "audio/wav"}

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
    ui: dict[str, Any] = Field(default_factory=dict, description="UI patch state, stored for 'Load patch'.")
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


def flac_to_wav(src: Path, dst: Path) -> bool:
    if not shutil.which("ffmpeg"):
        return False
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(src), "-c:a", "pcm_s24le", str(dst)],
                       capture_output=True, text=True, timeout=600)
    return r.returncode == 0 and dst.exists() and dst.stat().st_size > 44


def safe_track_path(name: str) -> Path:
    if "/" in name or "\\" in name or name.startswith("."):
        raise HTTPException(400, "Invalid track name")
    path = (OUTPUT_DIR / name).resolve()
    if path.parent != OUTPUT_DIR.resolve():
        raise HTTPException(400, "Invalid track name")
    return path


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
    return {
        "name": audio_path.name,
        "title": meta.get("title") or audio_path.stem,
        "url": f"/api/library/{audio_path.name}/audio",
        "size": stat.st_size,
        "created": meta.get("created") or datetime.fromtimestamp(stat.st_mtime).isoformat(timespec="seconds"),
        "mtime": stat.st_mtime,
        "duration_sec": meta.get("duration_sec"),
        "settings": meta.get("settings", {}),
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
        if job["settings"].get("format") == "wav" and ext == ".flac":
            wav = target.with_suffix(".wav")
            if await asyncio.to_thread(flac_to_wav, target, wav):
                target.unlink()
                target, name = wav, wav.name
            else:
                log.warning("ffmpeg not available: keeping FLAC instead of WAV for %s", name)
        meta = {
            "title": job["title"] or job["settings"]["caption"][:60],
            "created": datetime.now().isoformat(timespec="seconds"),
            "prompt_id": job["prompt_id"],
            "comfy_file": f,
            "duration_sec": await asyncio.to_thread(probe_duration, target),
            "settings": {**job["settings"], "seed": job["seed"]},
        }
        target.with_suffix(".json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        saved.append(name)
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
            job.update(status="error", error=detail, finished_at=time.time())
            log.error("job %s failed: %s", prompt_id, detail)
            return
        if not status.get("completed", False) and status.get("status_str") != "success":
            continue
        files = extract_files(entry)
        if not files:
            job.update(status="error", error="ComfyUI finished but produced no audio file.", finished_at=time.time())
            return
        try:
            job["status"] = "saving"
            job["tracks"] = await save_to_library(job, files)
            job.update(status="done", finished_at=time.time())
            log.info("job %s saved: %s", prompt_id, job["tracks"])
        except Exception as exc:
            job.update(status="error", error=f"Saving to library failed: {exc}", finished_at=time.time())
            log.exception("saving %s failed", prompt_id)
        return
    job.update(status="error", error="Timed out waiting for ComfyUI.", finished_at=time.time())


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
    log.info("ComfyUI: %s | library: %s", COMFY_URL, OUTPUT_DIR)
    yield
    await http.close()


app = FastAPI(title="ACE Music Flash Studio", version="1.0.0", lifespan=lifespan)


@app.get("/api/health")
async def health() -> dict[str, Any]:
    info: dict[str, Any] = {"comfy_url": COMFY_URL, "output_dir": str(OUTPUT_DIR),
                            "checkpoint": CHECKPOINT, "comfy": False, "checkpoint_found": None}
    try:
        stats = await comfy_get("/system_stats")
        info["comfy"] = True
        info["system"] = stats.get("system", {})
        info["devices"] = stats.get("devices", [])
    except Exception as exc:
        info["error"] = str(exc)
        return info
    try:
        obj = await comfy_get("/object_info/CheckpointLoaderSimple")
        names = _combo_options(obj["CheckpointLoaderSimple"]["input"]["required"]["ckpt_name"])
        info["checkpoint_found"] = CHECKPOINT in names
    except Exception as exc:
        info["checkpoint_error"] = str(exc)
    try:
        obj = await comfy_get("/object_info/TextEncodeAceMusicFlash")
        info["ace_nodes"] = "TextEncodeAceMusicFlash" in obj
    except Exception:
        info["ace_nodes"] = False
    return info


@app.post("/api/generate")
async def generate(req: GenerateRequest) -> dict[str, Any]:
    """Queue one render per variation. Variation i uses seed + i, so each one is a different song."""
    base_seed = req.seed if req.seed >= 0 else random.randint(0, 2**53 - 1)
    created = []
    for i in range(req.variations):
        one = req.model_copy(update={"seed": base_seed + i, "variations": 1})
        if req.variations > 1:
            suffix = f" (v{i + 1})"
            base = req.title.strip() or req.caption.split(",")[0].strip()[:40]
            one = one.model_copy(update={"title": base + suffix})
        created.append(await queue_one(one))
    return {"jobs": created, "seed": base_seed}


async def queue_one(req: GenerateRequest) -> dict[str, Any]:
    assert http is not None
    job_id = uuid.uuid4().hex[:8]
    prompt, seed = build_prompt(req, job_id)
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
    job = {
        "prompt_id": prompt_id, "job_id": job_id, "client_id": client_id, "status": "queued",
        "title": req.title.strip(), "seed": seed, "settings": settings,
        "queued_at": time.time(), "tracks": [], "error": None,
        "number": body.get("number"),
    }
    jobs.add(job)
    asyncio.create_task(watch_job(prompt_id))
    return job


@app.get("/api/stats")
async def stats() -> dict[str, Any]:
    """Lightweight GPU / VRAM telemetry for the deck LEDs."""
    try:
        s = await comfy_get("/system_stats")
        return {"comfy": True, "devices": s.get("devices", []), "system": s.get("system", {})}
    except Exception as exc:
        return {"comfy": False, "error": str(exc)}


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
    return jobs.list()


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


@app.get("/api/library")
async def library() -> list[dict[str, Any]]:
    if not OUTPUT_DIR.exists():
        return []
    tracks = [read_track(p) for p in OUTPUT_DIR.iterdir()
              if p.is_file() and p.suffix.lower() in AUDIO_EXTS]
    return sorted(tracks, key=lambda t: t["mtime"], reverse=True)


@app.get("/api/library/{name}/audio")
async def library_audio(name: str, download: bool = Query(False)) -> FileResponse:
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    return FileResponse(path, media_type=MEDIA_TYPES.get(path.suffix.lower(), "application/octet-stream"),
                        filename=path.name if download else None)


@app.patch("/api/library/{name}")
async def rename_track(name: str, payload: dict[str, str]) -> dict[str, Any]:
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    meta_path = path.with_suffix(".json")
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    meta["title"] = (payload.get("title") or "").strip() or path.stem
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    return read_track(path)


@app.delete("/api/library/{name}")
async def delete_track(name: str) -> dict[str, bool]:
    path = safe_track_path(name)
    if not path.exists():
        raise HTTPException(404, "Track not found")
    trash = OUTPUT_DIR / ".trash"
    trash.mkdir(exist_ok=True)
    shutil.move(str(path), trash / path.name)
    meta = path.with_suffix(".json")
    if meta.exists():
        shutil.move(str(meta), trash / meta.name)
    return {"ok": True}


@app.websocket("/ws")
async def ws_proxy(ws: WebSocket, clientId: str = Query(default="")) -> None:
    """Relay the ComfyUI websocket so the browser only needs the tunnel URL."""
    await ws.accept()
    client_id = clientId or uuid.uuid4().hex
    try:
        async with websockets.connect(f"{COMFY_WS_URL}?clientId={client_id}", max_size=None,
                                      ping_interval=20, ping_timeout=60) as upstream:

            async def to_browser() -> None:
                async for msg in upstream:
                    if isinstance(msg, bytes):
                        continue  # binary latent previews are not used by the studio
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
