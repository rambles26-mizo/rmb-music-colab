"""Hand a finished song to RMB Video Studio (rmb-video-colab).

Contract: rmb-video-colab/docs/MUSIC_HANDOFF.md (Studio v2.9.2, PR #11).

* Destination: ``MyDrive/ComfyUI/RMB_Video_Source/refmods/from_music/`` (one level, no sub folders),
  the same convention as ``refmods/from_image/`` of rmb-image-colab.
* Audio is ``.wav`` or ``.flac``: FLAC / WAV are copied as they are, any other format is converted to
  48 kHz 16-bit WAV with ffmpeg. If the conversion fails nothing is exported.
* A ``<stem>.json`` sidecar with at least ``title`` and ``bpm`` sits next to the audio. Studio reads
  ``title, bpm, duration_s, key, style_prompt, lyrics_language``; the other patch keys are kept.
* Atomic: both files are written to ``*.part`` first and then ``os.replace``-d into place, the
  ``.json`` before the audio, so Studio never lists a half-written song. On any error every
  ``.part`` (and a ``.json`` whose audio never landed) is removed.
* Never overwrite: if ``<stem>.wav`` (or its ``.json``) already exists and holds the same audio bytes,
  the song counts as already sent; otherwise the next free ``<stem>_2``, ``<stem>_3`` ... is used.

Standard library only (ffmpeg / ffprobe are used when present), so it is easy to test.
"""
from __future__ import annotations

import array
import filecmp
import json
import math
import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Optional

HANDOFF_SUBDIR = ("refmods", "from_music")
LEGACY_SUBDIR = "audio"            # old RMB_Video_Source/audio/ (no longer written)
COPY_EXTS = (".wav", ".flac")
MAX_NAME_LEN = 80                  # whole file name, extension included
PART = ".part"
# Keys Studio shows in its @ menu and chips (MUSIC_HANDOFF.md §4).
STUDIO_KEYS = ("title", "bpm", "duration_s", "key", "style_prompt", "lyrics_language")
# Patch keys that are too big or only useful inside the music studio.
DROP_KEYS = ("peaks",)
MIN_PULSE = 0.1                    # beat autocorrelation / onset energy needed to trust a BPM estimate


class HandoffError(RuntimeError):
    """The song could not be handed to Video Studio; nothing was left behind."""


ASSETS_DIR = "00_Assets_Clone"     # RMB Studio v3 P7: optional new home of refmods/ (ComfyUI input folder)


def studio_assets_dir(env: Optional[dict] = None) -> Optional[Path]:
    """<RMB_Studio>/00_Assets_Clone when it exists (RMB_STUDIO_ROOT / RMB_AUTOFLOW_ROOT or the renamed sibling)."""
    env = os.environ if env is None else env
    for k in ("RMB_STUDIO_ROOT", "RMB_AUTOFLOW_ROOT"):
        v = env.get(k)
        if not v:
            continue
        p = Path(v)
        for root in (p, p.with_name("RMB_Studio")):
            if (root / ASSETS_DIR).is_dir():
                return root / ASSETS_DIR
    return None


def handoff_dir(video_dir: Path, assets_dir: Optional[Path] = None) -> Path:
    """``<video_dir>/refmods/from_music`` while refmods/ is still there (the default);
    after ``tools/migrate_layout.py --move-manual`` moved it, ``<RMB_Studio>/00_Assets_Clone/from_music``."""
    legacy = Path(video_dir).joinpath(*HANDOFF_SUBDIR)
    if not legacy.parent.is_dir():
        a = Path(assets_dir) if assets_dir else studio_assets_dir()
        if a is not None and a.is_dir():
            return a / HANDOFF_SUBDIR[1]
    return legacy


# --------------------------------------------------------------------------- #
# Names
# --------------------------------------------------------------------------- #
_BAD_CHARS = re.compile(r"[^A-Za-z0-9_\-\u0E00-\u0E7F]+")


def safe_stem(stem: str, ext: str = ".wav") -> str:
    """A–Z a–z 0–9 _ - and Thai only, spaces → _, no leading . or _, whole name ≤ 80 characters."""
    s = _BAD_CHARS.sub("_", stem.strip())
    s = re.sub(r"_+", "_", s).lstrip("._-").rstrip("_")
    # keep room for the extension and a "_NN" counter suffix
    s = s[: MAX_NAME_LEN - len(ext) - 4].rstrip("_") or "track"
    return s


def _taken(dest_dir: Path, stem: str, ext: str) -> bool:
    return (dest_dir / f"{stem}{ext}").exists() or (dest_dir / f"{stem}.json").exists()


