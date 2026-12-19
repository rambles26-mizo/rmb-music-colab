"""Studio server behind a tunnel / proxy: python tests/test_server_proxy.py

Starts server.py on a free port with a fake Drive and a slow fake ffprobe, then checks:
- /healthz and /api/ping answer instantly (cell 6 tests the public link with them)
- a slow library scan no longer blocks /api/hud (the HUD, monitor and live log stayed blank)
- UI files are sent with Cache-Control: no-cache (no stale app.js from Cloudflare's edge)
- index.html loads app.js / hud.js with defer (app.js used to crash on the AutoFlow dialog)
- app.js builds API / WebSocket / SSE URLs relative to the page (sub-path proxies)
"""
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
N = 0


def ok(cond, what):
    global N
    N += 1
    if not cond:
        print("FAIL:", what)
        sys.exit(1)
    print("ok  ", what)


def get(url, timeout=30):
    t0 = time.perf_counter()
    with urllib.request.urlopen(url, timeout=timeout) as r:
        body = r.read()
        return r.status, dict(r.headers), body, time.perf_counter() - t0


# ---- static checks on the UI files
html = (ROOT / "web_ui" / "index.html").read_text(encoding="utf-8")
ok(re.search(r'<script defer src="app\.js">', html) and re.search(r'<script defer src="hud\.js">', html),
   "index.html: app.js and hud.js are deferred (run after the AutoFlow dialog is parsed)")
ok('id="m-conn"' in html, "index.html: Monitor has the connection banner")
app_js = (ROOT / "web_ui" / "app.js").read_text(encoding="utf-8")
ok("location.host}/ws" not in app_js and 'EventSource("/api' not in app_js,
   "app.js: no host-root WebSocket / SSE URLs")
ok("fetch(rel(path)" in app_js, "app.js: API calls are relative to the page")
ok("startLogPolling" in app_js, "app.js: live log falls back to HTTP polling")
ok('credentials: "include"' in app_js and "withCredentials: true" in app_js,
   "app.js: API fetch + live log send the Colab proxy sign-in cookie")
nb = json.loads((ROOT / "ace_music_studio.ipynb").read_text(encoding="utf-8"))
cells = ["".join(c["source"]) for c in nb["cells"]]
rev = re.search(r'NOTEBOOK_REV = "([0-9-]+)"', cells[1])
srv = (ROOT / "server.py").read_text(encoding="utf-8")
ok(rev and f'NOTEBOOK_REV_MIN = "{rev.group(1)}"' in srv and "RMB_NOTEBOOK_REV=" in cells[6] and "NOTEBOOK_REV" in cells[3],
   "notebook: cell 1 NOTEBOOK_REV = server NOTEBOOK_REV_MIN, cell 3 compares with GitHub, cell 6 passes it")

# ---- live server
tmp = Path(tempfile.mkdtemp())
drive = tmp / "drive"
out = drive / "RMB_Music_Output"
out.mkdir(parents=True)
for i in range(4):
    (out / f"t{i}.mp3").write_bytes(os.urandom(500))
bindir = tmp / "bin"
bindir.mkdir()
(bindir / "ffprobe").write_text("#!/bin/sh\nsleep 1\necho 12.5\n")
(bindir / "ffprobe").chmod(0o755)
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
env = dict(os.environ, PATH=f"{bindir}:{os.environ['PATH']}", RMB_DRIVE_ROOT=str(drive), RMB_DRIVE_MOUNT=str(tmp),
           RMB_CU_LEDGER=str(tmp / "cu.json"), COMFY_URL="http://127.0.0.1:9")
proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", str(port)],
                        cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
base = f"http://127.0.0.1:{port}"
try:
    for _ in range(100):
        try:
            get(base + "/healthz", timeout=1)
            break
        except OSError:
            time.sleep(0.2)
    st, _, body, dt = get(base + "/healthz")
    ok(st == 200 and json.loads(body)["ok"] is True and dt < 1, "/healthz answers at once")
    st, _, body, _ = get(base + "/api/ping")
    ok(st == 200 and json.loads(body)["ok"] is True, "/api/ping answers")

    scan = {}
    th = Thread(target=lambda: scan.update(r=get(base + "/api/library", timeout=60)))
    th.start()
    time.sleep(0.3)
    st, _, _, dt = get(base + "/api/hud")
    ok(st == 200 and dt < 1.0, f"/api/hud answers in {dt:.2f} s while a 4 s library scan runs")
    th.join()
    ok(len(json.loads(scan["r"][2])) == 4, "/api/library still lists the tracks")

    st, hdr, _, _ = get(base + "/app.js")
    ok(st == 200 and hdr.get("cache-control") == "no-cache", "app.js is sent with Cache-Control: no-cache")
    st, hdr, _, _ = get(base + "/")
    ok(st == 200 and hdr.get("cache-control") == "no-cache", "/ (index.html) is sent with Cache-Control: no-cache")
    st, _, body, _ = get(base + "/api/ping")
    ok(json.loads(body)["notebook_ok"] is False, "no RMB_NOTEBOOK_REV (old notebook copy) → notebook_ok false")
    st, _, body, _ = get(base + "/api/logs?limit=200")
    ok(b"notebook copy is older" in body, "old notebook copy → warning in the live log")
    st, _, body, dt = get(base + "/api/stats")
    ok(st == 200 and json.loads(body)["comfy"] is False and dt < 8, "/api/stats reports ComfyUI down instead of hanging")
finally:
    proc.terminate()
    proc.wait(10)

print(f"ALL OK ({N} checks)")
