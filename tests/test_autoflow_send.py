"""Tests for [🎬 ส่งเพลงเข้า AutoFlow] (autoflow_send.py + POST /api/library/{name}/send-to-autoflow).

    python tests/test_autoflow_send.py
    RMB_AUTOFLOW_SCHEMAS=../rmb-video-colab/docs/autoflow/schemas python tests/test_autoflow_send.py   # + schema check

A fake State Broker (HTTP, 302 → GET echo like Apps Script) checks the HMAC signature and stores the ticket the way
put_ticket does. No ComfyUI, GPU or network needed (ffmpeg is used to make test audio).
"""
from __future__ import annotations

import hashlib
import hmac
import http.server
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time

TMP = tempfile.mkdtemp(prefix="rmb_music_af_")
OUT = os.path.join(TMP, "RMB_Music_Output")
AF = os.path.join(TMP, "RMB_AutoFlow")
os.makedirs(OUT)
os.makedirs(os.path.join(AF, "00_Inbox"))
os.environ.update(RMB_OUTPUT_DIR=OUT, RMB_DRIVE_ROOT=TMP, RMB_VIDEO_DIR=os.path.join(TMP, "RMB_Video_Source"),
                  RMB_AUTOFLOW_ROOT=AF, RMB_CU="0", RMB_DRIVE_MOUNT=TMP)
SECRET = "test-secret-0123456789abcdef0123456789"
TOKEN = "TOKEN_COLAB_MUSIC_0123456789abcdef"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

N = 0


def ok(c, m):
    global N
    if not c:
        raise AssertionError(m)
    N += 1
    print("✓", m)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Broker(http.server.BaseHTTPRequestHandler):
    store: dict = {}
    seen: list = []

    def log_message(self, *a):
        pass

    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        Broker.seen.append(b)
        sig = hmac.new(SECRET.encode(), f"{b.get('ts')}.{b['action']}.{b.get('key') or ''}".encode(), hashlib.sha256).hexdigest()
        if b.get("token") != TOKEN or b.get("sig") != sig or abs(time.time() - b["ts"]) > 300:
            out = {"ok": False, "code": "UNAUTHORIZED", "error": "bad token/signature"}
        elif b["action"] == "put_ticket":
            t = b["args"]["ticket"]
            assert not b["args"].get("files"), "colab_music ส่งไฟล์ผ่าน Drive ไม่ใช่ base64"
            p = os.path.join(AF, "00_Inbox", t["ticket_id"] + ".ticket.json")
            dup = os.path.exists(p)
            if not dup:
                json.dump(t, open(p, "w"), ensure_ascii=False)
            out = {"ok": True, "data": {"duplicate": dup, "ticket_id": t["ticket_id"]}}
        else:
            out = {"ok": False, "code": "FORBIDDEN", "error": "colab_music ใช้ได้แค่ put_ticket"}
        eid = str(len(Broker.store))
        Broker.store[eid] = out
        self.send_response(302)
        self.send_header("Location", f"/echo?id={eid}")
        self.end_headers()

    def do_GET(self):
        d = json.dumps(Broker.store[self.path.split("id=")[-1]]).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(d)


def make_track(name, fmt, settings, title):
    path = os.path.join(OUT, name)
    codec = {"mp3": ["-c:a", "libmp3lame", "-b:a", "128k"], "flac": ["-c:a", "flac"], "wav": ["-c:a", "pcm_s16le"]}[fmt]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=330:duration=3", "-ar", "48000",
                    *codec, path], check=True)
    json.dump({"title": title, "created": "2026-12-15T10:00:00", "duration_sec": 3.0, "settings": settings},
              open(os.path.splitext(path)[0] + ".json", "w"), ensure_ascii=False)
    return path


def validate(ticket):
    sd = os.environ.get("RMB_AUTOFLOW_SCHEMAS")
    if not sd:
        return None
    import jsonschema
    schema = json.load(open(os.path.join(sd, "inbox_ticket.schema.json")))
    jsonschema.Draft202012Validator(schema).validate(ticket)
    return True


