"""ทดสอบการส่งเพลงไป Video Studio (music_handoff.py, docs/MUSIC_HANDOFF.md ของ rmb-video-colab)
python tests/test_music_handoff.py"""
import json
import math
import os
import shutil
import struct
import sys
import tempfile
import wave
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import music_handoff as mh  # noqa: E402

N = 0


def ok(c, m):
    global N
    assert c, m
    N += 1
    print("✓", m)


def write_wav(path, seconds=1.0, freq=440, sr=8000):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(b"".join(struct.pack("<h", int(8000 * math.sin(2 * math.pi * freq * i / sr)))
                               for i in range(int(sr * seconds))))


def listdir(d):
    return sorted(os.listdir(d)) if os.path.isdir(d) else []


tmp = Path(tempfile.mkdtemp())
lib, video = tmp / "RMB_Music_Output", tmp / "RMB_Video_Source"
lib.mkdir()
out = video / "refmods" / "from_music"
no_bpm = lambda p: None  # noqa: E731

meta = {"title": "Rainy Bangkok", "created": "2026-12-15T10:00:00", "duration_sec": 184.24, "peaks": [0.1] * 400,
        "settings": {"caption": "city pop, rain", "bpm": 92, "keyscale": "A minor", "language": "th",
                     "seed": 1234, "instrumental": False, "ui": {"genre": "City Pop"}}}
src = lib / "20261215-100000_rain_1234.wav"
write_wav(src)

# 1. ปลายทาง + ชื่อ + .json
r = mh.send_track(src, video, meta, bpm_estimator=no_bpm)
ok(Path(r["path"]) == out / src.name, "ไฟล์ไปที่ refmods/from_music/<ชื่อเดิม>.wav")
ok(not (video / "audio").exists(), "ไม่เขียน RMB_Video_Source/audio/ แล้ว")
ok(listdir(out) == ["20261215-100000_rain_1234.json", "20261215-100000_rain_1234.wav"], "มีแค่ .wav + .json ไม่มี .part ค้าง")
ok((out / src.name).read_bytes() == src.read_bytes(), "WAV คัดลอกตามเดิม (byte เท่ากัน)")
j = json.loads((out / "20261215-100000_rain_1234.json").read_text(encoding="utf-8"))
ok(j["title"] == "Rainy Bangkok" and j["bpm"] == 92 and j["bpm_source"] == "settings", "json มี title + bpm")
ok(j["duration_s"] == 184.2 and j["key"] == "A minor" and j["style_prompt"] == "city pop, rain"
   and j["lyrics_language"] == "th", "json มี duration_s / key / style_prompt / lyrics_language ตามสัญญา")
ok(j["genre"] == "City Pop" and j["seed"] == 1234 and "settings" in j, "เก็บ genre / seed / patch เดิมไว้")
ok("peaks" not in j, "ตัด peaks (ใหญ่ ไม่ใช้) ออก")
ok(r["already_sent"] is False and r["converted"] is False, "ผลลัพธ์บอกว่าส่งใหม่ ไม่ได้แปลง")

# 2. ส่งซ้ำเนื้อหาเดิม = ข้าม ไม่สร้างไฟล์ใหม่
r2 = mh.send_track(src, video, meta, bpm_estimator=no_bpm)
ok(r2["already_sent"] and r2["name"] == src.name and len(listdir(out)) == 2, "ส่งซ้ำไฟล์เดิม → already_sent ไม่ซ้ำไฟล์")

# 3. ชื่อชนแต่เนื้อหาต่าง → _2, _3 ไม่เขียนทับ
orig = (out / src.name).read_bytes()
write_wav(src, seconds=1.5, freq=330)
r3 = mh.send_track(src, video, meta, bpm_estimator=no_bpm)
ok(r3["name"] == "20261215-100000_rain_1234_2.wav" and (out / "20261215-100000_rain_1234_2.json").exists(),
   "ชื่อชน เนื้อหาต่าง → _2 (+ .json _2)")
