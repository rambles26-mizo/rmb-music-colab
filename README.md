# 🎵 ACE Music Flash Studio (rmb-music-colab)

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/rambles26-mizo/rmb-music-colab/blob/main/ace_music_studio.ipynb)

Make full songs with **ACE Music V1 Flash** in **ComfyUI** on **Google Colab**, from a simple dark-mode web studio.
Code lives on GitHub, the model and your songs live on Google Drive.

สร้างเพลงด้วย ACE Music V1 Flash ผ่าน ComfyUI บน Colab โดยใช้หน้าเว็บที่ใช้งานง่าย (มีภาษาไทย) โมเดลและเพลงที่สร้างจะเก็บไว้ใน Google Drive

- Vocal + lyrics **or** instrumental / BGM, 15 s to 10 min per song, 48 kHz stereo, 30+ languages including Thai
- A minimal **Dark Neon Punk** studio (or a Light theme) in Thai / English, two columns on desktop and one on a phone

## The studio

The page has three zones.

| Zone | What it does |
|---|---|
| **Top bar (HUD)** | `RMB // ACE MUSIC FLASH`, **Studio / Dashboard** tabs, a status pill (READY, RENDERING 42 %, QUEUED, OFFLINE or NO MODEL), four status lights (**Drive · ComfyUI · Gemini · GPU**, hover for details), the live **throughput ticker**, the **⚡ CU** badge, the **TH / EN** switch, the **Glass / Punk / Light** theme switch and the **Monitor & Log** button. Language, theme and the open view are remembered. |
| **Song Builder** (left) | Vocal + Lyrics / Instrumental switch (Instrumental really disables the lyric box and tags, and sends no lyrics), style box with genre presets, one row for BPM, Key, Voice, Language and **Lock to plan**, a live preview of the caption, the lyric editor with `[Intro] [Verse] [Pre-Chorus] [Chorus] [Bridge] [Outro]` tag chips, the collapsible **Gemini AI Composer**, duration chips 30 / 60 / 120 / 180 s or **Custom** (15–600 s), Variations 1–4, a collapsed **Advanced** panel (seed, keep seed, steps, CFG, sampler, scheduler, structure, meter, format, temperatures, reset to official defaults) and the **GENERATE TRACK** button. |
| **Turntable deck** (right) | A neon vinyl that spins while playing, keeps its angle on pause, returns to 0° on stop and pulses with the bass. The centre label shows the title and BPM. During a render, a progress ring around the disc shows the live step percentage. Below it are real-time EQ bars from the Web Audio `AnalyserNode` (cyan to magenta, 60 fps), a seekable waveform (click or drag), play / pause / stop / previous / next, loop (off, all, one), volume and speed. Variations from one Generate press appear as **v1 v2 …** chips that switch track and keep the playhead, for quick A/B. |
| **Tabs** (right) | **Generated Tracks**: Play, Download, **Reuse prompt & seed** (puts the exact settings and seed back into the Song Builder), 🎬 **Send to Video Studio** and Delete (tap twice). **Queue**: every render with its stage, a progress bar, Cancel, Play and Reuse, plus *Stop current render*. **Shared Drive Media**: audio, video and images from `RMB_Music_Output` and `RMB_Video_Source`, with a preview. |
| **Monitor & Live Log** drawer | GPU and VRAM, system RAM and load, Google Drive free space and Colab disk, ComfyUI and PyTorch versions, queue. Below that is a live log of the studio, ComfyUI's own log (tracebacks included) and websocket events, with filters, Auto-scroll, Copy and Clear. Open it from the pill or the button; close it with Esc. |

Colours have one meaning each: magenta for actions and active toggles, cyan for BPM / key / duration badges, the active track and the EQ, lime for READY, success and Send to Video Studio, and amber for rendering, queue and warnings.

Audio is streamed by the studio server itself, from the same origin as the page, with Range support. That is why the analyser can read it without CORS and seeking works.

