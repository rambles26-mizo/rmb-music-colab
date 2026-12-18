# BUILD STATUS

**Status:** 🟡 IN_REVIEW
**Task:** RMB Studio v3 · P7 Drive migration: `RMB_AutoFlow` renamed in place to `RMB_Studio`
**Branch:** `claude/project-thread-hiej7r` → PR into `main`
**Previous task:** RMB AutoFlow phase 4: [🎬 ส่งเพลงเข้า AutoFlow] button (🟢 merged)

## RMB Studio v3 · P7 Drive migration (this PR)
- [x] `autoflow_send.autoflow_root()`: `RMB_STUDIO_ROOT` → `RMB_AUTOFLOW_ROOT` → the renamed sibling (`RMB_Studio` / `RMB_AutoFlow`) → `MyDrive/RMB_Studio` → `MyDrive/RMB_AutoFlow`. An old env value that names `RMB_AutoFlow` still finds `RMB_Studio` after the rename; any other missing path stays as given, so the 503 hint is unchanged
- [x] `music_handoff.handoff_dir()`: songs keep going to `RMB_Video_Source/refmods/from_music/` while `refmods/` exists (the default). Only after rmb-video-colab `tools/migrate_layout.py --move-manual` moved it do they go to `RMB_Studio/00_Assets_Clone/from_music/`, the same file names, so Video Studio's @ menu is unchanged
- [x] Notebook cell 6 sets `RMB_AUTOFLOW_ROOT` and `RMB_STUDIO_ROOT` to whichever of `MyDrive/RMB_Studio` / `MyDrive/RMB_AutoFlow` exists
- [x] Manual mode unchanged: generation, library, Send to Video Studio and the CU ledger (still `MyDrive/ComfyUI/colab_cu_ledger.json`, moves in P8)
- Tests: `test_music_handoff.py` 35 passed (8 new P7 checks) · `test_autoflow_send.py` 21 passed · `test_cu_ledger.py` 14 passed

## RMB AutoFlow: send a song (merged)
- [x] `autoflow_send.py`: master audio (.wav / .mp3, others converted to 48 kHz WAV) + `_song.json` (lyrics, style_prompt, bpm, duration_s, key, seed) + `_lyrics.txt` into `/RMB_AutoFlow/00_Inbox/`, written as `.part` then renamed
- [x] `inbox_ticket` (mode mv, channel `rmb_music_button`, created_by `colab_music`) created through the State Broker `put_ticket`, HMAC-signed with `RMB_BROKER_SECRET`, idempotency key `ticket:{ticket_id}`; Broker unreachable → ticket file written into `00_Inbox/` instead
- [x] `autoflow_broker.py`: byte-for-byte copy of `rmb-video-colab/studio/autoflow_broker.py`
- [x] `POST /api/library/{name}/send-to-autoflow`, `GET /api/autoflow`; library rows show whether a song was sent; a second send asks first (409 → force)
- [x] UI: 🎬 AutoFlow button on every library row and on the now-playing card, dialog for aspect / storyboard by / upscale / MV idea / subtitles (Thai + English)
- [x] Notebook cell 6 passes `RMB_BROKER_URL / TOKEN / SECRET` from Colab Secrets (optional)
- [x] Manual mode unchanged: generation, library, Send to Video Studio and the HUD work as before
- [x] Broker side (`TOKEN_COLAB_MUSIC`, `song_meta`, n8n waits for the inbox files to sync) is in rmb-video-colab, branch `feat/rmb-autoflow`
- [x] Flexible start (Architecture Audit round): the ticket now says `entry_type: "song_first"` and `timing_mode: "beat_grid"`, so n8n starts from the song and locks shots to the beat grid without guessing from `mode` (fields are optional in the `inbox_ticket` schema; older tickets still work)

### Tests
- `python tests/test_autoflow_send.py` ALL OK (21), also with the inbox_ticket schema of rmb-video-colab
- `python tests/test_cu_ledger.py` passes (unchanged)