ok((out / src.name).read_bytes() == orig, "ไฟล์เดิมไม่ถูกเขียนทับ")
write_wav(src, seconds=2.0, freq=220)
ok(mh.send_track(src, video, meta, bpm_estimator=no_bpm)["name"] == "20261215-100000_rain_1234_3.wav", "ชนอีก → _3")

# 4. .json ชื่อเดียวกันมีอยู่ (ไม่มีเสียง) ก็ไม่ทับ
src2 = lib / "lonely.flac"
shutil.copy(src, src2)  # เนื้อหา WAV แต่นามสกุล .flac — ทดสอบแค่การคัดลอก/ตั้งชื่อ
(out / "lonely.json").write_text('{"title": "keep me"}', encoding="utf-8")
r4 = mh.send_track(src2, video, {}, bpm_estimator=no_bpm)
ok(r4["name"] == "lonely_2.flac" and json.loads((out / "lonely.json").read_text())["title"] == "keep me",
   ".flac คัดลอกตามเดิม และไม่ทับ .json ที่มีอยู่")
j4 = json.loads((out / "lonely_2.json").read_text(encoding="utf-8"))
ok(j4["title"] == "lonely" and "bpm" in j4 and j4["bpm"] is None, "ไม่มี patch → title จากชื่อไฟล์, คีย์ bpm มีเสมอ")

# 5. mp3 → แปลงเป็น WAV ผ่าน converter; แปลงไม่ได้ → error + ไม่มีอะไรค้าง
mp3 = lib / "song one!.mp3"
mp3.write_bytes(b"ID3 fake mp3")
seen = {}


def fake_conv(s, d):
    seen["dst"] = d.name
    shutil.copy(src, d)
    return True


r5 = mh.send_track(mp3, video, {"title": "Song One", "settings": {"bpm": 120}}, converter=fake_conv, bpm_estimator=no_bpm)
ok(r5["converted"] and r5["name"] == "song_one.wav", "mp3 → .wav, ชื่อปลอดภัย (ช่องว่าง/อักขระพิเศษ → _)")
ok(seen["dst"].endswith(".part"), "แปลงลงไฟล์ .part ก่อน rename")
before = listdir(out)
try:
    mh.send_track(lib / "song one!.mp3", video, {}, converter=lambda s, d: (d.write_bytes(b"half"), False)[1],
                  bpm_estimator=no_bpm)
    ok(False, "ควร error")
except mh.HandoffError:
    ok(listdir(out) == before, "แปลงไม่สำเร็จ → HandoffError, ลบ .part ทิ้ง ไม่มีไฟล์ใหม่")


# 6. error ระหว่างเขียน .json → ไม่เหลือ .part และไม่มีเสียงครึ่ง ๆ
def boom(*a, **k):
    raise OSError("disk full")


real = mh._write_json_atomic
mh._write_json_atomic = boom
src3 = lib / "crash.wav"
write_wav(src3)
try:
    mh.send_track(src3, video, {}, bpm_estimator=no_bpm)
    ok(False, "ควร error")
except mh.HandoffError:
    ok(listdir(out) == before, "เขียน .json พัง → ลบ .part, ไม่มี crash.wav / crash.json")
mh._write_json_atomic = real


# 7. rename เสียงพัง → ลบ .json ที่เพิ่งเขียนและ .part
real_replace = os.replace


def replace_fail(a, b):
    if str(b).endswith(".wav"):
        raise OSError("drive hiccup")
    return real_replace(a, b)


mh.os.replace = replace_fail
try:
    mh.send_track(src3, video, {}, bpm_estimator=no_bpm)
    ok(False, "ควร error")
except mh.HandoffError:
    ok(listdir(out) == before, "rename เสียงพัง → ลบ .json + .part ไม่มีไฟล์ค้าง")
mh.os.replace = real_replace