Keyboard: `Space` play / pause, `Ctrl/⌘ + Enter` generate (anywhere in the Song Builder), `Esc` closes the monitor.

**Presets:** 19 built-in chips, filtered by a compact category bar (All · Pop & Folk · Rock & Metal · Electronic · Hip-Hop & R&B · Asian · Instrumental; the choice is remembered). Each one sets the style prompt, BPM, key, voice and language; none names an artist.

| Preset | BPM | Key | Voice / language |
|---|---|---|---|
| Thai Pop-Rock · Anime Rock Ballad · Anime J-Pop Rock (168, E major) · Synthwave · 1990s EDM 140 · Punk Rock · Japanese Anime BGM · Lo-Fi Chill · Cinematic Trailer | | | (original set) |
| Nu-Metal | 102 | D minor | male · EN |
| Heavy Metal | 145 | E minor | male · EN |
| K-Pop Dance | 124 | A minor | female · KO |
| Japanese City Pop | 112 | B♭ major | female · JA |
| Modern Luk Thung | 120 | G major | female · TH |
| Neo-Soul R&B | 88 | E♭ major | female · EN |
| Trap / Hip-Hop | 140 | F♯ minor | male · EN |
| Liquid Drum & Bass | 174 | C minor | female · EN |
| Acoustic Folk Ballad | 92 | G major | male · EN |
| Ambient Piano | 70 | D major | instrumental |

Your own presets sit after them: **+ Save preset** stores style, BPM, key, meter, voice, language, mode and Lock-to-plan in this browser; × deletes one.

**Favorites:** ☆ on a track stars it (amber ★). **All | ★ Favorites (N)** next to search shows only starred tracks. Stars are stored on Drive in `RMB_Music_Output/.favorites.json`, so they survive Colab restarts and show up in any browser.

**Mastering** (Advanced): *Clean ending* (on by default) trims the silent tail (below −45 dB, keeping 0.6 s of natural decay) and fades the last 1.5 s; *Loudness normalize* runs ffmpeg `loudnorm` to −14 LUFS / −1 dBTP. Both run once on disk after the render, in the same pass as the FLAC → WAV conversion.

### Top HUD, shared CU ledger and Dashboard

**Theme.** *Glass* (the default) is a dark, minimal glassmorphism look: frosted, translucent cards over a quiet aurora background. Blur is only used on the sticky header, popovers and the drawer, so it stays cheap to draw. *Punk* (the earlier Dark Neon Punk) and *Light* are still in the switch.

**Status lights.** Lime means OK, cyan blinking means working, amber means slow or checking, red means down, and grey means not set up.

| Light | Source |
|---|---|
| Drive | the server checks `MyDrive/ComfyUI` every 10 s (mounted, answering, writable, latency) |
| ComfyUI | ComfyUI's `/system_stats` on the server side |
| Gemini | the composer's key check (the key stays in your browser; the server never sees it) |
| GPU | `nvidia-smi` model (T4 / L4 / A100); the tooltip shows load %, VRAM and temperature (sampled every 3 s); amber above 92 % VRAM |

**Live ticker.** It updates every 150 ms with tabular digits, so the numbers don't jitter.
- While a song renders it shows the real token / step rate from ComfyUI's progress events with the job clock, e.g. `⚡ 2.40 it/s · 00:08.6`.
- While saving to Drive or downloading it shows real disk + network throughput, e.g. `⇅ 16.2 MB/s`, with blinking ▲▼ arrows. This is sampled once a second from `/proc` and eased between samples.
- Otherwise it rests dimmed at `0.0 KB/s`.

