# BUILD STATUS

**Status:** 🟡 IN_REVIEW
**Task:** Unified Shell phase 3b: announce this studio's link to RMB Video Studio through Drive (`_System/studios/music.json`)
**Branch:** `claude/project-thread-o24r8b` → PR into `main` (pairs with the rmb-video-colab PR, Studio v2.16.0)
**Previous task:** RMB AutoFlow phase 4: [🎬 ส่งเพลงเข้า AutoFlow] button (🟢 merged)

## Studio link beacon (this PR)
- [x] `studio_beacon.py`: writes `$RMB_AUTOFLOW_ROOT/_System/studios/music.json` = `{id, url, state: running|stopped, updated_at, ttl_s: 180}` as `.part` then rename. Only http(s) links; writes nothing until the notebook has a link, and nothing when Drive is not mounted (no fake `/content/drive` tree).
- [x] `server.py` lifespan: `beacon_loop()` every `RMB_BEACON_EVERY` s (default 60, `0` = off) in a thread, so Drive delays never block requests. On shutdown it writes `state: "stopped"` (Video Studio shows ⚪ ปิด). No new HTTP endpoint.
- [x] Notebook cell 6: writes the tunnel link to `/content/logs/rmb_music_public_url.txt` (`RMB_PUBLIC_URL_FILE`) after `start_tunnel` and again when the watchdog restarts the tunnel with a new link. An old link file is removed at start.
- [x] RMB Video Studio v2.16 reads the file and shows 🎵 Music with 🟢 เปิดอยู่ / 🟡 เงียบ (older than the TTL) / ⚪ ปิด, so nobody has to paste the link into the `RMB_MUSIC_STUDIO_URL` Secret. That Secret still works there and still wins.
- [x] Manual mode unchanged: generation, library, Send to Video Studio, AutoFlow button and the HUD work as before.
- [x] Drive is the only shared store (the NAS keeps nothing).

### Tests
- `python tests/test_studio_beacon.py` ALL OK (17): defaults, no link means no file, non-http link refused, running file has every field, no `.part` left, new tunnel link picked up, stopped on close, no Drive means no folder, env overrides, `../` id refused, read back with rmb-video-colab's `studios.read_beacons` (on / off), `server.py` lifespan writes running on start and stopped on shutdown
- `test_autoflow_send.py` 21 · `test_cu_ledger.py` 14 · `test_music_handoff.py` 27 still pass
- Not yet tested on a real Colab L4 runtime

## RMB AutoFlow: send a song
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