## How to update in Colab
1. Open `ace_music_studio.ipynb` in Colab. If the studio is running, stop **cell 6** (■).
2. Run **cell 3**, which pulls the latest code from GitHub.
3. Run **cell 6** again and open the new studio link.
4. In an already open studio tab, hard-refresh with **Ctrl + Shift + R** (⌘ + Shift + R on Mac).
5. On a fresh runtime, run cells **1 → 6** in order. The model stays on Drive, so this takes about a minute after the first time.

The CU ledger needs nothing extra. It uses `/content/drive/MyDrive/ComfyUI/colab_cu_ledger.json`, the same file as rmb-video-colab, and creates it at 387.08 CU if it is missing.

## What was built
### 1. Shared CU ledger (same as rmb-video-colab)
- [x] `cu_ledger.py` is a byte-for-byte copy of `rmb-video-colab/studio/cu_ledger.py`, so the JSON fields match everywhere.
- [x] GPU from `nvidia-smi` (T4 1.2 · L4 1.8 · A100 6.0 CU/hr). Deducts every 60 s with an atomic write and a lock file, as project `"Ace Music Flash"`. A restart never charges the same time twice.
- [x] `GET/POST /api/cu` (summary, set balance, +200 top-up) and `GET /api/hud`.

### 2. Top HUD (every page)
- [x] Studio / Dashboard tabs, with a blinking dot while a song renders
- [x] Drive · ComfyUI · Gemini · GPU lights with tooltips; GPU shows T4 / L4 with load %, VRAM and temperature
- [x] 150 ms tabular-digit ticker: `⚡ it/s · mm:ss.s` while rendering, `⇅ MB/s` while saving, with ▲▼ arrows; dim `0.0 KB/s` when idle
- [x] `⚡ 387.08 CU | ~1.2/hr` badge with a popover to set the balance, +200 CU and a Colab link

### 3. Full-page Dashboard
- [x] Hero: remaining CU large and centred, T4 / L4 runway, shared-pool diagram (Ace Music Flash ↔ pool ↔ ComfyUI)
- [x] Health matrix, GPU load / VRAM / RAM / Colab disk meters with 12-minute sparklines, Drive meter, Free GPU / RAM
- [x] Session Burn, Adjust balance, +200 CU, link to https://colab.research.google.com
- [x] Rounded donut (Ace Music Flash vs ComfyUI) and 7-day rounded bars with hover details and a table view
- [x] New default Glass theme (dark, minimal, frosted); Punk and Light kept

### 4. Own review: RAM / VRAM and UX
- [x] **OOM recovery:** a CUDA out-of-memory failure makes ComfyUI unload the model and clear its cache before the next job, so the next renders don't fail too. The error explains what to try.
- [x] **RAM guard:** host RAM ≥ 90 % while idle frees ComfyUI's node cache (the model stays loaded, 5-minute cooldown, between jobs only), and the page tells you once.
- [x] **Telemetry is cheap:** throughput comes from `/proc` (no new packages), `nvidia-smi` runs every 3 s, the Dashboard only draws while it is open, and polling pauses in background tabs.
- [x] **Low-CU reminder** below 20 CU with T4 hours left; `Alt + D` switches views; the open view survives a reload.
- [x] **Fix:** the ticker no longer shows a bogus it/s for a moment when a render starts.

## Tests
- `python tests/test_cu_ledger.py`: 14 checks pass (the same checks as rmb-video-colab).
- Browser test against stand-ins for ComfyUI, Drive and nvidia-smi:
  - status lights, tooltips, ticker during a render and idle, tab dot
  - CU set / +200, the Dashboard in EN / TH and in the three themes, and a 390 px phone layout
  - no console errors

## Notes
- Colab has no API for the real CU balance, so the ledger estimates it from VM uptime × GPU rate. Set it to match Colab → Resources from the badge.
- The Gemini light reflects the key saved in the browser for the AI Composer. The key never goes to the server.
