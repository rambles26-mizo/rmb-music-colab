# 🎵 ACE Music Flash Studio (rmb-music-colab)

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/rambles26-mizo/rmb-music-colab/blob/main/ace_music_studio.ipynb)

Make full songs with **ACE Music V1 Flash** in **ComfyUI** on **Google Colab**, from a simple dark-mode web studio.
Code lives on GitHub, the model and your songs live on Google Drive.

สร้างเพลงด้วย ACE Music V1 Flash ผ่าน ComfyUI บน Colab โดยใช้หน้าเว็บที่ใช้งานง่าย (มีภาษาไทย) โมเดลและเพลงที่สร้างจะเก็บไว้ใน Google Drive

- Vocal + lyrics **or** instrumental / BGM, 15 s to 10 min per song, 48 kHz stereo, 30+ languages including Thai
- A modern Winamp / hi-fi rack UI (Thai / English), mobile-first with collapsible rack units

## The deck

| Rack | What it does |
|---|---|
| **01 Master Deck** | LCD with 7-segment timer, scrolling marquee (title, style, BPM, key), real-time Web Audio spectrum analyzer, waveform seek bar, PREV / PLAY / PAUSE / STOP / NEXT / LOOP (off, all, one), volume and speed, status LEDs (green ready, amber rendering, red disconnected), live step progress, GPU VRAM readout |
| **02 Synth & Lyric Console** | Style presets, vocal mode, BPM, key, meter, voice type, lyric language, lyric editor with section tag pills, optional Gemini lyric assistant, duration, variations, and a TECH / K-SAMPLER drawer |
| **03 Playlist / Tape Library** | Render queue plus a Winamp-style playlist of everything in `RMB_Music_Output` with index, length, Play, Download, Load Patch and Delete |

Keyboard: `Space` pause/resume, `X` play, `V` stop, `Z` previous, `B` next.

### Every control and the node it drives

| Control | Workflow node / input |
|---|---|
| Style, BPM, key, meter, voice type, lyric language, vocal mode → composed **CAPTION OUT** (shown live) | `#2 Caption` (PrimitiveStringMultiline) → ABC + Encoder `caption` |
| Lyrics (sent empty in Instrumental mode, which the model treats as `[Instrumental]`) | `#3 Lyrics` → ABC + Encoder `lyrics` |
| LOCK TO PLAN (off by default) | `plan_mode = use supplied plan` with a YAML plan (`bpm`, `caption`, `keyscale`, `language`, `timesignature`) on `#6`, or on `#7` when the score node is off |
| Max duration (15–600 s) | `#4 Duration` (PrimitiveFloat). It is a ceiling; the encoder decides the real length |
| Seed (lock / randomize) | `#5 SeedNode` → ABC, Encoder and KSampler |
| Variations 1–4 | One queued render per variation with seed, seed+1, … (different songs) |
| Steps, CFG, Sampler, Scheduler | `#10 KSampler` (sampler / scheduler lists are read live from ComfyUI) |
| Structure: score first / auto score / no score | `#6 AceMusicFlashGenerateABC` wired in, or removed with `#7 use_abc` true / false |
| Music temp, Music top-p, Score temp | `#7 music_temperature`, `music_top_p`, `abc_temperature` (and `#6 abc_temperature`) |
| Format | `#13 SaveAudioAdvanced`: mp3 (V0 / 320k), flac, opus. **WAV** is rendered as FLAC and converted to 24-bit WAV with ffmpeg by the server |
| Checkpoint (read-only) | `#1 CheckpointLoaderSimple` |

**What the model can't do from ComfyUI**, so the deck doesn't offer it: reference audio or cover, repaint or retake of a section, stems, voice cloning. Batch size on `EmptyAceMusicFlashLatentAudio` is left at 1, because a batch shares one set of music tokens and only changes how the waveform is rendered, not the song itself. Variations are real separate songs.

### AI lyric assistant (optional)

