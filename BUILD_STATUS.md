# BUILD STATUS

**Status:** 🟢 MERGED (`main`) — Track List 2-row UI fix + Album Cover Art Studio (1024×1024 + Gemini AI) + Hub Remote Disconnect
**Task:** Redesign Generated Tracks cards to a clean 2-row layout (zero squished titles/badges), add 50×50 cover art thumbnails + vinyl cover display, and build Album Cover Studio (song-themed & general procedural art + optional Gemini AI image generation + `GET/POST /api/library/{name}/cover` saving `<stem>.cover.png` to Google Drive)
**Branch:** `feat/music-ui-layout-and-cover-art` → `main`
**Previous task:** Blank status UI / proxy fix (🟢 merged, PR #5 & #6) · P7 Drive migration (🟢 merged, PR #4)

## Blank status UI behind trycloudflare / Colab proxy (this round)
Causes (traced in code and reproduced):
- **Old code, fixed by PR #5:**
  - `app.js` crashed at start-up because the AutoFlow `<dialog>` came after the scripts. Boot never ran, so there was no HUD, no stats and no log, and `hud.js` quit too. Fixed with `defer`.
  - `/api/library` blocked the event loop while it read Drive and ran ffprobe.
  - The tunnel link was shown before its DNS existed, so browsers cached `NXDOMAIN`.
- **The Colab proxy `404 page not found` in a new tab comes from Colab, not this server:**
  - That is the plain-text Go 404 of Colab's proxy. FastAPI answers JSON.
  - The proxy's Google sign-in lives in the notebook frame, and storage partitioning keeps it out of other tabs.
  - Cell 6 embeds the studio with `serve_kernel_port_as_iframe` instead.
- **Why the symptoms can stay after a pull:**
  - Cells 1–6 run from the Colab copy of the notebook, not from the repo.
  - Cell 3 pulls new server and UI code, but an old copy still runs the old cell 6. That cell shows an unchecked tunnel link and a "Fallback (Colab proxy)" link that 404s.

Changes:
- [x] `app.js`: `credentials: "include"` on every studio API `fetch`, and `withCredentials` on the live-log `EventSource`. Gemini calls to Google stay without credentials, as CORS needs.
- [x] Notebook version stamp:
  - Cell 1 sets `NOTEBOOK_REV = "2026-12-19"`.
  - Cell 3 compares it with the notebook on GitHub after the pull and shows an orange "open it again from GitHub" note.
  - Cell 6 passes `RMB_NOTEBOOK_REV` to the server.
- [x] `server.py`:
  - `/api/ping`, `/healthz` and `/api/health` report `notebook_ok`.
  - An old or missing rev puts a warning in the live log at start.
  - The UI shows it as a red line in Monitor & Live Log plus a toast.
- [x] Checked again, already on main from PR #5:
  - page-relative API, WS and SSE URLs; `wss://` on https pages;
  - request timeouts with clear errors in Monitor;
  - SSE falls back to HTTP polling, and the HUD and stats poll over HTTP;
  - cell 6 waits for public DNS (DoH) and `/healthz` through the tunnel before showing the link.

### Tests
- `tests/test_server_proxy.py` ALL OK (16, 4 new).
- These existing tests still pass:

  | Test | Checks |
  |---|---|
  | `test_autoflow_send` | 21 |
  | `test_cu_ledger` | 14 |
  | `test_music_handoff` | 35 |

- Playwright, at 1440×900, against the real server with ComfyUI down:
  - The top bar shows Drive 🟢, ComfyUI / GPU 🔴, CU 387.08 and KB/s.
  - Monitor shows GPU / RAM / Drive / Engine values, a red banner and live log lines.
  - Without `RMB_NOTEBOOK_REV` the old-notebook warning shows. With it set, no warning shows.
  - No JS errors.
- Not yet tested on a real Colab L4.

## RMB Studio v3 · P7 Drive migration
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

- **2026-12-19 (Hub HW Telemetry):** Added lightweight 18-second live CPU/GPU/VRAM/RAM/Disk telemetry reporting (`event=telemetry` in `ace_music_studio.ipynb`) for RMB Studio Control Hub active hardware monitors (zero extra threads, no change to Classic/Manual behavior).