# 8. ตั้งชื่อ
ok(mh.safe_stem("._hidden name") == "hidden_name", "ไม่ขึ้นต้นด้วย . หรือ _")
ok(mh.safe_stem("เพลง ฝน กรุงเทพ") == "เพลง_ฝน_กรุงเทพ", "อักษรไทยเก็บไว้ ช่องว่าง → _")
ok(len(mh.safe_stem("x" * 200, ".flac")) + len("_99.flac") <= 80, "ชื่อรวมไม่เกิน 80 ตัว")
ok(mh.safe_stem("!!!") == "track", "ชื่อว่าง → track")

# 9. ประมาณ BPM (ต้องมี ffmpeg)
if shutil.which("ffmpeg"):
    click = tmp / "click.wav"
    sr, bpm = 22050, 120
    period = int(sr * 60 / bpm)
    with wave.open(str(click), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        frames = bytearray()
        for i in range(sr * 20):
            ph = i % period
            v = int(20000 * math.sin(2 * math.pi * 1000 * i / sr) * math.exp(-ph / 300)) if ph < 2000 else 0
            frames += struct.pack("<h", v)
        w.writeframes(bytes(frames))
    est = mh.estimate_bpm(click)
    ok(est is not None and abs(est - 120) <= 2, f"ประมาณ BPM จากคลิก 120 → {est}")
    drone = tmp / "drone.wav"
    write_wav(drone, seconds=20, freq=220, sr=22050)
    ok(mh.estimate_bpm(drone) is None, "เสียงลากยาวไม่มีจังหวะ → ไม่เดา BPM")
    meta_est = mh.build_metadata({}, click, "click")
    ok(meta_est["bpm_source"] == "estimated" and abs(meta_est["bpm"] - 120) <= 2, "ไม่มี bpm ใน patch → ประมาณให้")
else:
    print("- ข้ามการทดสอบ BPM (ไม่มี ffmpeg)")

# ---- RMB Studio v3 P7: RMB_AutoFlow renamed to RMB_Studio, refmods/ optionally moved to 00_Assets_Clone/
import autoflow_send as af  # noqa: E402
p7 = tmp / "p7"
vid = p7 / "ComfyUI" / "RMB_Video_Source"
(vid / "refmods").mkdir(parents=True)
(p7 / "RMB_Studio" / "00_Assets_Clone").mkdir(parents=True)
env = {"RMB_AUTOFLOW_ROOT": str(p7 / "RMB_AutoFlow")}
ok(af.autoflow_root(env) == p7 / "RMB_Studio", "P7: RMB_AUTOFLOW_ROOT still names RMB_AutoFlow -> finds the renamed RMB_Studio")
ok(af.autoflow_root({"RMB_STUDIO_ROOT": str(p7 / "RMB_Studio")}) == p7 / "RMB_Studio", "P7: RMB_STUDIO_ROOT wins")
ok(af.autoflow_root({"RMB_AUTOFLOW_ROOT": str(p7 / "nope")}) == p7 / "nope", "P7: another missing name stays as given (clear 503)")
ok(af.autoflow_root({}, str(p7)) == p7 / "RMB_Studio", "P7: no env -> MyDrive/RMB_Studio")
ok(mh.handoff_dir(vid, p7 / "RMB_Studio" / "00_Assets_Clone") == vid / "refmods" / "from_music",
   "P7: refmods/ still in RMB_Video_Source -> songs keep going there")
(vid / "refmods").rmdir()
ok(mh.handoff_dir(vid, p7 / "RMB_Studio" / "00_Assets_Clone") == p7 / "RMB_Studio" / "00_Assets_Clone" / "from_music",
   "P7: refmods/ moved -> 00_Assets_Clone/from_music")
ok(mh.studio_assets_dir(env) == p7 / "RMB_Studio" / "00_Assets_Clone", "P7: assets dir found from the old env name")
ok(mh.handoff_dir(vid, p7 / "missing") == vid / "refmods" / "from_music", "P7: no assets dir -> old path (created on send)")

print(f"\n{N} checks passed")
shutil.rmtree(tmp)