def candidate_stems(stem: str):
    yield stem
    n = 2
    while True:
        yield f"{stem}_{n}"
        n += 1


# --------------------------------------------------------------------------- #
# Metadata
# --------------------------------------------------------------------------- #
def _num(v: Any) -> Optional[float]:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if math.isfinite(f) and f > 0 else None


def estimate_bpm(path: Path, max_seconds: float = 120.0) -> Optional[int]:
    """Rough tempo from the onset envelope (ffmpeg → 11.025 kHz mono, autocorrelation 70–180 BPM).
    Returns None when ffmpeg is missing or the signal has no clear pulse."""
    if not shutil.which("ffmpeg"):
        return None
    sr, hop = 11025, 256                          # ≈ 43 envelope frames per second
    try:
        r = subprocess.run(["ffmpeg", "-v", "error", "-t", str(max_seconds), "-i", str(path), "-ac", "1",
                            "-ar", str(sr), "-f", "s16le", "-"], capture_output=True, timeout=180)
    except (OSError, subprocess.SubprocessError):
        return None
    if r.returncode != 0 or len(r.stdout) < sr * 2 * 8:
        return None
    pcm = array.array("h")
    pcm.frombytes(r.stdout[: len(r.stdout) // 2 * 2])
    energy = []
    for i in range(0, len(pcm) - hop, hop):
        frame = pcm[i:i + hop]
        energy.append(math.sqrt(sum(x * x for x in frame) / hop))
    onset = [max(0.0, energy[i] - energy[i - 1]) for i in range(1, len(energy))]
    level = sum(energy) / len(energy)
    if not onset or max(onset) <= 0 or level <= 0:
        return None
    mean = sum(onset) / len(onset)
    onset = [o - mean for o in onset]
    fps = sr / hop
    best_lag, best = 0, 0.0
    for lag in range(int(fps * 60 / 180), int(fps * 60 / 70) + 1):
        c = sum(onset[i] * onset[i + lag] for i in range(len(onset) - lag)) / (len(onset) - lag)
        if c > best:
            best_lag, best = lag, c
    c0 = sum(o * o for o in onset) / len(onset)
    # no clear beat: a steady drone / pad (onsets tiny next to the level), noise or silence
    if not best_lag or math.sqrt(c0) < 0.01 * level or best / c0 < MIN_PULSE:
        return None
    # refine with a parabola through the neighbours
    def ac(lag: int) -> float:
        return sum(onset[i] * onset[i + lag] for i in range(len(onset) - lag)) / (len(onset) - lag)
    a, b, c = ac(best_lag - 1), best, ac(best_lag + 1)
    denom = a - 2 * b + c
    shift = 0.5 * (a - c) / denom if denom else 0.0
    return int(round(60 * fps / (best_lag + max(-0.5, min(0.5, shift)))))


def build_metadata(meta: dict[str, Any], audio: Path, fallback_title: str,
                   duration: Optional[float] = None,
                   bpm_estimator: Optional[Callable[[Path], Optional[int]]] = estimate_bpm) -> dict[str, Any]:
    """The music patch plus the keys Video Studio reads (title and bpm always present)."""
    settings = meta.get("settings") if isinstance(meta.get("settings"), dict) else {}
    ui = settings.get("ui") if isinstance(settings.get("ui"), dict) else {}
    out: dict[str, Any] = {k: v for k, v in meta.items() if k not in DROP_KEYS}

    title = str(meta.get("title") or "").strip() or fallback_title
    out["title"] = title

    bpm = _num(settings.get("bpm")) or _num(ui.get("bpm")) or _num(meta.get("bpm"))
    bpm_source = "settings" if bpm else None
    if not bpm and bpm_estimator:
        bpm = _num(bpm_estimator(audio))
        bpm_source = "estimated" if bpm else None
    out["bpm"] = int(round(bpm)) if bpm else None
    if bpm_source:
        out["bpm_source"] = bpm_source

    dur = _num(duration) or _num(meta.get("duration_sec")) or _num(meta.get("duration_s"))
    if dur:
        out["duration_s"] = round(dur, 1)
    key = settings.get("keyscale") or ui.get("key") or meta.get("key")
    if key:
        out["key"] = str(key)
    style = settings.get("caption") or meta.get("style_prompt")
    if style:
        out["style_prompt"] = str(style)
    lang = settings.get("language") or ui.get("lang") or meta.get("lyrics_language")
    if lang and not settings.get("instrumental"):
        out["lyrics_language"] = str(lang)
    genre = ui.get("genre") or meta.get("genre")
    if genre:
        out["genre"] = str(genre)
    seed = settings.get("seed", meta.get("seed"))
    if seed is not None:
        out["seed"] = seed
    out["source"] = "rmb-music-colab"
    return out


# --------------------------------------------------------------------------- #
# Writing
# --------------------------------------------------------------------------- #
def ffmpeg_to_wav(src: Path, dst: Path) -> bool:
    if not shutil.which("ffmpeg"):
        return False
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(src), "-ar", "48000", "-c:a", "pcm_s16le",
                        "-f", "wav", str(dst)], capture_output=True, text=True, timeout=600)
    return r.returncode == 0 and dst.exists() and dst.stat().st_size > 44


