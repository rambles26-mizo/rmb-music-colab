"""ทดสอบไฟล์แจ้งลิงก์ (studio_beacon.py)   python tests/test_studio_beacon.py

ถ้ามี rmb-video-colab อยู่ข้าง ๆ (../rmb-video-colab) จะตรวจด้วยตัวอ่านของ Studio จริง (studios.read_beacons) ด้วย
"""
import json
import os
import shutil
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
from studio_beacon import StudioBeacon  # noqa: E402

N = 0


def ok(c, m):
    global N
    assert c, m
    N += 1
    print("✓", m)


def main(tmp):
    drive = os.path.join(tmp, "MyDrive")
    os.makedirs(drive)
    root = os.path.join(drive, "RMB_AutoFlow")
    url_file = os.path.join(tmp, "logs", "url.txt")
    b = StudioBeacon(root=root, url_file=url_file)
    ok(b.id == "music" and b.ttl_s == 180 and b.every_s == 60, "ค่าเริ่มต้น id music · TTL 180 วิ · ทุก 60 วิ")
    ok(b.path == __import__("pathlib").Path(root, "_System", "studios", "music.json"), "ที่อยู่ไฟล์ _System/studios/music.json")

    ok(b.tick() is None and not os.path.exists(b.path), "ยังไม่มีลิงก์จาก notebook → ไม่เขียนไฟล์")
    ok(b.stop() is None and not os.path.exists(b.path), "ปิดก่อนเคยแจ้ง → ไม่เขียน stopped")

    os.makedirs(os.path.dirname(url_file))
    open(url_file, "w").write("javascript:alert(1)\n")
    ok(b.tick() is None, "ลิงก์ที่ไม่ใช่ http(s) ไม่ถูกแจ้ง")

    open(url_file, "w").write("https://a-b-c.trycloudflare.com\n")
    t0 = time.time()
    p = b.tick()
    d = json.load(open(p))
    ok(d["id"] == "music" and d["url"] == "https://a-b-c.trycloudflare.com" and d["state"] == "running"
       and abs(d["updated_at"] - t0) < 5 and d["ttl_s"] == 180, "เขียนไฟล์แจ้งลิงก์ running ครบฟิลด์")
    ok(not os.path.exists(str(p) + ".part"), "เขียนแบบ .part → rename ไม่เหลือไฟล์ครึ่ง ๆ")

    open(url_file, "w").write("https://new-link.trycloudflare.com")
    b.tick()
    ok(json.load(open(p))["url"] == "https://new-link.trycloudflare.com", "tunnel เปลี่ยนลิงก์ → รอบถัดไปได้ลิงก์ใหม่")

    b.stop()
    d = json.load(open(p))
    ok(d["state"] == "stopped" and d["url"] == "https://new-link.trycloudflare.com", "ปิด server → state stopped")
    os.remove(url_file)
    b.write("stopped")
    ok(json.load(open(p))["url"] == "https://new-link.trycloudflare.com", "stopped ใช้ลิงก์ล่าสุดเมื่อไฟล์ลิงก์หายไปแล้ว")

    nodrive = StudioBeacon(root=os.path.join(tmp, "nomount", "MyDrive", "RMB_AutoFlow"), url_file=url_file)
    open(url_file, "w").write("https://x.trycloudflare.com")
    ok(nodrive.tick() is None and not os.path.exists(os.path.join(tmp, "nomount")), "Drive ไม่ได้ mount → ไม่สร้างโฟลเดอร์ปลอมบนดิสก์")

    os.environ["RMB_BEACON_EVERY"] = "0"
    os.environ["RMB_BEACON_TTL"] = "5"
    os.environ["RMB_STUDIO_ID"] = "Music2"
    e = StudioBeacon(root=root, url_file=url_file)
    ok(not e.enabled and e.ttl_s == 30 and e.id == "music2", "env: ปิดได้ด้วย RMB_BEACON_EVERY=0 · TTL ต่ำสุด 30 · id ตัวเล็ก")
    for k in ("RMB_BEACON_EVERY", "RMB_BEACON_TTL", "RMB_STUDIO_ID"):
        del os.environ[k]
    try:
        StudioBeacon(studio_id="../evil", root=root, url_file=url_file)
        ok(False, "id แปลกต้องไม่ผ่าน")
    except ValueError:
        ok(True, "id ที่มี ../ ไม่ผ่าน (กันเขียนนอกโฟลเดอร์)")

    # อ่านด้วยตัวอ่านของ RMB Video Studio (v2.16+) ถ้ามี repo อยู่ข้าง ๆ
    vs = os.path.join(os.path.dirname(HERE), "rmb-video-colab", "studio")
    if os.path.exists(os.path.join(vs, "studios.py")):
        sys.path.insert(0, vs)
        import studios  # noqa: E402
        b.tick()
        got = studios.read_beacons(root)
        ok(got.get("music", {}).get("live") == "on" and got["music"]["url"] == "https://x.trycloudflare.com",
           "Studio v2.16 อ่านไฟล์นี้ได้ → ไฟ เปิดอยู่ + ลิงก์ตรง")
        b.stop()
        ok(studios.read_beacons(root)["music"]["live"] == "off", "Studio v2.16 เห็น stopped → ไฟ ปิด")
    else:
        print("(ข้ามการตรวจกับ rmb-video-colab: ไม่พบ repo ข้าง ๆ)")
    # server.py: lifespan เขียนไฟล์ทันทีตอนเปิด และ stopped ตอนปิด
    try:
        from fastapi.testclient import TestClient
    except ImportError:
        print("(ข้ามการตรวจ server.py: ไม่มี fastapi)")
    else:
        root2 = os.path.join(drive, "RMB_AutoFlow2")
        open(url_file, "w").write("https://srv.trycloudflare.com")
        os.environ.update(RMB_AUTOFLOW_ROOT=root2, RMB_PUBLIC_URL_FILE=url_file, RMB_CU="0",
                          RMB_OUTPUT_DIR=os.path.join(tmp, "out"), RMB_DRIVE_ROOT=tmp,
                          RMB_VIDEO_DIR=os.path.join(tmp, "vid"), COMFY_URL="http://127.0.0.1:9")
        sys.path.insert(0, HERE)   # server.py ของ repo นี้ (ไม่ใช่ของ rmb-video-colab ที่อาจอยู่ใน path)
        sys.modules.pop("server", None)
        import server
        bp = os.path.join(root2, "_System", "studios", "music.json")
        with TestClient(server.app) as c:
            c.get("/api/library")
            for _ in range(50):
                if os.path.exists(bp):
                    break
                time.sleep(0.1)
            d = json.load(open(bp))
            ok(d["state"] == "running" and d["url"] == "https://srv.trycloudflare.com", "server เปิด → เขียน running ทันที")
        ok(json.load(open(bp))["state"] == "stopped", "server ปิด → เขียน stopped")
    print(f"ALL OK ({N} checks)")


if __name__ == "__main__":
    TMP = tempfile.mkdtemp()
    try:
        main(TMP)
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