**Shared CU ledger.** It is the same file as in [rmb-video-colab](https://github.com/rambles26-mizo/rmb-video-colab): `MyDrive/ComfyUI/colab_cu_ledger.json`, created at **387.08 CU** if it is missing.
- `cu_ledger.py` is a byte-for-byte copy of `rmb-video-colab/studio/cu_ledger.py`, so the JSON fields always match.
- This studio writes as project **"Ace Music Flash"** and the video studio as **"ComfyUI"**.
- Every 60 s the server charges the time the Colab VM has been up at the GPU's rate: **T4 1.2, L4 1.8, A100 6.0 CU/h** (CPU 0.08; the rates live in the file's `rates`).
- Writes are atomic (temp file + `os.replace`) under a `.lock` file. Restarting the studio, or running both studios on one VM, never charges the same time twice, because the session key is the VM's `boot_id`.
- Colab has no API for the real balance, so this is an estimate. The badge shows the balance with the estimated rate next to it (e.g. `⚡ 387.08 CU | ~1.2/hr` on a T4). Click it to set the number shown on Colab → Resources, or press **+200 CU** for a new billing cycle. Below 20 CU the studio reminds you once, with the hours left on a T4.
- While a song renders, a small blinking dot appears on the tab you are not looking at (Studio or Dashboard).