def _same_audio(a: Path, b: Path) -> bool:
    try:
        return a.stat().st_size == b.stat().st_size and filecmp.cmp(a, b, shallow=False)
    except OSError:
        return False


def _write_json_atomic(dest: Path, data: dict[str, Any]) -> None:
    part = dest.with_name(dest.name + PART)
    try:
        with open(part, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(part, dest)
    finally:
        if part.exists():
            part.unlink(missing_ok=True)


def send_track(src: Path, video_dir: Path, meta: Optional[dict[str, Any]] = None, *,
               converter: Callable[[Path, Path], bool] = ffmpeg_to_wav,
               duration: Optional[float] = None,
               bpm_estimator: Optional[Callable[[Path], Optional[int]]] = estimate_bpm) -> dict[str, Any]:
    """Export ``src`` (+ metadata) into ``<video_dir>/refmods/from_music/``. Blocking; run it in a thread."""
    src = Path(src)
    if not src.is_file():
        raise HandoffError(f"Track not found: {src.name}")
    dest_dir = handoff_dir(video_dir)
    try:
        dest_dir.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise HandoffError(f"Cannot create {dest_dir}: {exc}") from exc

    src_ext = src.suffix.lower()
    converted = src_ext not in COPY_EXTS
    ext = ".wav" if converted else src_ext
    stem = safe_stem(src.stem, ext)
    # Render the audio once into a private .part, then pick the final name.
    staging = dest_dir / f"{stem}{ext}.{os.getpid()}{PART}"
    parts: list[Path] = [staging]
    json_dest: Optional[Path] = None
    audio_dest: Optional[Path] = None
    try:
        if converted:
            if not converter(src, staging):
                raise HandoffError(f"Could not convert {src.name} to WAV (ffmpeg missing or failed); "
                                   "Video Studio needs .wav or .flac")
        else:
            with open(src, "rb") as fi, open(staging, "wb") as fo:
                shutil.copyfileobj(fi, fo, 1 << 20)
                fo.flush()
                os.fsync(fo.fileno())
            shutil.copystat(src, staging)

        for cand in candidate_stems(stem):
            existing = dest_dir / f"{cand}{ext}"
            if existing.exists() and _same_audio(staging, existing):
                staging.unlink(missing_ok=True)
                return {"ok": True, "already_sent": True, "path": str(existing), "name": existing.name,
                        "json": str(dest_dir / f"{cand}.json"), "converted": converted, "folder": str(dest_dir)}
            if not _taken(dest_dir, cand, ext):
                stem = cand
                break

        audio_dest = dest_dir / f"{stem}{ext}"
        json_dest = dest_dir / f"{stem}.json"
        data = build_metadata(meta or {}, staging, fallback_title=src.stem, duration=duration,
                              bpm_estimator=bpm_estimator)
        data["file"] = audio_dest.name
        data["original_file"] = src.name
        # 1) metadata first, 2) audio last: when Studio sees the audio, its .json is already there.
        _write_json_atomic(json_dest, data)
        audio_part = dest_dir / f"{audio_dest.name}{PART}"
        parts.append(audio_part)
        os.replace(staging, audio_part)
        os.replace(audio_part, audio_dest)
    except BaseException as exc:
        for p in parts:
            try:
                p.unlink(missing_ok=True)
            except OSError:
                pass
        if json_dest is not None and json_dest.exists() and (audio_dest is None or not audio_dest.exists()):
            json_dest.unlink(missing_ok=True)
        if isinstance(exc, HandoffError) or not isinstance(exc, Exception):
            raise
        raise HandoffError(f"Export to Video Studio failed: {exc}") from exc
    return {"ok": True, "already_sent": False, "path": str(audio_dest), "name": audio_dest.name,
            "json": str(json_dest), "converted": converted, "folder": str(dest_dir),
            "title": data["title"], "bpm": data["bpm"]}
