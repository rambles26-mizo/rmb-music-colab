# BUILD STATUS

**Status:** 🟡 IN_PROGRESS
**Task:** Dark glassmorphism refresh · Shared Colab CU ledger (with rmb-video-colab) · Top HUD · Full-page Dashboard
**Started:** 2026-12-14

## Checklist
- [ ] Match the shared ledger format at `MyDrive/ComfyUI/colab_cu_ledger.json` (start at 387.08 CU if missing)
- [ ] Backend: detect GPU from `nvidia-smi` (T4 1.2 · L4 1.8 · A100 6.0 CU/hr), deduct every minute with atomic writes, project `"Ace Music Flash"`
- [ ] Ledger API: read, adjust balance, +200 CU top-up, daily and per-project usage
- [ ] Top HUD: Studio / Dashboard tabs, Drive · ComfyUI · Gemini · GPU status lights, live throughput ticker (150 ms, tabular digits), CU badge with popover
- [ ] Dashboard: hero (remaining CU, T4 / L4 runway, shared-pool diagram), status matrix with VRAM / RAM / Disk meters, donut (Ace Music Flash vs ComfyUI), 7-day rounded bars
- [ ] Dark glassmorphism minimal styling
- [ ] Browser test
- [ ] README and push to main