Open the drawer in Rack 02, paste a [Gemini API key](https://aistudio.google.com/apikey), choose *Draft*, *Refine* or *Translate TH ⇄ EN*, then *Replace* or *Append*.
The key is kept only in your browser's `localStorage` and is sent straight to `generativelanguage.googleapis.com`; the Colab server never sees it.
The default model is `gemini-3.6-flash`; press **LIST MODELS** to pick any model your key can use.

```
GitHub (code/UI) ──git pull──▶ Colab GPU runtime ──▶ cloudflared ──▶ your phone / browser
                                 ├─ ComfyUI  (127.0.0.1:8188, API only)
                                 └─ server.py (FastAPI :8000, serves web_ui + /ws relay)
Google Drive ◀── model (once) + every generated song (.mp3/.flac/.opus + .json settings)
```

## Quick start

1. Push this repo to GitHub (or fork it). If you rename it, change `GITHUB_REPO` in cell 1 of the notebook and the badge link above.
2. Click **Open in Colab**, then `Runtime → Change runtime type → GPU`.
3. `Runtime → Run all`. Allow Google Drive access when asked.
4. The first run downloads the 6.92 GB checkpoint to Drive (about 3–8 minutes). Later runs skip this.
5. Open the **trycloudflare.com** link printed by cell 6 and make music.

> **Private repo?** Colab can't clone a private repo anonymously. Either make the repo public, or set
> `GITHUB_REPO` to `https://<token>@github.com/<you>/rmb-music-colab.git` using a fine-grained read-only token
> (better: store it in Colab Secrets and build the URL in cell 1).

## Google Drive layout

| Path | Contents |
|---|---|
| `MyDrive/ComfyUI/RMB_Music_Source/ace_music_v1_flash_int8_convrot.safetensors` | The model (6.92 GB, downloaded once, symlinked into `ComfyUI/models/checkpoints/`) |
| `MyDrive/ComfyUI/RMB_Music_Output/` | Each song as `YYYYMMDD-HHMMSS_<title>_<seed>.<mp3/flac/opus/wav>` plus a `.json` with caption, lyrics, seed, length and the full console patch (used by *Load Patch*) |
| `MyDrive/ComfyUI/RMB_Music_Output/.trash/` | Songs you delete in the studio (empty it yourself in Drive) |

## Model facts (checked 2026-12-13)

| | |
|---|---|
| Original model | [ACE-Music/ACE-Music-V1-Flash](https://huggingface.co/ACE-Music/ACE-Music-V1-Flash) (Qwen3.5-2B based looped transformer, ACE Music v1 Flash Community License) |
| ComfyUI checkpoint | [Comfy-Org/ACE-Music-V1-Flash](https://huggingface.co/Comfy-Org/ACE-Music-V1-Flash) → `checkpoints/ace_music_v1_flash_int8_convrot.safetensors` (6.92 GB, single file: model + text encoder + VAE) |
| ComfyUI version | Needs a build from **2026-12-11 or newer** (the notebook always pulls `master`) |
| Speed | About 15 s of compute per 31 s of audio on a fast GPU; a T4 is several times slower |
| VRAM | ~8 GB minimum. T4 (16 GB) works; long songs are safer on L4/A100 |

## The workflow

`workflows/ace_music_flash_api.json` is the API-format version of Comfy-Org's official template
[`audio_ace_music_flash.json`](https://github.com/Comfy-Org/workflow_templates/blob/main/templates/audio_ace_music_flash.json)
(the mediafire copy in the original spec was not used). Node names were checked against ComfyUI's `comfy_extras/nodes_ace.py`:

```
CheckpointLoaderSimple ─┬─ CLIP ─▶ AceMusicFlashGenerateABC (score + plan) ─┐
PrimitiveStringMultiline (Caption, Lyrics), PrimitiveFloat (Duration), SeedNode ─▶ TextEncodeAceMusicFlash
                         │                                                    ├─ CONDITIONING ─▶ KSampler (ab3 / simple, 15 steps, CFG 1)
                         │                                                    │   └─ ConditioningZeroOut ─▶ negative
                         │                                                    └─ seconds ─▶ EmptyAceMusicFlashLatentAudio ─▶ latent
                         └─ VAE ─▶ VAEDecodeAudio ─▶ SaveAudioAdvanced (mp3 V0 / flac / opus)
```

`server.py` finds nodes by their `_meta.title` (falling back to the ids above), so you can replace the JSON with your own
export from ComfyUI (*Workflow → Export (API)*) as long as you keep those titles.

**Song structure** (Advanced settings):

| Option | What happens |
|---|---|
| Score first (default, official template) | `AceMusicFlashGenerateABC` writes an ABC score + plan, wired into the encoder. Best structure. |
| Auto score | ABC node removed, encoder writes its own score (`use_abc = true`). |
| No score | ABC node removed, no score. Fastest, uses least VRAM. |

## Writing good prompts

- **Style & sound (caption)** describes the sound, not the words: genre, BPM, key, instruments, voice, mix. It must not be empty.
- If the lyrics are not English, name the language in the caption, e.g. `Thai-language vocals`.
- **Lyrics**: put section tags on their own line. Caption + lyrics must be at most 4096 characters.
- **Max duration** is a ceiling; the model decides the real length (up to that value).
- Same seed + same settings = same song. Use 🎲 or `-1` for variety.

Example (Thai):

```
Caption: Modern Thai pop ballad, 78 BPM, warm piano, soft strings, gentle drums, emotional female vocal, Thai-language vocals
Lyrics:
[Verse]
คืนที่ฟ้ามีแต่ดาว ฉันยังคิดถึงเธอ
[Chorus]
ขอแค่เธออยู่ตรงนี้ ไม่ต้องมีคำสัญญา
```

## API (server.py)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | ComfyUI reachable? checkpoint visible? GPU info |
| POST | `/api/generate` | `{caption, lyrics, instrumental, title, duration, seed, steps, cfg, sampler_name, scheduler, score_mode, music_temperature, music_top_p, abc_temperature, lock_plan, bpm, keyscale, timesignature, language, variations, format, quality, ui, client_id}` → `{jobs: [...]}` |
| GET | `/api/options` | KSampler sampler / scheduler names from the running ComfyUI |
| GET | `/api/stats` | GPU / VRAM telemetry |
| GET | `/api/jobs`, `/api/jobs/{prompt_id}` | Job status (`queued → running → saving → done / error / cancelled`) |
| DELETE | `/api/jobs/{prompt_id}` | Remove from queue or interrupt |
| POST | `/api/interrupt` | Stop whatever is running |
| GET | `/api/queue` | Raw ComfyUI queue |
| GET | `/api/library` | Tracks in the Drive output folder |
| GET | `/api/library/{name}/audio[?download=true]` | Stream / download a track |
| PATCH / DELETE | `/api/library/{name}` | Rename (`{"title": ...}`) / move to `.trash` |
| WS | `/ws?clientId=...` | Relay of ComfyUI's websocket (progress events) |

Songs are copied to Drive by the server itself, so they are saved even if you close the browser mid-generation.

Environment variables: `COMFY_URL`, `RMB_OUTPUT_DIR`, `RMB_WORKFLOW`, `RMB_CHECKPOINT`, `RMB_POLL_SECONDS`, `RMB_JOB_TIMEOUT`, `RMB_HOST`, `RMB_PORT`.

## Run locally (own GPU)

```bash
# ComfyUI already running on :8188 with the checkpoint in models/checkpoints/
pip install -r requirements.txt
COMFY_URL=http://127.0.0.1:8188 RMB_OUTPUT_DIR=./outputs python server.py
# open http://127.0.0.1:8000
```

## Troubleshooting

| Problem | Fix |
|---|---|
| Status pill says **ComfyUI offline** | Check `/content/logs/comfyui.log`; re-run cell 6. |
| **Checkpoint missing** | Re-run cell 5. The Drive file must be ~6.92 GB; delete a partial file and retry. |
| `Value not in list` / unknown node `TextEncodeAceMusicFlash` | ComfyUI is too old. Keep `COMFYUI_BRANCH = master` and re-run cell 4. |
| CUDA out of memory | Shorter max duration, *No score* mode, or a bigger GPU (L4/A100). |
| Link stopped working | Colab runtime disconnected or tunnel restarted; re-run cell 6 for a new link. |
| Download from Hugging Face is slow / 429 | Add `HF_TOKEN` in Colab Secrets (🔑). |
| `git clone` fails | Repo is private: see the *Private repo?* note above. |

The ComfyUI ACE Music Flash graph cannot do reference audio, cover, repaint, stems or voice cloning; those exist only in the standalone `acemusic` app.

## Files

```
rmb-music-colab/
├── .gitignore
├── requirements.txt
├── ace_music_studio.ipynb        # Colab launcher: Drive mount, git sync, ComfyUI, model, server, tunnel
├── server.py                     # FastAPI bridge
├── web_ui/ index.html styles.css app.js
├── workflows/ace_music_flash_api.json
└── README.md
```