def main():
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Broker)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    os.environ.update(RMB_BROKER_URL=f"http://127.0.0.1:{httpd.server_address[1]}/exec", RMB_BROKER_TOKEN=TOKEN,
                      RMB_BROKER_SECRET=SECRET)
    from fastapi.testclient import TestClient
    import server
    c = TestClient(server.app)
    inbox = os.path.join(AF, "00_Inbox")

    vocal = {"caption": "melancholic Thai city pop, female vocal, rain ambience", "lyrics": "[Verse]\nฝนโปรยลงมาที่บางกอกคืนนี้\n[Chorus]\nให้ฝนพาฉันไปหาเธอ",
             "instrumental": False, "bpm": 92, "keyscale": "F# minor", "language": "th", "seed": 1234,
             "ui": {"bpm": 92, "key": "F#m", "lang": "th"}, "batch": "b1", "variation": 1}
    make_track("20261215-100000_rain_1234.mp3", "mp3", vocal, "Rainy Bangkok (v1)")
    make_track("20261215-100000_rain_1234_2.flac", "flac", dict(vocal, seed=1235, variation=2), "ฝนตกที่บางกอก")

    print("— Manual (เดิม)")
    lib = c.get("/api/library").json()
    ok(len(lib) == 2 and all("autoflow" in t for t in lib), "รายการเพลงเดิมยังใช้ได้ (มีสถานะ autoflow เพิ่ม)")
    r = c.post("/api/library/20261215-100000_rain_1234.mp3/send-to-video")
    ok(r.status_code == 200 and os.path.exists(os.path.join(TMP, "RMB_Video_Source", "refmods", "from_music", "20261215-100000_rain_1234.wav"))
       and os.path.exists(os.path.join(TMP, "RMB_Video_Source", "refmods", "from_music", "20261215-100000_rain_1234.json")),
       "ปุ่มส่งไป Video Studio ยังทำงาน (refmods/from_music + .json)")
    ok(c.get("/").status_code == 200 and "af-dlg" in c.get("/").text, "หน้าเว็บมีหน้าต่าง [🎬 ส่งเพลงเข้า AutoFlow]")

    print("— AutoFlow")
    st = c.get("/api/autoflow").json()
    ok(st["broker"] is True and st["root_exists"], "GET /api/autoflow: Broker + โฟลเดอร์ RMB_AutoFlow พร้อม")
    r = c.post("/api/library/20261215-100000_rain_1234.mp3/send-to-autoflow",
               json={"aspect": "9:16", "brief": "MV ฝนตก ร่มแดง", "storyboard_by": "gemini", "subtitles": True})
    j = r.json()
    ok(r.status_code == 200 and j["via"] == "broker" and re.fullmatch(r"\d{8}-\d{6}_rmb_music_button_[a-z0-9]{4}", j["ticket_id"]),
       "ส่ง V1 (mp3) เข้า AutoFlow ผ่าน State Broker ได้ ticket_id ถูกรูปแบบ")
    tid = j["ticket_id"]
    b = Broker.seen[-1]
    ok(b["action"] == "put_ticket" and b["key"] == "ticket:" + tid and len(b["sig"]) == 64,
       "put_ticket ลงชื่อ BROKER_SECRET + idempotency key ticket:<id>")
    master = os.path.join(inbox, f"{tid}_master.mp3")
    ok(os.path.exists(master) and open(master, "rb").read() == open(os.path.join(OUT, "20261215-100000_rain_1234.mp3"), "rb").read(),
       "คัดลอกไฟล์มาสเตอร์ .mp3 ลง 00_Inbox ตรงทุกไบต์")
    meta = json.load(open(os.path.join(inbox, f"{tid}_song.json")))
    ok(meta["lyrics"].startswith("[Verse]") and meta["style_prompt"].startswith("melancholic") and meta["bpm"] == 92
       and meta["duration_s"] == 3.0, "ไฟล์ข้อมูลเพลง: lyrics, style_prompt, bpm, duration_s")
    ok(os.path.exists(os.path.join(inbox, f"{tid}_lyrics.txt")), "มีไฟล์เนื้อร้อง .txt")
    t = json.load(open(os.path.join(inbox, f"{tid}.ticket.json")))
    roles = {f["role"]: f for f in t["files"]}
    ok(t["channel"] == "rmb_music_button" and t["created_by"] == "colab_music" and t["request"]["aspect"] == "9:16"
       and t["request"]["storyboard_by"] == "gemini" and t["request"]["subtitle_enabled"] is True
       and t["request"]["music"]["bpm"] == 92 and t["request"]["music"]["duration_s"] == 3.0
       and roles["master_audio"]["bytes"] == os.path.getsize(master) and "song_meta" in roles,
       "inbox_ticket: mode mv + ข้อมูลเพลง + ไฟล์แนบพร้อมขนาด")
    ok(t["request"]["entry_type"] == "song_first" and t["request"]["timing_mode"] == "beat_grid",
       "inbox_ticket: entry_type song_first + timing_mode beat_grid (เริ่มจากเพลง ล็อกช็อตตามจังหวะ)")
    ok(validate(t) in (True, None), "inbox_ticket ผ่าน schema (ถ้าตั้ง RMB_AUTOFLOW_SCHEMAS)")
    ok(not [f for f in os.listdir(inbox) if f.endswith(".part")], "ไม่มีไฟล์ .part ค้างใน 00_Inbox")

    r = c.post("/api/library/20261215-100000_rain_1234.mp3/send-to-autoflow", json={})
    ok(r.status_code == 409 and tid in r.json()["detail"], "กดซ้ำ → 409 บอกว่าส่งแล้ว (กันโปรเจกต์ซ้ำ)")
    r = c.post("/api/library/20261215-100000_rain_1234.mp3/send-to-autoflow", json={"force": True})
    ok(r.status_code == 200 and r.json()["ticket_id"] != tid, "force → ส่งใหม่เป็นใบงานใหม่")
    ok(next(x for x in c.get("/api/library").json() if x["name"] == "20261215-100000_rain_1234.mp3")["autoflow"] is not None, "การ์ดเพลงแสดงสถานะส่งเข้า AutoFlow แล้ว")

    r = c.post("/api/library/20261215-100000_rain_1234_2.flac/send-to-autoflow", json={"aspect": "16:9"})
    j = r.json()
    wav = os.path.join(inbox, f"{j['ticket_id']}_master.wav")
    pr = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,sample_rate", "-of", "json", wav],
                        capture_output=True, text=True)
    s0 = json.loads(pr.stdout)["streams"][0]
    ok(r.status_code == 200 and s0["codec_name"] == "pcm_s16le" and s0["sample_rate"] == "48000",
       "V2 (FLAC) แปลงเป็น WAV 48 kHz ก่อนส่ง (รับเฉพาะ .wav/.mp3)")
    t2 = json.load(open(os.path.join(inbox, f"{j['ticket_id']}.ticket.json")))
    ok(t2["request"]["project_name"] is None and t2["request"]["title"] == "ฝนตกที่บางกอก",
       "ชื่อไทยล้วน → project_name null ให้ n8n ตั้งชื่ออังกฤษ")

    print("— Broker ล่ม")
    httpd.shutdown()
    os.environ["RMB_BROKER_URL"] = f"http://127.0.0.1:{free_port()}/exec"
    r = c.post("/api/library/20261215-100000_rain_1234_2.flac/send-to-autoflow", json={"force": True})
    j = r.json()
    ok(r.status_code == 200 and j["via"] == "inbox_file" and os.path.exists(os.path.join(inbox, f"{j['ticket_id']}.ticket.json")),
       "Broker ติดต่อไม่ได้ → เขียนใบงานลง 00_Inbox เองให้ n8n รับต่อ")
    os.environ["RMB_AUTOFLOW_ROOT"] = os.path.join(TMP, "nope")
    r = c.post("/api/library/20261215-100000_rain_1234.mp3/send-to-autoflow", json={"force": True})
    ok(r.status_code == 503 and "RMB_AutoFlow" in r.json()["detail"] or "nope" in r.json()["detail"],
       "ยังไม่มีโฟลเดอร์ RMB_AutoFlow บน Drive → 503 พร้อมคำแนะนำ")
    ok(c.post("/api/library/.secret.mp3/send-to-autoflow", json={}).status_code == 400, "กันชื่อไฟล์นอก library")
    print(f"ALL OK ({N} checks)")


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
