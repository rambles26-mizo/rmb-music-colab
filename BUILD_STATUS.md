# BUILD STATUS

**Status:** 🟡 IN_PROGRESS (revised spec: additions on top of the completed build below)
**Task:** Dark glassmorphism refresh · Shared Colab CU ledger (with rmb-video-colab) · Top HUD · Full-page Dashboard
**Started / finished:** 2026-12-14
**Commit:** [`5284666`](https://github.com/rambles26-mizo/rmb-music-colab/commit/5284666)

## In progress (revised spec)
- [ ] Small dot on the Dashboard tab while a song renders
- [ ] GPU % load in the GPU tooltip; ~CU/hr rate next to the CU badge
- [ ] Sparklines on the VRAM / RAM / Colab disk meters; Session Burn figure; colab.research.google.com link
- [ ] Own review: RAM / VRAM stability on T4 / L4 and UX improvements
- [ ] Colab update steps in this file

## Checklist (first build)
- [x] Shared ledger at `MyDrive/ComfyUI/colab_cu_ledger.json`, created at 387.08 CU if missing. `cu_ledger.py` is a byte-for-byte copy of `rmb-video-colab/studio/cu_ledger.py`, so the JSON fields match exactly.
- [x] Backend: GPU from `nvidia-smi` (T4 1.2 · L4 1.8 · A100 6.0 CU/hr). Deducts every 60 s with an atomic write and a lock file, as project `"Ace Music Flash"`.
- [x] API: `GET/POST /api/cu` (summary, set balance, +200 top-up) and `GET /api/hud` (throughput, Drive / ComfyUI / GPU health, CU).
- [x] Top HUD:
  - Studio / Dashboard tabs
  - Drive · ComfyUI · Gemini · GPU lights with tooltips
  - 150 ms tabular-digit ticker (it/s while rendering, MB/s while saving, dim 0.0 KB/s when idle)
  - CU badge with a popover
- [x] Dashboard:
  - hero with remaining CU, T4 / L4 runway and the shared-pool diagram
  - health matrix with VRAM / RAM / Disk / Drive meters and session burn
  - rounded donut (Ace Music Flash vs ComfyUI) and 7-day rounded bars
- [x] Glass theme (new default), with Punk and Light kept
- [x] Tests:
  - `tests/test_cu_ledger.py`: 14 checks
  - browser test of the HUD, popover, Dashboard, TH/EN, themes and mobile, with no console errors
- [x] README and push to main

## Notes
- Colab has no API for the real CU balance. The ledger is an estimate from VM uptime × GPU rate; set it to match Colab → Resources from the badge.
- The Gemini light reflects the key saved in the browser for the AI Composer. The key never goes to the server.