**Dashboard** (tab, or `Alt + D`):
- A hero with the remaining CU, live runway for T4 and L4, and a diagram of both studios feeding the one shared pool. A line moves while that project is running.
- A health matrix for Drive, ComfyUI, Gemini and GPU. GPU load, VRAM, RAM and Colab disk meters have sparklines (last 12 minutes, one sample every 5 s, kept by the server so they survive a page reload). There is also a Drive meter and a **Free GPU / RAM** button.
- **Session Burn**: CU used since this Colab runtime started, burn rate per hour and per minute, uptime, time left, **Adjust balance**, **+200 CU** and a link to [colab.research.google.com](https://colab.research.google.com).
- A rounded donut of CU used by Ace Music Flash vs ComfyUI.
- Rounded bars of CU per day for the last 7 days (Asia/Bangkok days; hover a day for its numbers, or open *Show as table*).

### RAM / VRAM safety on T4 and L4

The studio does three things on its own:
- **Out-of-memory recovery.** When a render fails with CUDA out of memory, the studio asks ComfyUI to unload the model and clear its cache before the next job, so the following renders don't fail the same way. The error in the queue tells you what happened and suggests a shorter duration or one variation at a time.
- **RAM guard.** When host RAM passes 90 % while nothing is rendering, the studio asks ComfyUI to drop its node cache. The model stays loaded, at most once every 5 minutes, and ComfyUI only acts between jobs. The page tells you once.
- **Idle free.** After 15 idle minutes (`RMB_IDLE_FREE`) the model is unloaded as before.

### Natural endings (why songs stopped at exactly 1:00 or 2:00)

In ComfyUI's ACE Music Flash encoder (`comfy/text_encoders/ace_music_flash.py`) the music language model may write at most `floor(duration × 25)` audio codes, and the plan it follows says `duration: <your value>`. The model therefore aims at the full length, and if its arrangement runs a little long it is cut mid-bar at the ceiling. The real song length is whatever the encoder produced (`seconds` → `#8`), so a ceiling cut is the abrupt ending you heard.

**Natural ending buffer (+15 s)** (Advanced, on by default, Vocal + Lyrics only) fixes it when the song is sent, without touching your editor:

* `#4 Duration` gets your value + 15 s (max 600), so the music stage has room to finish the last chorus and play an outro. A song set to 60 s can therefore come out up to ~75 s; the clean-ending trim removes any silence after the music resolves.
* If the lyrics don't already end with `[Outro]`, an empty `[Outro]` section is appended to `#3`. An empty section is played, not sung. Text in parentheses was left out on purpose: the model can sing it as backing vocals.
* `clean resolved ending` is appended to the caption in `#2`.

Your own duration, caption and lyrics are what *Reuse prompt & seed* restores; the `.json` also records `sent_duration` and `auto_outro`.

### Render status

While a song renders, a panel under the turntable shows the real pipeline of the workflow, the ring around the disc shows overall progress, and the status pill and the browser tab title show it too (handy when the tab is in the background; a soft chime plays when a background render finishes).

| Stage | Nodes | What you see |
|---|---|---|
| 1/6 Loading model into GPU | `#1` CheckpointLoaderSimple | only slow the first time |
| 2/6 Writing score & plan | `#6` AceMusicFlashGenerateABC | token count (the node allows up to 8192 tokens but stops when the score is done, so a percentage would be misleading). Marked *skipped* in *Auto score* / *No score* |
| 3/6 Composing music tokens | `#7` ACE Music Flash Generate Music | tokens done / total |
| 4/6 Generating audio | `#8`–`#10` latent + KSampler | step X / Y |
| 5/6 Decoding waveform | `#11` VAEDecodeAudio | |
| 6/6 Mastering & saving to Drive | `#13` SaveAudioAdvanced + studio (download, ffmpeg, waveform overview, `.json`) | |

It also shows elapsed time, an ETA (from progress, or from your last renders before progress is meaningful), which variation is rendering (`2 of 3`), and live system RAM and GPU VRAM.

### Performance and memory

* **Browser:** ComfyUI reports language-model progress once per token. The studio server passes at most about 5 progress updates per node per second, the page repaints the queue and status at most 4 times per second, the live log keeps 200 lines on screen (1000 for Copy), and the turntable/EQ animation runs only while audio plays or a render is active, and never in a hidden tab. Waveforms come from the server (`/peaks`), so the browser no longer downloads and decodes whole songs.
* **Colab RAM / VRAM:** cell 1 has `MEMORY_MODE`. *auto* picks *t4-safe* on VMs with less than 20 GB RAM: `--cache-ram 4 --disable-pinned-memory` (keep 4 GB headroom, no page-locked copy of the model). *low-ram* uses `--cache-none --disable-pinned-memory`. The model stays loaded across the variations of one batch on purpose, because reloading 6.9 GB for every variation is what spikes RAM. After `IDLE_FREE_MINUTES` (15) with an empty queue, the studio asks ComfyUI (`POST /free`) to unload the model and clear its cache; *Free GPU & RAM now* in the Monitor drawer does it immediately. Downloads from ComfyUI and all ffmpeg work stream on disk.

### Every control and the node it drives

| Control | Workflow node / input |
|---|---|
| Style, BPM, key, meter, voice type, lyric language, vocal mode → composed caption (preview under *Caption sent to ComfyUI*) | `#2 Caption` (PrimitiveStringMultiline) → ABC + Encoder `caption` |
| Lyrics (sent empty in Instrumental mode, which the model treats as `[Instrumental]`) | `#3 Lyrics` → ABC + Encoder `lyrics` |
| Lock to plan (off by default) | `plan_mode = use supplied plan` with a YAML plan (`bpm`, `caption`, `keyscale`, `language`, `timesignature`) on `#6`, or on `#7` when the score node is off |
| Max duration (15–600 s) | `#4 Duration` (PrimitiveFloat). It is a ceiling; the encoder decides the real length |
| Seed (Keep seed / 🎲) | `#5 SeedNode` → ABC, Encoder and KSampler |
| Variations 1–4 | One queued render per variation with seed, seed+1, … (different songs) |
| Steps, CFG, Sampler, Scheduler | `#10 KSampler` (sampler / scheduler lists are read live from ComfyUI) |
| Structure: score first / auto score / no score | `#6 AceMusicFlashGenerateABC` wired in, or removed with `#7 use_abc` true / false |
| Music temp, Music top-p, Score temp | `#7 music_temperature`, `music_top_p`, `abc_temperature` (and `#6 abc_temperature`) |
| Format | `#13 SaveAudioAdvanced`: mp3 (V0 / 320k), flac, opus. **WAV** is rendered as FLAC and converted to 24-bit WAV with ffmpeg by the server |
| Checkpoint (read-only) | `#1 CheckpointLoaderSimple` |

**What the model can't do from ComfyUI**, so the studio doesn't offer it: reference audio or cover, repaint or retake of a section, stems, voice cloning. (See *Audio-to-audio: what's possible* below.) Batch size on `EmptyAceMusicFlashLatentAudio` is left at 1, because a batch shares one set of music tokens and only changes how the waveform is rendered, not the song itself. Variations are real separate songs.

### AI Composer (Gemini, optional)

The **Gemini AI Composer**, under the lyric editor, runs entirely in your browser: the Colab server never sees your key or prompts.
Paste a [Google AI Studio API key](https://aistudio.google.com/apikey) (kept in `localStorage`), pick a model, then choose a mode:

| Mode | What it does |
|---|---|
| **A · Idea / reference → Full Track** | Optionally paste a **reference**: an artist, a song title or a **YouTube link**. Gemini acts as a style and structure translator: it works out the reference's genre, era, vocal timbre, signature instruments, energy arc, BPM, key and section order, writes them as descriptive tags, and writes **original** lyrics in that structure (never the reference's lyrics, title or names; names it identifies are also stripped from the caption in the browser). A YouTube link (public videos only) is sent to Gemini as a video part (`file_data.file_uri`), so Gemini actually listens to it; Google's free tier allows 8 hours of YouTube video per day. A name or title is matched from Gemini's own knowledge, and the result says which of the two happened (🎧 / 🧠). Then type a concept in Thai or English (e.g. `เพลงร็อกอกหัก จังหวะหนักแน่น ร้องคลีน ไม่ว้าก`), or leave it empty with a reference. Gemini returns JSON with `caption` (English style / instrument / vocal tags), `lyrics` (tagged sections), `bpm`, `key`, `duration`, plus `title`, `language`, `voice`. Every field is loaded into the Song Builder; tick **Generate right after** to queue the song straight away. **Undo** restores the previous song. |
| **B · Polish Lyrics** | Sends the lyrics in the editor (with the style and BPM for context) and gets back a version with balanced syllable counts, better rhyme and correct section tags. You see a preview first, then **Use polished lyrics**. |

**Status pill:** the composer header (and a small *Gemini* light in the top bar) shows **● Gemini Online** (lime), **● Checking…** (amber), **● Invalid key** or **● Offline** (red) and **● No API key** (grey). The key is checked on page load, 0.7 s after you paste or edit it, on **List**, and when the network comes back, with `GET /v1beta/models`. That call costs no tokens. The key is sent in the `x-goog-api-key` header rather than in the URL, so it never appears in URLs or history.

It calls `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with `responseMimeType: application/json` and a response schema.
The default model is `gemini-2.5-flash`. Google now serves 2.5 models only to accounts that already used them, so if your key gets "not found", the composer retries once with `gemini-3.8-flash` and tells you. **List** shows every model your key can use.

## RMB ecosystem: shared with rmb-video-colab

Both studios use `MyDrive/ComfyUI/` as the base folder and the same ComfyUI install at `/content/ComfyUI`:

```
MyDrive/ComfyUI/
├── RMB_Music_Source/    ← ACE Music checkpoint (this repo)
├── RMB_Music_Output/    ← songs + .json patches (this repo)
└── RMB_Video_Source/    ← rmb-video-colab WORK_DIR (models/, refmods/, workflows/, outputs/)
    └── refmods/
        ├── from_image/  ← rmb-image-colab
        └── from_music/  ← 🎬 "Send to Video Studio" puts songs here (<stem>.wav|.flac + <stem>.json)
```

- **Send to Video Studio** follows rmb-video-colab's `docs/MUSIC_HANDOFF.md` (`music_handoff.py`):
  - FLAC / WAV are copied as they are; MP3 / Opus are converted to 48 kHz WAV (ffmpeg). If the conversion fails nothing is exported.
  - Next to the audio goes `<stem>.json` with `title`, `bpm` (from the Song Builder, otherwise estimated from the audio, `bpm_source` says which), `duration_s`, `key`, `style_prompt`, `lyrics_language`, `genre`, `seed` and the rest of the patch (without the waveform peaks). Video Studio shows them in its `@` menu.
  - Both files are written as `*.part` and renamed when complete (`.json` first, audio last), so Studio never lists a half-written song; on an error the `.part` files are removed.
  - Nothing is overwritten: the same audio already in `from_music/` is reported as already sent; a different file with the same name gets `_2`, `_3`, … File names keep `A–Z a–z 0–9 _ -` and Thai, spaces become `_`, at most 80 characters.
  - The old `RMB_Video_Source/audio/` is no longer written; Video Studio copies anything left there into `from_music/` when it opens.
- Cell 4 reuses `/content/ComfyUI` with `git pull` when it already exists (custom nodes and models are left alone).
- Cell 6 reuses a ComfyUI that is already running on port 8188 (`REUSE_RUNNING_COMFYUI`), and on re-run stops only the processes this notebook started, so it never kills the video studio (port 7860) or its tunnel.

## 🎬 Send a song to RMB AutoFlow

Every library row (V1 / V2 of a batch) and the now-playing card have a **🎬 AutoFlow** button ("ส่งเพลงเข้า AutoFlow").
It opens a small dialog (aspect 16:9 / 9:16, who writes the storyboard, upscale recipe, optional MV idea, lyric subtitles) and then:

1. copies the master audio into `/RMB_AutoFlow/00_Inbox/{ticket_id}_master.wav|mp3` (FLAC / Opus are converted to 48 kHz WAV),
   writes `{ticket_id}_song.json` (lyrics, style_prompt, bpm, duration_s, key, seed) and `{ticket_id}_lyrics.txt`, each as `.part` then renamed;
2. creates the `inbox_ticket` through the State Broker (`put_ticket`, signed with `RMB_BROKER_SECRET`, idempotency key `ticket:{ticket_id}`);
3. if the Broker can't be reached, writes the ticket file itself into `00_Inbox/` so n8n still picks it up.

n8n waits until the files have synced to Drive before it starts the MV project. A song that was already sent asks once before
creating a second project. Colab Secrets: `RMB_BROKER_URL`, `RMB_BROKER_TOKEN` (= `TOKEN_COLAB_MUSIC`, which can only create
music tickets), `RMB_BROKER_SECRET`. Without them the button still works through the inbox-file fallback.

`POST /api/library/{name}/send-to-autoflow` `{aspect, storyboard_by, upscale_recipe, brief, subtitles, force}` · `GET /api/autoflow`

## Google Drive layout

| Path | Contents |
|---|---|
| `MyDrive/ComfyUI/RMB_Music_Source/ace_music_v1_flash_int8_convrot.safetensors` | The model (6.92 GB, downloaded once, symlinked into `ComfyUI/models/checkpoints/`) |
| `MyDrive/ComfyUI/RMB_Music_Output/` | Each song as `YYYYMMDD-HHMMSS_<title>_<seed>.<mp3/flac/opus/wav>` plus a `.json` with caption, lyrics, seed, length and the full Song Builder state (used by *Reuse prompt & seed*) |
| `MyDrive/ComfyUI/RMB_Music_Output/.favorites.json` | Starred track file names (`{"favorites": [...]}`) |
| `MyDrive/ComfyUI/colab_cu_ledger.json` | Shared Colab CU ledger used by this studio and rmb-video-colab (balance, rates, per-project totals, daily totals, sessions, events) |
| `MyDrive/ComfyUI/RMB_Music_Output/.trash/` | Songs you delete in the studio (empty it yourself in Drive) |

## Audio-to-audio: what's possible (checked in ComfyUI's source, 2026-12-13)

The workflow uses core ComfyUI nodes only (no custom ACE node pack), so this is what core ComfyUI offers for ACE Music Flash today:

* **No reference / cover input in the Flash encoder.** `TextEncodeAceMusicFlash` builds its prompt with a fixed `# Reference\nnone` line; there is no audio input. `Set Reference Audio` (`ReferenceTimbreAudio`) exists, but it is marked experimental and written for ACE-Step 1.5, a different model.
* **SDEdit-style remix is possible in a separate graph.** `LoadAudio → VAEEncodeAudio` (VAE from `#1`) could replace `#8 EmptyAceMusicFlashLatentAudio` as `#10 KSampler`'s `latent_image`, with `denoise` around 0.3–0.6. The latent must have exactly the length of the generated music codes (`#7` seconds × 25 frames), so the reference has to be trimmed or padded to that length first. Song structure, melody and lyrics still come from the language-model codes; the reference only steers texture and mix.
* **How to add it without slowing text-to-music:** a second workflow file (e.g. `workflows/ace_music_flash_remix_api.json`) and a separate *Remix from audio* action that selects it, so the default graph and its speed stay as they are. Not built yet, because it can't be tested here without a GPU and it isn't true reference conditioning.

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
| GET | `/api/library` (alias `/api/tracks`) | Tracks in the Drive output folder, each with `"favorite": true/false` |
| POST | `/api/tracks/favorite` | `{"filename": "...", "favorite": true}` stars / unstars a track (saved in `.favorites.json`) |
| GET | `/api/library/{name}/audio[?download=true]` | Stream / download a track (Range requests supported) |
| GET | `/api/library/{name}/peaks` | 600-point waveform overview (computed once with ffmpeg, cached in the `.json`) |
| POST | `/api/free` | Ask ComfyUI to free its cache and unload the model when idle (`{"unload": false}` keeps the model) |
| PATCH / DELETE | `/api/library/{name}` | Rename (`{"title": ...}`) / move to `.trash` |
| GET | `/api/hud` | Small payload for the top HUD: disk / network throughput, Drive and ComfyUI health, GPU name / load / VRAM / temperature, RAM pressure, CU balance and rate |
| GET | `/api/cu` | Shared CU ledger summary: balance, rate, session, T4 / L4 / A100 runway, per-project totals, last 7 days |
| POST | `/api/cu` | `{"action": "set", "balance": 387.08}` or `{"action": "add", "amount": 200}` |
| WS | `/ws?clientId=...` | Relay of ComfyUI's websocket (progress events) |

Songs are copied to Drive by the server itself, so they are saved even if you close the browser mid-generation.

Also: `GET /api/stats` (GPU, RAM, Drive, disk, queue), `GET /api/logs/stream` (Server-Sent Events) and `GET /api/logs`, `POST /api/library/{name}/send-to-video`, `GET /api/media` and `GET /api/media/file?root=music|video&path=…`.

Environment variables: `COMFY_URL`, `RMB_DRIVE_ROOT`, `RMB_OUTPUT_DIR`, `RMB_VIDEO_DIR`, `RMB_DRIVE_MOUNT`, `RMB_WORKFLOW`, `RMB_CHECKPOINT`, `RMB_POLL_SECONDS`, `RMB_JOB_TIMEOUT`, `RMB_IDLE_FREE` (seconds, default 900, 0 = off), `RMB_CU_LEDGER` (default `<RMB_DRIVE_ROOT>/colab_cu_ledger.json`), `RMB_CU` (`0` turns CU tracking off, e.g. on your own GPU), `RMB_TZ` (default `Asia/Bangkok`), `RMB_HOST`, `RMB_PORT`.

## Run locally (own GPU)

```bash
# ComfyUI already running on :8188 with the checkpoint in models/checkpoints/
pip install -r requirements.txt
COMFY_URL=http://127.0.0.1:8188 RMB_OUTPUT_DIR=./outputs python server.py
# open http://127.0.0.1:8000
```

## Tests

```bash
python tests/test_cu_ledger.py
python tests/test_music_handoff.py      # Send to Video Studio → refmods/from_music (stdlib + ffmpeg)
python tests/test_autoflow_send.py     # needs fastapi + httpx; add RMB_AUTOFLOW_SCHEMAS=<rmb-video-colab>/docs/autoflow/schemas to check the ticket schema
```

## Troubleshooting

| Problem | Fix |
|---|---|
| Status pill says **ComfyUI offline** | Check `/content/logs/comfyui.log`; re-run cell 6. |
| **Checkpoint missing** | Re-run cell 5. The Drive file must be ~6.92 GB; delete a partial file and retry. |
| `Value not in list` / unknown node `TextEncodeAceMusicFlash` | ComfyUI is too old. Keep `COMFYUI_BRANCH = master` and re-run cell 4. |
| CUDA out of memory / Colab RAM crash | Set `MEMORY_MODE = "low-ram"` in cell 1, use a shorter max duration or *No score* mode, press *Free GPU & RAM now*, or use a bigger GPU (L4/A100). If ComfyUI was started by rmb-video-colab it keeps its own flags. |
| Browser shows "Page Unresponsive" during a render | Fixed: the server used to resend ComfyUI's whole 300-line log every second while a progress bar was updating, and the page rebuilt a 2,500-line log for each new line. Pull the latest code (re-run cells 3 and 6). |
| Link stopped working | Cell 6 keeps running and restarts a dropped tunnel (it prints the new link). If the runtime disconnected, re-run cell 6. |
| `Tunnel did not start` / no trycloudflare link | Cell 6 retries 3× over HTTP/2 (Colab often blocks QUIC) and prints the cloudflared log. trycloudflare.com can also be rate-limited; wait a minute and re-run. When the link can't be confirmed, cell 6 shows the studio **embedded in its output** through Colab's proxy. |
| `DNS_PROBE_FINISHED_NXDOMAIN` on the trycloudflare link | The link was opened before its DNS record existed, and the "not found" answer got cached. Cell 6 now shows the link only after public DNS (Cloudflare + Google) resolves it and `/healthz` answers through the tunnel 3 times, and it replaces a link that never comes up. If you still see it: wait 1–2 minutes, try a private window or mobile data. |
| Colab proxy link (`*.prod.colab.dev`) says `404 page not found` | Opening Colab's proxy in a new tab no longer works: its sign-in stays in the notebook frame (browser storage partitioning; Colab deprecated `serve_kernel_port_as_window`). Use the studio embedded in cell 6 (`SHOW_STUDIO_IN_CELL = True` in cell 1 to always show it). |
| UI loads but Drive / ComfyUI / GPU lights stay off, Monitor shows `—`, live log empty | Fixed: `app.js` crashed at start-up (the AutoFlow dialog came after the `<script>` tags), so nothing polled the server; and the library scan blocked the server. Now the status pill, the HUD tips and a red line in Monitor say exactly what failed (tunnel 502/530, timeout, ComfyUI down), and the live log switches to HTTP polling if a proxy buffers the event stream. Re-run cells 3 and 6. |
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
├── cu_ledger.py                  # shared Colab CU ledger (identical to rmb-video-colab/studio/cu_ledger.py)
├── music_handoff.py              # "Send to Video Studio" → RMB_Video_Source/refmods/from_music/
├── tests/test_cu_ledger.py       # python tests/test_cu_ledger.py
├── tests/test_music_handoff.py   # python tests/test_music_handoff.py
├── web_ui/ index.html styles.css app.js hud.js   # hud.js = top HUD + Dashboard
├── workflows/ace_music_flash_api.json
└── README.md
```
