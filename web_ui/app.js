/* RMB · ACE Music Flash Deck — browser client
 * REST: /api/*   ·   live progress: /ws (relay of the ComfyUI websocket)
 * Every console control maps to one input of workflows/ace_music_flash_api.json.
 */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const clock = (sec) => { sec = Math.max(0, Math.floor(Number(sec) || 0)); return `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`; };
  const shortTime = (sec) => { sec = Math.max(0, Math.round(Number(sec) || 0)); return `${Math.floor(sec / 60)}:${pad(sec % 60)}`; };

  // ================================================================== i18n
  const I18N = {
    en: {
      brandSub: "HI-FI GENERATIVE AUDIO DECK · COMFYUI / COLAB / DRIVE", ledReady: "READY", ledRender: "RENDER", ledLink: "LINK",
      ledReadyTip: "Green: ComfyUI connected and ready", ledRenderTip: "Amber: rendering audio / queue active", ledLinkTip: "Red: disconnected",
      vramTip: "GPU memory in use", themeTip: "Switch obsidian dark / brushed silver light rack", themeDark: "OBSIDIAN", themeLight: "SILVER",
      r1Title: "MASTER DECK", r2Title: "SYNTH & LYRIC CONSOLE", r3Title: "PLAYLIST · TAPE LIBRARY", r3Tag: "GOOGLE DRIVE · MUSIC + SHARED MEDIA",
      r4Title: "SYSTEM MONITOR · LIVE LOG", r4Tag: "GPU · RAM · DRIVE · COMFYUI EVENTS",
      mA: "A · PATCH & STYLE", mB: "B · LYRIC SEQUENCER", mC: "C · ENGINE & RENDER", lcdKey: "KEY", lcdLen: "LEN",
      specLabel: "SPECTRUM ANALYZER · 20Hz–20kHz", noTape: "NO TAPE LOADED", tPrev: "PREV", tPlay: "PLAY", tPause: "PAUSE", tStop: "STOP",
      tNext: "NEXT", tSave: "SAVE", tPrevTip: "Previous track", tPlayTip: "Play", tPauseTip: "Pause / resume", tStopTip: "Stop", tNextTip: "Next track",
      tLoopTip: "Loop: off → all → one", dlTip: "Download this track", vol: "VOL", speed: "SPEED", capOut: "CAPTION OUT → NODE #2",
      techTitle: "TECH / K-SAMPLER", recSub: "REC / RENDER", ckptLbl: "CHECKPOINT → #1", seedLbl: "SEED → #5 SeedNode (ABC · Encoder · KSampler)",
      diceTip: "Random seed", musicTemp: "MUSIC TEMP → #7", musicTopP: "MUSIC TOP-P → #7", abcTemp: "SCORE TEMP → #6", stepsLbl: "STEPS",
      samplerLbl: "SAMPLER", schedLbl: "SCHEDULER", keyLbl: "KEY", queueTitle: "RENDER QUEUE", tabMusic: "MUSIC OUTPUT", tabShared: "SHARED DRIVE MEDIA",
      plTitle: "PLAYLIST EDITOR", searchPh: "SEARCH", refresh: "REFRESH", mediaTitle: "MEDIA BROWSER", fAll: "ALL", fAudio: "AUDIO", fVideo: "VIDEO",
      fImage: "IMAGES", download: "DOWNLOAD", close: "CLOSE", dock: "DOCK", undock: "UNDOCK", dockTip: "Dock the log to the bottom of the screen",
      dStatus: "STATUS", dReady: "CONNECTED & READY", dRender: "RENDERING / QUEUE", dLink: "DISCONNECTED", dVram: "VRAM", dRam: "SYSTEM RAM",
      dLoad: "CPU LOAD", dDrive: "GOOGLE DRIVE", dDisk: "COLAB DISK FREE", dEngine: "ENGINE", dQueue: "QUEUE", logTitle: "LIVE SYSTEM LOG",
      lAll: "ALL", lStudio: "STUDIO", lComfy: "COMFYUI", lWs: "EVENTS", lErr: "ERRORS", autoScroll: "AUTO-SCROLL", copyLog: "COPY LOG", clearLog: "CLEAR",
      tracks: "TRACKS", files: "FILES", free: "free", used: "used", running: "running", pending: "pending", copied: "LOG COPIED",
      sendVideo: "Send to Video Studio", sentVideo: "SENT TO VIDEO STUDIO", converted: "converted to WAV", mediaEmpty: "NO MEDIA FOUND",
      playTip: "Play", dlTip2: "Download", patchTip: "Load patch into console", delTip: "Delete (moves to .trash)",
      stOnline: "ComfyUI online", stOffline: "ComfyUI unreachable", stWsDown: "live events disconnected", logConnected: "log stream connected",
      marqueeIdle: "*** ACE MUSIC FLASH DECK *** LOAD A TRACK FROM THE TAPE LIBRARY ***",
      composerMap: "IDEA → #2 Caption · #3 Lyrics · BPM · KEY · #4 Duration", gmKey: "GOOGLE AI STUDIO API KEY (stored only in this browser)",
      getKey: "GET KEY", gmModeLbl: "MODE", gmModeIdea: "A · IDEA → FULL TRACK", gmModePolish: "B · POLISH LYRICS",
      gmIdeaLbl: "SONG CONCEPT (Thai or English)", gmIdeaPh: "e.g. heartbreak rock song, heavy groove, clean vocals, no screaming",
      gmLyricLang: "LYRIC LANGUAGE", gmAutoLang: "SAME AS CONCEPT", gmInstOnly: "NO LYRICS (INSTRUMENTAL)", gmAutoRender: "RENDER WHEN DONE",
      gmPolishHint: "Takes the lyrics in Module B and fixes syllable count, rhyme, line length and section tags so the model can sing them without rushing.",
      gmNotesLbl: "NOTES (optional)", gmNotesPh: "e.g. keep the chorus hook, make verse 2 sadder", gmCompose: "COMPOSE", gmPolish: "POLISH",
      gmUndo: "UNDO", gmApply: "APPLY TO LYRICS", gmNeedIdea: "Type a song concept first.", gmNeedLyrics: "Module B has no lyrics to polish.",
      gmIdeaDone: "COMPOSED → CONSOLE", gmPolishDone: "POLISHED LYRICS (preview)", gmApplied: "LOADED INTO THE CONSOLE", gmUndone: "RESTORED PREVIOUS PATCH",
      gmFallback: "not available, trying",
      deckTag: "PLAYER · SPECTRUM · TELEMETRY", consoleTag: "MAPPED TO COMFYUI NODES",
      style: "STYLE / GENRE / INSTRUMENTS / PRODUCTION",
      stylePh: "e.g. Thai pop-rock, driving electric guitars, punchy drums, warm bass, anthemic chorus, glossy mix",
      vocalMode: "VOCAL MODE", modeVocal: "VOCAL + LYRICS", modeInst: "INSTRUMENTAL / BGM", meter: "METER",
      voice: "VOICE TYPE", language: "LYRIC LANGUAGE", lockPlan: "LOCK TO PLAN",
      lockPlanHint: "pins BPM / key / meter / language exactly via the model's supplied-plan input (otherwise they are hints in the caption)",
      lyricsPh: "[Verse]\nWrite your lyrics here…\n\n[Chorus]\n…", lyricsLocked: "🔒 INSTRUMENTAL / BGM — LYRICS MUTED",
      aiTitle: "AI LYRIC ASSISTANT · GEMINI", forget: "FORGET",
      gmModel: "MODEL", listModels: "LIST MODELS", gmTask: "TASK", gmDraft: "DRAFT NEW LYRICS", gmRefine: "REFINE CURRENT LYRICS",
      gmTranslate: "TRANSLATE TH ⇄ EN", gmLang: "OUTPUT LANGUAGE", gmBrief: "BRIEF (story, mood, names, hook ideas)",
      gmBriefPh: "e.g. A birthday song for Maya, fun and warm, hook: 'turn the music up'", gmRun: "WRITE",
      gmReplace: "REPLACE LYRICS", gmAppend: "APPEND", duration: "MAX DURATION", variations: "VARIATIONS (seed, seed+1 …)",
      title: "TRACK TITLE (file name)", titlePh: "Optional", seedLock: "LOCK",
      seedHint: "Unlocked = a new random seed for every render. Locked = repeatable.", format: "FORMAT → #13",
      structure: "STRUCTURE → #6 / #7", scoreAbc: "SCORE FIRST (best)", scoreAuto: "AUTO SCORE", scoreFast: "NO SCORE (fastest)",
      techReset: "RESET TO OFFICIAL DEFAULTS", generate: "GENERATE TRACK", stopRender: "STOP RENDER",
      queueEmpty: "NO JOBS. PRESS GENERATE TRACK.", libEmpty: "TAPE LIBRARY EMPTY", captionRequired: "Enter a style first (caption must not be empty).",
      sent: "QUEUED ON COMFYUI", saved: "SAVED TO GOOGLE DRIVE", failed: "RENDER FAILED", tooLong: "Caption + lyrics exceed 4096 characters.",
      confirmDelete: "Move this track to the .trash folder on Drive?", patchLoaded: "PATCH LOADED INTO CONSOLE",
      noKey: "Enter your Gemini API key first.", writing: "WRITING…", done: "DONE", models: "MODELS LOADED",
      st_queued: "QUEUED", st_running: "RENDER", st_saving: "SAVING", st_done: "DONE", st_error: "ERROR", st_cancelled: "CANCELLED",
      stage_load: "LOADING CHECKPOINT", stage_abc: "WRITING SCORE (ABC)", stage_encode: "COMPOSING MUSIC TOKENS",
      stage_latent: "PREPARING LATENT", stage_sample: "K-SAMPLER", stage_decode: "VAE DECODE AUDIO", stage_save: "SAVING AUDIO",
      cancel: "CANCEL", reuse: "LOAD PATCH", play: "PLAY", interrupted: "RENDER STOPPED", offline: "COMFYUI OFFLINE",
      noCkpt: "CHECKPOINT MISSING", idle: "IDLE", ready: "READY",
    },
    th: {
      brandSub: "เครื่องสร้างเพลงไฮไฟ · COMFYUI / COLAB / DRIVE", ledReady: "พร้อม", ledRender: "เรนเดอร์", ledLink: "หลุด",
      ledReadyTip: "เขียว: เชื่อม ComfyUI แล้ว พร้อมใช้งาน", ledRenderTip: "เหลือง: กำลังเรนเดอร์ / มีงานในคิว", ledLinkTip: "แดง: การเชื่อมต่อหลุด",
      vramTip: "หน่วยความจำ GPU ที่ใช้อยู่", themeTip: "สลับธีมมืด Obsidian / สว่าง Silver", themeDark: "มืด", themeLight: "สว่าง",
      r1Title: "เครื่องเล่นหลัก", r2Title: "คอนโซลซินธ์และเนื้อเพลง", r3Title: "เพลย์ลิสต์ · คลังเทป", r3Tag: "GOOGLE DRIVE · เพลง + สื่อที่ใช้ร่วมกัน",
      r4Title: "มอนิเตอร์ระบบ · LOG สด", r4Tag: "GPU · RAM · DRIVE · เหตุการณ์ COMFYUI",
      mA: "A · แพตช์และสไตล์", mB: "B · ซีเควนเซอร์เนื้อเพลง", mC: "C · เอนจินและเรนเดอร์", lcdKey: "คีย์", lcdLen: "ยาว",
      specLabel: "สเปกตรัม · 20Hz–20kHz", noTape: "ยังไม่ได้ใส่เทป", tPrev: "ก่อนหน้า", tPlay: "เล่น", tPause: "พัก", tStop: "หยุด",
      tNext: "ถัดไป", tSave: "บันทึก", tPrevTip: "เพลงก่อนหน้า", tPlayTip: "เล่น", tPauseTip: "พัก / เล่นต่อ", tStopTip: "หยุด", tNextTip: "เพลงถัดไป",
      tLoopTip: "วนซ้ำ: ปิด → ทั้งหมด → เพลงเดียว", dlTip: "ดาวน์โหลดเพลงนี้", vol: "เสียง", speed: "ความเร็ว", capOut: "CAPTION ที่ส่ง → โหนด #2",
      techTitle: "เทคนิค / K-SAMPLER", recSub: "อัด / เรนเดอร์", ckptLbl: "โมเดล → #1", seedLbl: "SEED → #5 SeedNode (ABC · Encoder · KSampler)",
      diceTip: "สุ่ม seed", musicTemp: "ความหลากหลายทำนอง → #7", musicTopP: "TOP-P ทำนอง → #7", abcTemp: "ความหลากหลายโน้ต → #6", stepsLbl: "สเต็ป",
      samplerLbl: "แซมเพลอร์", schedLbl: "สเกดูลเลอร์", keyLbl: "คีย์", queueTitle: "คิวเรนเดอร์", tabMusic: "เพลงที่สร้าง", tabShared: "สื่อบน DRIVE ร่วม",
      plTitle: "เพลย์ลิสต์", searchPh: "ค้นหา", refresh: "รีเฟรช", mediaTitle: "เบราว์เซอร์สื่อ", fAll: "ทั้งหมด", fAudio: "เสียง", fVideo: "วิดีโอ",
      fImage: "ภาพ", download: "ดาวน์โหลด", close: "ปิด", dock: "ปักล่าง", undock: "เลิกปัก", dockTip: "ปัก log ไว้ด้านล่างจอ",
      dStatus: "สถานะ", dReady: "เชื่อมต่อแล้ว พร้อม", dRender: "กำลังเรนเดอร์ / มีคิว", dLink: "การเชื่อมต่อหลุด", dVram: "VRAM", dRam: "RAM ระบบ",
      dLoad: "โหลด CPU", dDrive: "GOOGLE DRIVE", dDisk: "ดิสก์ COLAB ว่าง", dEngine: "เอนจิน", dQueue: "คิว", logTitle: "LOG ระบบแบบสด",
      lAll: "ทั้งหมด", lStudio: "สตูดิโอ", lComfy: "COMFYUI", lWs: "เหตุการณ์", lErr: "ข้อผิดพลาด", autoScroll: "เลื่อนอัตโนมัติ", copyLog: "คัดลอก LOG", clearLog: "ล้าง",
      tracks: "เพลง", files: "ไฟล์", free: "ว่าง", used: "ใช้", running: "กำลังทำ", pending: "รอ", copied: "คัดลอก LOG แล้ว",
      sendVideo: "ส่งไป Video Studio", sentVideo: "ส่งไป VIDEO STUDIO แล้ว", converted: "แปลงเป็น WAV", mediaEmpty: "ไม่พบไฟล์สื่อ",
      playTip: "เล่น", dlTip2: "ดาวน์โหลด", patchTip: "โหลดค่ากลับเข้าคอนโซล", delTip: "ลบ (ย้ายไป .trash)",
      stOnline: "ComfyUI ออนไลน์", stOffline: "ติดต่อ ComfyUI ไม่ได้", stWsDown: "เหตุการณ์สดหลุด", logConnected: "เชื่อม log สดแล้ว",
      marqueeIdle: "*** ACE MUSIC FLASH DECK *** เลือกเพลงจากคลังเทปเพื่อเล่น ***",
      composerMap: "ไอเดีย → #2 Caption · #3 เนื้อเพลง · BPM · คีย์ · #4 ความยาว", gmKey: "GOOGLE AI STUDIO API KEY (เก็บไว้ในเบราว์เซอร์นี้เท่านั้น)",
      getKey: "ขอคีย์", gmModeLbl: "โหมด", gmModeIdea: "A · ไอเดีย → เพลงเต็ม", gmModePolish: "B · ขัดเกลาเนื้อเพลง",
      gmIdeaLbl: "ไอเดียเพลง (ไทยหรืออังกฤษ)", gmIdeaPh: "เช่น เพลงร็อกอกหัก จังหวะหนักแน่น ร้องคลีน ไม่ว้าก",
      gmLyricLang: "ภาษาเนื้อร้อง", gmAutoLang: "ตามภาษาของไอเดีย", gmInstOnly: "ไม่มีเนื้อร้อง (บรรเลง)", gmAutoRender: "สร้างเพลงทันทีเมื่อเสร็จ",
      gmPolishHint: "ใช้เนื้อเพลงในโมดูล B แล้วปรับจำนวนพยางค์ สัมผัส ความยาวบรรทัด และแท็กท่อน ให้โมเดลร้องได้ลื่นไม่รีบ",
      gmNotesLbl: "หมายเหตุ (ไม่บังคับ)", gmNotesPh: "เช่น คงฮุคท่อนฮุคไว้ ให้ verse 2 เศร้าขึ้น", gmCompose: "แต่งเพลง", gmPolish: "ขัดเกลา",
      gmUndo: "ย้อนกลับ", gmApply: "ใช้กับเนื้อเพลง", gmNeedIdea: "พิมพ์ไอเดียเพลงก่อน", gmNeedLyrics: "โมดูล B ยังไม่มีเนื้อเพลงให้ขัดเกลา",
      gmIdeaDone: "แต่งเสร็จ → ใส่ในคอนโซลแล้ว", gmPolishDone: "เนื้อเพลงที่ขัดเกลาแล้ว (ตัวอย่าง)", gmApplied: "ใส่ค่าลงคอนโซลแล้ว", gmUndone: "คืนค่าก่อนหน้าแล้ว",
      gmFallback: "ใช้ไม่ได้ กำลังลอง",
      deckTag: "เครื่องเล่น · สเปกตรัม · สถานะ", consoleTag: "ผูกกับโหนด COMFYUI โดยตรง",
      style: "สไตล์ / แนวเพลง / เครื่องดนตรี / การมิกซ์",
      stylePh: "เช่น Thai pop-rock, กีตาร์ไฟฟ้าหนักแน่น, กลองแน่น, เบสอุ่น, ฮุคติดหู, มิกซ์ใส",
      vocalMode: "โหมดเสียงร้อง", modeVocal: "ร้อง + เนื้อเพลง", modeInst: "บรรเลง / BGM", meter: "จังหวะ (METER)",
      voice: "ประเภทเสียงร้อง", language: "ภาษาเนื้อร้อง", lockPlan: "ล็อกด้วย PLAN",
      lockPlanHint: "บังคับ BPM / คีย์ / จังหวะ / ภาษา ให้ตรงเป๊ะผ่านช่อง supplied plan ของโมเดล (ถ้าไม่ล็อกจะเป็นคำแนะนำใน caption)",
      lyricsPh: "[Verse]\nพิมพ์เนื้อเพลงที่นี่…\n\n[Chorus]\n…", lyricsLocked: "🔒 โหมดบรรเลง — ปิดเนื้อเพลง",
      aiTitle: "ผู้ช่วยแต่งเนื้อเพลง AI · GEMINI", forget: "ลบคีย์",
      gmModel: "โมเดล", listModels: "ดึงรายชื่อโมเดล", gmTask: "งาน", gmDraft: "แต่งเนื้อเพลงใหม่", gmRefine: "ขัดเกลาเนื้อเพลงเดิม",
      gmTranslate: "แปล ไทย ⇄ อังกฤษ", gmLang: "ภาษาที่ต้องการ", gmBrief: "โจทย์ (เรื่องราว อารมณ์ ชื่อคน ไอเดียฮุค)",
      gmBriefPh: "เช่น เพลงวันเกิดให้มายา สนุกอบอุ่น ฮุค: 'เปิดเพลงให้ดัง'", gmRun: "เขียน",
      gmReplace: "แทนที่เนื้อเพลง", gmAppend: "ต่อท้าย", duration: "ความยาวสูงสุด", variations: "จำนวนเวอร์ชัน (seed, seed+1 …)",
      title: "ชื่อเพลง (ใช้ตั้งชื่อไฟล์)", titlePh: "ไม่บังคับ", seedLock: "ล็อก",
      seedHint: "ไม่ล็อก = สุ่ม seed ใหม่ทุกครั้ง · ล็อก = ได้ผลซ้ำเดิม", format: "ไฟล์ → #13",
      structure: "โครงสร้าง → #6 / #7", scoreAbc: "เขียนโน้ตก่อน (ดีที่สุด)", scoreAuto: "โน้ตอัตโนมัติ", scoreFast: "ไม่ใช้โน้ต (เร็วสุด)",
      techReset: "คืนค่ามาตรฐานของเวิร์กโฟลว์", generate: "สร้างเพลง", stopRender: "หยุดเรนเดอร์",
      queueEmpty: "ยังไม่มีงาน กด สร้างเพลง", libEmpty: "ยังไม่มีเพลงในคลัง", captionRequired: "กรุณาใส่สไตล์เพลงก่อน (caption ห้ามว่าง)",
      sent: "ส่งงานเข้าคิว COMFYUI แล้ว", saved: "บันทึกลง GOOGLE DRIVE แล้ว", failed: "เรนเดอร์ไม่สำเร็จ", tooLong: "caption + เนื้อเพลง เกิน 4096 ตัวอักษร",
      confirmDelete: "ย้ายเพลงนี้ไปโฟลเดอร์ .trash บน Drive?", patchLoaded: "โหลดค่าเพลงกลับเข้าคอนโซลแล้ว",
      noKey: "กรุณาใส่ Gemini API key ก่อน", writing: "กำลังเขียน…", done: "เสร็จแล้ว", models: "โหลดรายชื่อโมเดลแล้ว",
      st_queued: "รอคิว", st_running: "กำลังเรนเดอร์", st_saving: "กำลังบันทึก", st_done: "เสร็จ", st_error: "ผิดพลาด", st_cancelled: "ยกเลิก",
      stage_load: "กำลังโหลดโมเดล", stage_abc: "กำลังเขียนโน้ต (ABC)", stage_encode: "กำลังแต่งทำนอง",
      stage_latent: "เตรียม latent", stage_sample: "K-SAMPLER", stage_decode: "ถอดรหัสเสียง", stage_save: "กำลังบันทึกไฟล์",
      cancel: "ยกเลิก", reuse: "โหลดค่า", play: "เล่น", interrupted: "หยุดเรนเดอร์แล้ว", offline: "COMFYUI ออฟไลน์",
      noCkpt: "ไม่พบไฟล์โมเดล", idle: "ว่าง", ready: "พร้อม",
    },
  };
  let lang = localStorage.getItem("rmb.lang") || ((navigator.language || "").toLowerCase().startsWith("th") ? "th" : "en");
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
  function applyI18n() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    $$("#lang-switch button").forEach((b) => { const on = b.dataset.lang === lang; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
    try { renderPresets(); renderTheme(); renderDock(); renderMedia(); updateNowPlaying(); renderMonitor(); } catch { /* not initialised yet */ }
    try { $("#gm-run-label").textContent = t(gmMode === "polish" ? "gmPolish" : "gmCompose"); } catch { /* composer not initialised yet */ }
    renderQueue(); renderPlaylist(); updateLeds();
  }

  let toastTimer;
  function toast(msg, err = false) {
    const el = $("#toast");
    el.textContent = msg; el.className = "toast" + (err ? " err" : ""); el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, err ? 6500 : 3000);
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
    const text = await res.text();
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      let msg = data && data.detail !== undefined ? data.detail : data;
      if (Array.isArray(msg)) msg = msg.map((d) => (d.loc ? d.loc.slice(-1)[0] + ": " : "") + (d.msg || JSON.stringify(d))).join("; ");
      if (msg && typeof msg === "object") {
        if (msg.error) msg = msg.error.message || JSON.stringify(msg.error);
        if (msg && typeof msg === "object" && msg.node_errors) msg = JSON.stringify(msg.node_errors).slice(0, 400);
        if (typeof msg === "object") msg = JSON.stringify(msg).slice(0, 400);
      }
      throw new Error(msg || res.statusText);
    }
    return data;
  }

  // ================================================================== constants
  const KEYS = ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "Gb", "G", "Ab", "A", "Bb", "B"];
  const LANGS = [
    ["", "AUTO"], ["th", "ไทย THAI"], ["en", "ENGLISH"], ["ja", "日本語 JAPANESE"], ["zh", "中文 CHINESE"], ["ko", "한국어 KOREAN"],
    ["es", "ESPAÑOL"], ["fr", "FRANÇAIS"], ["de", "DEUTSCH"], ["pt", "PORTUGUÊS"], ["it", "ITALIANO"], ["ru", "РУССКИЙ"],
    ["vi", "TIẾNG VIỆT"], ["id", "BAHASA INDONESIA"], ["hi", "हिन्दी HINDI"],
  ];
  const LANG_NAME = { th: "Thai", en: "English", ja: "Japanese", zh: "Chinese", ko: "Korean", es: "Spanish", fr: "French", de: "German",
    pt: "Portuguese", it: "Italian", ru: "Russian", vi: "Vietnamese", id: "Indonesian", hi: "Hindi" };
  const VOICE_TEXT = { male: "male lead vocal", female: "female lead vocal", duet: "male and female duet vocals" };

  const PRESETS = [
    { name: "Thai Pop-Rock", th: "ป็อปร็อกไทย", sub: "128 BPM · E MAJOR", subTh: "128 BPM · อี เมเจอร์ · ร้องชาย", style: "Thai pop-rock anthem, driving overdriven electric guitars, punchy live drums, melodic bass, bright piano layers, big sing-along chorus, polished modern radio mix",
      bpm: 128, key: "E major", meter: "4/4", voice: "male", lang: "th", mode: "vocal" },
    { name: "Anime Rock Ballad", th: "ร็อกบัลลาดอนิเมะ", sub: "84 BPM · D MAJOR", subTh: "84 BPM · ดี เมเจอร์ · ร้องหญิง", style: "Emotional anime rock ballad, clean arpeggiated guitars into soaring distorted guitars, piano, string swells, powerful drums in the final chorus, cinematic build, glossy J-rock production",
      bpm: 84, key: "D major", meter: "4/4", voice: "female", lang: "ja", mode: "vocal" },
    { name: "1990s EDM 140 BPM", th: "EDM ยุค 90 140 BPM", sub: "140 BPM · A MINOR", subTh: "140 BPM · เอ ไมเนอร์ · แดนซ์", style: "1990s Eurodance / trance EDM, four-on-the-floor kick, offbeat bass, supersaw stabs, rave piano chords, uplifting breakdown and drop, vintage Roland synths, club mix",
      bpm: 140, key: "A minor", meter: "4/4", voice: "female", lang: "en", mode: "vocal" },
    { name: "Japanese Anime BGM", th: "BGM อนิเมะญี่ปุ่น", sub: "100 BPM · G MAJOR", subTh: "100 BPM · จี เมเจอร์ · บรรเลง", style: "Japanese anime slice-of-life background music, light orchestral strings, glockenspiel, acoustic guitar, flute melody, gentle pizzicato, warm and nostalgic",
      bpm: 100, key: "G major", meter: "4/4", voice: "", lang: "", mode: "instrumental" },
    { name: "Lo-Fi Chill", th: "โลไฟชิล", sub: "78 BPM · F MAJOR", subTh: "78 BPM · เอฟ เมเจอร์ · บรรเลง", style: "Lo-fi chill hip hop beat, dusty swung drums, mellow Rhodes jazz chords, warm upright bass, vinyl crackle, tape saturation, relaxing study vibe",
      bpm: 78, key: "F major", meter: "4/4", voice: "", lang: "", mode: "instrumental" },
  ];

  // official template values (Comfy-Org audio_ace_music_flash.json)
  const TECH_DEFAULTS = { steps: 15, cfg: 1, sampler: "ab3", scheduler: "simple", "score-mode": "abc", "music-temp": 1, "music-topp": 0.95, "abc-temp": 0.7 };
  const NODE_STAGE = { "1": "stage_load", "6": "stage_abc", "7": "stage_encode", "8": "stage_latent", "9": "stage_encode",
    "10": "stage_sample", "11": "stage_decode", "13": "stage_save" };

  // ================================================================== state
  const clientId = sessionStorage.getItem("rmb.client") || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  sessionStorage.setItem("rmb.client", clientId);
  const S = {
    health: null, stats: null, wsOk: false, jobs: [], library: [], progress: {}, current: null,
    playIndex: -1, loop: "off", filter: "", selected: null, peaks: new Map(), vocal: "vocal", variations: 1,
    sentVideo: new Set(), media: [], mediaRoots: {}, mediaLoaded: false, mediaSel: null, theme: "dark",
  };

  // ================================================================== console: build controls
  $("#keyscale").innerHTML = `<option value="">AUTO</option>` +
    KEYS.flatMap((k) => [`<option value="${k} major">${k} MAJOR</option>`, `<option value="${k} minor">${k} MINOR</option>`]).join("");
  $("#language").innerHTML = LANGS.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join("");
  function renderPresets() {
    const active = $("#preset-bank .preset.active");
    const idx = active ? active.dataset.preset : null;
    $("#preset-bank").innerHTML = PRESETS.map((p, i) => `<button type="button" class="preset${String(i) === idx ? " active" : ""}" data-preset="${i}" title="${esc(p.style)}">${esc(lang === "th" ? p.th : p.name)}<small>${esc(lang === "th" ? p.subTh : p.sub)}</small></button>`).join("");
  }
  renderPresets();

  function setSegmented(groupSel, value) {
    $$(`${groupSel} .seg`).forEach((b) => { const on = b.dataset.value === String(value); b.classList.toggle("active", on); b.setAttribute("aria-checked", on); });
  }
  $("#vocal-mode").addEventListener("click", (e) => { const b = e.target.closest(".seg"); if (!b) return; S.vocal = b.dataset.value; setSegmented("#vocal-mode", S.vocal); sync(); });
  $("#variations").addEventListener("click", (e) => { const b = e.target.closest(".seg"); if (!b) return; S.variations = Number(b.dataset.value); setSegmented("#variations", S.variations); sync(); });
  $("#preset-bank").addEventListener("click", (e) => {
    const b = e.target.closest("[data-preset]"); if (!b) return;
    const p = PRESETS[Number(b.dataset.preset)];
    $("#style").value = p.style; $("#bpm").value = p.bpm || ""; $("#keyscale").value = p.key || ""; $("#timesig").value = p.meter || "";
    $("#voice").value = p.voice || ""; $("#language").value = p.lang || ""; S.vocal = p.mode; setSegmented("#vocal-mode", S.vocal);
    $$(".preset").forEach((x) => x.classList.toggle("active", x === b));
    sync();
  });
  $("#dur-quick").addEventListener("click", (e) => { const b = e.target.closest("[data-sec]"); if (!b) return; $("#duration").value = b.dataset.sec; sync(); });
  $("#tag-pills").addEventListener("click", (e) => { const b = e.target.closest("[data-tag]"); if (b) insertTag(b.dataset.tag); });
  $("#seed-dice").addEventListener("click", () => { $("#seed").value = randomSeed(); sync(); });
  $("#tech-reset").addEventListener("click", () => {
    for (const [id, v] of Object.entries(TECH_DEFAULTS)) { const el = $("#" + id); if (el) el.value = v; }
    ensureOption($("#sampler"), "ab3"); ensureOption($("#scheduler"), "simple"); sync();
  });

  function randomSeed() { return Math.floor(Math.random() * 2 ** 31); }
  function ensureOption(sel, v) { if (![...sel.options].some((o) => o.value === v)) sel.add(new Option(v, v)); sel.value = v; }

  function insertTag(tag) {
    const ta = $("#lyrics"); if (ta.disabled) return;
    const { selectionStart: s, selectionEnd: e, value: v } = ta;
    const before = v.slice(0, s);
    const prefix = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const ins = `${prefix}${tag}\n`;
    ta.value = before + ins + v.slice(e);
    ta.selectionStart = ta.selectionEnd = s + ins.length; ta.focus(); sync();
  }

  /** Compose the text that goes into node #2 (Caption). */
  function composeCaption() {
    const parts = [];
    const style = $("#style").value.trim().replace(/[\s,]+$/, "");
    if (style) parts.push(style);
    const bpm = parseInt($("#bpm").value, 10);
    if (bpm) parts.push(`${bpm} BPM`);
    if ($("#timesig").value) parts.push($("#timesig").value);
    if ($("#keyscale").value) parts.push($("#keyscale").value);
    if (S.vocal === "instrumental") {
      parts.push("instrumental, no vocals");
    } else {
      if ($("#voice").value) parts.push(VOICE_TEXT[$("#voice").value]);
      const l = $("#language").value; if (l) parts.push(`${LANG_NAME[l]}-language vocals`);
    }
    return parts.join(", ");
  }

  function uiState() {
    return {
      style: $("#style").value, vocal: S.vocal, bpm: $("#bpm").value, key: $("#keyscale").value, meter: $("#timesig").value,
      voice: $("#voice").value, lang: $("#language").value, lockPlan: $("#lock-plan").checked, lyrics: $("#lyrics").value,
      duration: Number($("#duration").value), variations: S.variations, title: $("#title").value, seed: $("#seed").value,
      seedLock: $("#seed-lock").checked, steps: $("#steps").value, cfg: $("#cfg").value, sampler: $("#sampler").value,
      scheduler: $("#scheduler").value, format: $("#format").value, scoreMode: $("#score-mode").value,
      musicTemp: $("#music-temp").value, musicTopP: $("#music-topp").value, abcTemp: $("#abc-temp").value,
    };
  }

  function loadUi(u) {
    if (!u) return;
    const set = (id, v) => { if (v !== undefined && v !== null) $("#" + id).value = v; };
    set("style", u.style); set("bpm", u.bpm); set("keyscale", u.key); set("timesig", u.meter); set("voice", u.voice); set("language", u.lang);
    set("lyrics", u.lyrics); set("duration", u.duration); set("title", u.title); set("seed", u.seed); set("steps", u.steps); set("cfg", u.cfg);
    set("format", u.format); set("score-mode", u.scoreMode); set("music-temp", u.musicTemp); set("music-topp", u.musicTopP); set("abc-temp", u.abcTemp);
    if (u.sampler) ensureOption($("#sampler"), u.sampler);
    if (u.scheduler) ensureOption($("#scheduler"), u.scheduler);
    if (u.lockPlan !== undefined) $("#lock-plan").checked = !!u.lockPlan;
    if (u.seedLock !== undefined) $("#seed-lock").checked = !!u.seedLock;
    if (u.vocal) { S.vocal = u.vocal; setSegmented("#vocal-mode", S.vocal); }
    if (u.variations) { S.variations = Number(u.variations) || 1; setSegmented("#variations", S.variations); }
    if (!$("#format").value) $("#format").selectedIndex = 0;
    sync();
  }

  /** Restore a library track's patch. Older tracks without a UI snapshot fall back to the raw node values. */
  function loadPatch(track) {
    const s = track.settings || {};
    if (s.ui && Object.keys(s.ui).length) {
      loadUi({ ...s.ui, seed: s.seed, seedLock: true, variations: 1, title: track.title });
    } else {
      loadUi({ style: s.caption || "", bpm: "", key: "", meter: "", voice: "", lang: "", lockPlan: false,
        vocal: s.instrumental || !s.lyrics ? "instrumental" : "vocal", lyrics: s.lyrics || "", duration: s.duration || 60,
        seed: s.seed, seedLock: true, steps: s.steps, cfg: s.cfg, scoreMode: s.score_mode, title: track.title, variations: 1,
        format: s.format ? `${s.format}|${s.quality && s.format !== "flac" && s.format !== "wav" ? s.quality : ""}` : undefined });
    }
    toast(t("patchLoaded"));
    $("#unit-console").classList.remove("collapsed");
    $("#unit-console").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function sync() {
    const inst = S.vocal === "instrumental";
    $("#lyrics").disabled = inst; $("#lyric-lock").hidden = !inst;
    $("#tag-pills").classList.toggle("muted", inst);
    $$(".vocal-only").forEach((el) => { el.style.opacity = inst ? ".35" : "1"; $$("select", el).forEach((s) => { s.disabled = inst; }); });
    const cap = composeCaption();
    $("#caption-out").textContent = cap || "—";
    const n = cap.length + (inst ? 0 : $("#lyrics").value.length);
    const cc = $("#caption-count"); cc.textContent = `${n} / 4096`; cc.style.color = n > 4096 ? "var(--red)" : "";
    const d = Number($("#duration").value);
    $("#dur-val").textContent = clock(d);
    $$("#dur-quick button").forEach((b) => b.classList.toggle("active", Number(b.dataset.sec) === d));
    $("#gen-btn .rec-text").textContent = t("generate") + (S.variations > 1 ? ` ×${S.variations}` : "");
    localStorage.setItem("rmb.patch", JSON.stringify(uiState()));
  }
  $("#console-body").addEventListener("input", sync);
  $("#console-body").addEventListener("change", sync);

  // ================================================================== generate
  $("#console-body").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#form-error"); err.hidden = true;
    const caption = composeCaption();
    const inst = S.vocal === "instrumental";
    if (!$("#style").value.trim() || !caption) { err.textContent = t("captionRequired"); err.hidden = false; $("#style").focus(); return; }
    if (caption.length + (inst ? 0 : $("#lyrics").value.length) > 4096) { err.textContent = t("tooLong"); err.hidden = false; return; }
    if (!$("#seed-lock").checked) $("#seed").value = randomSeed();
    const [fmt, quality] = $("#format").value.split("|");
    const num = (id, def) => { const v = parseFloat($("#" + id).value); return Number.isFinite(v) ? v : def; };
    const bpm = parseInt($("#bpm").value, 10);
    const body = {
      caption, lyrics: inst ? "" : $("#lyrics").value, instrumental: inst, title: $("#title").value.trim(),
      duration: Number($("#duration").value), seed: parseInt($("#seed").value, 10) || 0,
      steps: Math.round(num("steps", 15)), cfg: num("cfg", 1), sampler_name: $("#sampler").value, scheduler: $("#scheduler").value,
      score_mode: $("#score-mode").value, music_temperature: num("music-temp", 1), music_top_p: num("music-topp", 0.95),
      abc_temperature: num("abc-temp", 0.7), lock_plan: $("#lock-plan").checked,
      bpm: bpm || null, keyscale: $("#keyscale").value || null, timesignature: $("#timesig").value || null,
      language: inst ? null : ($("#language").value || null), variations: S.variations,
      format: fmt, quality: quality || "", ui: uiState(), client_id: clientId,
    };
    sync();
    const btn = $("#gen-btn"); btn.disabled = true;
    try {
      const res = await api("/api/generate", { method: "POST", body: JSON.stringify(body) });
      (res.jobs || []).forEach(upsertJob);
      toast(`${t("sent")} · ${(res.jobs || []).length}×`);
      schedulePoll(500); updateLeds();
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false; toast(t("failed"), true);
    } finally { setTimeout(() => { btn.disabled = false; }, 700); }
  });

  // ================================================================== AI COMPOSER (Gemini, runs in the browser)
  const GM_BASE = "https://generativelanguage.googleapis.com/v1beta";
  const GM_DEFAULT = "gemini-2.5-flash";
  const GM_FALLBACK = "gemini-3.8-flash";
  const gmKey = $("#gm-key"), gmModel = $("#gm-model");
  let gmMode = "idea", gmUndo = null, gmPolished = "";
  gmKey.value = localStorage.getItem("rmb.gemini.key") || "";
  gmModel.value = localStorage.getItem("rmb.gemini.model") || GM_DEFAULT;
  gmKey.addEventListener("change", () => localStorage.setItem("rmb.gemini.key", gmKey.value.trim()));
  gmModel.addEventListener("change", () => localStorage.setItem("rmb.gemini.model", gmModel.value.trim() || GM_DEFAULT));
  $("#gm-forget").addEventListener("click", () => { localStorage.removeItem("rmb.gemini.key"); gmKey.value = ""; gmStatus(""); });
  if (localStorage.getItem("rmb.composer.open") === "1") $("#composer").open = true;
  $("#composer").addEventListener("toggle", () => localStorage.setItem("rmb.composer.open", $("#composer").open ? "1" : "0"));
  function gmStatus(msg, err = false) { const el = $("#gm-status"); el.textContent = msg; el.className = "gm-status" + (err ? " err" : ""); }

  $("#gm-mode").addEventListener("click", (e) => {
    const b = e.target.closest(".seg"); if (!b) return;
    gmMode = b.dataset.value; setSegmented("#gm-mode", gmMode);
    $("#gm-pane-idea").hidden = gmMode !== "idea"; $("#gm-pane-polish").hidden = gmMode !== "polish";
    $("#gm-run-label").textContent = t(gmMode === "idea" ? "gmCompose" : "gmPolish");
    $("#gm-result").hidden = true; gmStatus("");
  });

  $("#gm-list").addEventListener("click", async () => {
    const key = gmKey.value.trim(); if (!key) { gmStatus(t("noKey"), true); return; }
    try {
      const res = await fetch(`${GM_BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
      const data = await res.json();
      if (!res.ok) throw new Error((data.error && data.error.message) || res.statusText);
      const names = (data.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent") && /gemini/i.test(m.name))
        .map((m) => m.name.replace(/^models\//, ""));
      $("#gm-models").innerHTML = names.map((n) => `<option value="${esc(n)}"></option>`).join("");
      gmStatus(`${t("models")}: ${names.length}`);
    } catch (ex) { gmStatus(ex.message, true); }
  });

  const IDEA_SCHEMA = {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" }, caption: { type: "STRING" }, lyrics: { type: "STRING" },
      bpm: { type: "INTEGER" }, key: { type: "STRING" }, duration: { type: "INTEGER" },
      language: { type: "STRING" }, voice: { type: "STRING", enum: ["male", "female", "duet", "none"] },
      instrumental: { type: "BOOLEAN" },
    },
    required: ["caption", "lyrics", "bpm", "key", "duration"],
    propertyOrdering: ["title", "caption", "lyrics", "bpm", "key", "duration", "language", "voice", "instrumental"],
  };
  const POLISH_SCHEMA = {
    type: "OBJECT",
    properties: { lyrics: { type: "STRING" }, notes: { type: "STRING" } },
    required: ["lyrics"], propertyOrdering: ["lyrics", "notes"],
  };
  const SECTION_TAGS = "[Intro], [Verse], [Pre-Chorus], [Chorus], [Bridge], [Instrumental Break], [Outro]";

  function ideaPrompt(idea, langPref) {
    const langRule = langPref === "instrumental"
      ? "This is an INSTRUMENTAL track: set lyrics to an empty string, instrumental to true, voice to \"none\" and language to \"\"."
      : langPref === "auto"
        ? "Write the lyrics in the same language as the concept (Thai concept → Thai lyrics), unless the concept asks for another language."
        : `Write the lyrics in ${LANG_NAME[langPref] || langPref}.`;
    const system = [
      "You are a hit songwriter and music producer preparing inputs for the ACE Music V1 Flash text-to-music model (it renders 48 kHz stereo songs from a caption and lyrics).",
      "Return ONLY one JSON object with these fields:",
      "- title: short song title in the lyric language.",
      "- caption: ENGLISH, 25–60 words, comma-separated descriptive phrases: genre and sub-genre, mood, era, instrumentation, drum and bass character, vocal timbre and delivery (e.g. \"clean powerful male vocal, no screaming\"), arrangement arc (intro, build, final chorus), production and mix. Do NOT put BPM, key, time signature or the lyric language in the caption; they are set separately.",
      `- lyrics: section tags on their own lines, chosen from ${SECTION_TAGS}; a blank line between sections; short singable lines (Thai about 6–10 syllables, English about 5–9 syllables); keep matching lines the same length; a memorable chorus hook that repeats; no chord names, no notes, no stage directions, no markdown.`,
      "- bpm: integer tempo that fits the genre (50–200).",
      "- key: musical key written like \"C# minor\" or \"Eb major\".",
      "- duration: integer seconds that fits the song structure (60–300 for a normal song, at most 600).",
      "- language: ISO 639-1 code of the lyrics (th, en, ja, zh, ko …).",
      "- voice: male, female, duet or none.",
      "- instrumental: true only when there are no lyrics.",
      "Size the lyrics to the duration: roughly two sung lines per 8 seconds of vocals at a medium tempo.",
      langRule,
    ].join("\n");
    return { system, user: `Song concept:\n${idea}` };
  }

  function polishPrompt(lyrics, notes) {
    const system = [
      "You are a professional lyric editor preparing lyrics for the ACE Music V1 Flash singing model.",
      "Polish the lyrics so the model sings every line smoothly without rushing or cramming:",
      "- Keep the original language, story, imagery and the chorus hook.",
      "- Balance syllable counts: lines in the same section (and matching lines in repeated sections) should have similar lengths; split or trim lines longer than about 12 syllables.",
      "- Strengthen rhyme at line ends (for Thai, use natural สัมผัส vowel rhyme between phrases); avoid awkward word order.",
      `- Every section starts with a tag on its own line, chosen from ${SECTION_TAGS}; add missing tags, fix wrong ones, keep a blank line between sections.`,
      "- Remove anything that is not sung text (titles, notes, chords, markdown).",
      "Return ONLY a JSON object: { \"lyrics\": the polished lyrics, \"notes\": one or two short sentences, in the lyrics' language, on what you changed }.",
    ].join("\n");
    const ctx = [`Musical style: ${composeCaption() || "unspecified"}`];
    const bpm = parseInt($("#bpm").value, 10); if (bpm) ctx.push(`Tempo: ${bpm} BPM (fit syllables to this tempo)`);
    if (notes) ctx.push(`Extra notes from the songwriter: ${notes}`);
    return { system, user: `${ctx.join("\n")}\n\nLyrics to polish:\n${lyrics}` };
  }

  async function gemini(model, key, prompt, schema, useSchema = true) {
    const generationConfig = { temperature: schema === POLISH_SCHEMA ? 0.6 : 0.95, responseMimeType: "application/json" };
    if (useSchema) generationConfig.responseSchema = schema;
    const res = await fetch(`${GM_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt.system }] },
        contents: [{ role: "user", parts: [{ text: prompt.user }] }],
        generationConfig,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = new Error((data.error && data.error.message) || `${res.status} ${res.statusText}`);
      e.status = res.status; throw e;
    }
    const cand = (data.candidates || [])[0];
    const text = (((cand || {}).content || {}).parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
    if (!text) throw new Error(`Empty response${cand && cand.finishReason ? ` (${cand.finishReason})` : ""}${data.promptFeedback ? ` ${JSON.stringify(data.promptFeedback)}` : ""}`);
    return parseJson(text);
  }

  function parseJson(text) {
    let s = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    try { return JSON.parse(s); } catch { /* fall through */ }
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error("Gemini did not return JSON");
  }

  /** Try the chosen model; on a schema error retry without the schema; if the model is unavailable, fall back once. */
  async function callGemini(prompt, schema) {
    const key = gmKey.value.trim();
    let model = gmModel.value.trim() || GM_DEFAULT;
    const attempt = async (m) => {
      try { return await gemini(m, key, prompt, schema, true); }
      catch (ex) {
        if (ex.status === 400 && /schema|response_?schema|responseSchema/i.test(ex.message)) return gemini(m, key, prompt, schema, false);
        throw ex;
      }
    };
    try { return { data: await attempt(model), model }; }
    catch (ex) {
      const unavailable = ex.status === 404 || (ex.status === 403 && /model/i.test(ex.message)) || /not found|no longer available|not supported for generateContent/i.test(ex.message);
      if (unavailable && model !== GM_FALLBACK) {
        gmStatus(`${model}: ${t("gmFallback")} ${GM_FALLBACK}…`);
        model = GM_FALLBACK;
        return { data: await attempt(model), model };
      }
      throw ex;
    }
  }

  function normalizeKey(k) {
    const m = String(k || "").trim().match(/^([A-Ga-g])\s*([#♯b♭]?)\s*(major|maj|minor|min|m)?\b/i);
    if (!m) return "";
    const acc = m[2] === "♯" ? "#" : m[2] === "♭" ? "b" : m[2];
    const mode = m[3] && /^m(in(or)?)?$/i.test(m[3]) && m[3] !== "M" ? "minor" : "major";
    return `${m[1].toUpperCase()}${acc} ${mode}`;
  }
  function normalizeLang(l) {
    const v = String(l || "").trim().toLowerCase(); if (!v) return "";
    if (LANG_NAME[v]) return v;
    const byName = Object.entries(LANG_NAME).find(([, n]) => n.toLowerCase() === v || v.startsWith(n.toLowerCase()));
    if (byName) return byName[0];
    if (v.includes("ไทย")) return "th";
    return "";
  }
  function flashModules(sel) { $$(sel).forEach((m) => { m.classList.remove("flash"); void m.offsetWidth; m.classList.add("flash"); }); }

  function applyIdea(r) {
    gmUndo = uiState();
    const instrumental = !!r.instrumental || !String(r.lyrics || "").replace(/\[[^\]]*\]/g, "").trim();
    $("#style").value = String(r.caption || "").trim();
    $("#bpm").value = Number.isFinite(+r.bpm) && +r.bpm >= 30 && +r.bpm <= 300 ? Math.round(+r.bpm) : "";
    const key = normalizeKey(r.key);
    if (key) { const sel = $("#keyscale"); if (![...sel.options].some((o) => o.value === key)) sel.add(new Option(key.toUpperCase(), key)); sel.value = key; } else $("#keyscale").value = "";
    $("#timesig").value = "";
    if (Number.isFinite(+r.duration)) $("#duration").value = Math.min(600, Math.max(15, Math.round(+r.duration / 5) * 5));
    S.vocal = instrumental ? "instrumental" : "vocal"; setSegmented("#vocal-mode", S.vocal);
    if (!instrumental) {
      $("#lyrics").value = String(r.lyrics || "").trim();
      $("#voice").value = ["male", "female", "duet"].includes(r.voice) ? r.voice : "";
      $("#language").value = normalizeLang(r.language);
    }
    if (r.title) $("#title").value = String(r.title).slice(0, 80);
    $$(".preset").forEach((x) => x.classList.remove("active"));
    sync();
    flashModules("#console-body > .module:not(.composer)");
  }

  function showResult(title, model, grid, body) {
    $("#gm-result-title").textContent = title;
    $("#gm-result-model").textContent = model;
    $("#gm-result-grid").innerHTML = grid.map(([k, v, wide]) => `<div class="${wide ? "wide" : ""}">${esc(k)}<b>${esc(v)}</b></div>`).join("");
    $("#gm-out").textContent = body;
    $("#gm-result").hidden = false;
  }

  $("#gm-run").addEventListener("click", async () => {
    const key = gmKey.value.trim();
    if (!key) { gmStatus(t("noKey"), true); gmKey.focus(); return; }
    localStorage.setItem("rmb.gemini.key", key);
    const btn = $("#gm-run");
    let prompt, schema;
    if (gmMode === "idea") {
      const idea = $("#gm-idea").value.trim();
      if (!idea) { gmStatus(t("gmNeedIdea"), true); $("#gm-idea").focus(); return; }
      prompt = ideaPrompt(idea, $("#gm-idea-lang").value); schema = IDEA_SCHEMA;
    } else {
      const lyrics = $("#lyrics").value.trim();
      if (!lyrics || S.vocal === "instrumental") { gmStatus(t("gmNeedLyrics"), true); return; }
      prompt = polishPrompt(lyrics, $("#gm-notes").value.trim()); schema = POLISH_SCHEMA;
    }
    btn.disabled = true; btn.classList.add("busy"); gmStatus(t("writing"));
    try {
      const { data, model } = await callGemini(prompt, schema);
      if (gmMode === "idea") {
        if (!data || typeof data.caption !== "string" || !data.caption.trim()) throw new Error("Gemini returned no caption");
        applyIdea(data);
        showResult(t("gmIdeaDone"), model, [
          ["TITLE", data.title || "—", true], ["BPM", data.bpm ?? "—"], ["KEY", normalizeKey(data.key) || data.key || "—"],
          ["DURATION", data.duration ? `${data.duration}s` : "—"], ["LANG", data.instrumental ? "BGM" : (data.language || "—")],
          ["VOICE", data.voice || "—"], ["CAPTION", data.caption, true],
        ], data.instrumental ? "(instrumental)" : String(data.lyrics || ""));
        $("#gm-polish-actions").hidden = true; $("#gm-undo").hidden = false;
        gmStatus(t("gmApplied")); toast(t("gmApplied"));
        if ($("#gm-autorender").checked) setTimeout(() => $("#gen-btn").click(), 300);
      } else {
        gmPolished = String((data && data.lyrics) || "").trim();
        if (!gmPolished) throw new Error("Gemini returned no lyrics");
        showResult(t("gmPolishDone"), model, [["NOTES", data.notes || "—", true]], gmPolished);
        $("#gm-polish-actions").hidden = false;
        gmStatus(t("done"));
      }
    } catch (ex) {
      gmStatus(ex.message, true);
    } finally { btn.disabled = false; btn.classList.remove("busy"); }
  });

  $("#gm-apply").addEventListener("click", () => {
    if (!gmPolished) return;
    gmUndo = uiState();
    $("#lyrics").value = gmPolished; sync(); flashModules("#lyric-module");
    $("#gm-undo").hidden = false; toast(t("gmApplied"));
  });
  $("#gm-undo").addEventListener("click", () => { if (gmUndo) { loadUi(gmUndo); gmUndo = null; $("#gm-undo").hidden = true; toast(t("gmUndone")); } });

  // ================================================================== jobs / queue
  function upsertJob(job) {
    const i = S.jobs.findIndex((j) => j.prompt_id === job.prompt_id);
    if (i >= 0) S.jobs[i] = { ...S.jobs[i], ...job }; else S.jobs.unshift(job);
    renderQueue();
  }
  const isActive = (j) => ["queued", "running", "saving"].includes(j.status);

  function renderQueue() {
    const ul = $("#queue-list"); if (!ul) return;
    const list = S.jobs.slice(0, 15);
    if (!list.length) { ul.innerHTML = `<li class="empty">${esc(t("queueEmpty"))}</li>`; renderMeter(); return; }
    ul.innerHTML = list.map((j) => {
      const s = j.settings || {}, p = S.progress[j.prompt_id];
      let sub = `≤${shortTime(s.duration)} · ${s.instrumental ? "BGM" : "VOCAL"} · SEED ${j.seed}`;
      if (j.status === "running" && p && p.stage) sub = `${t(p.stage)}${p.max ? ` ${p.value}/${p.max}` : ""} · ${sub}`;
      const acts = [];
      if (isActive(j) && j.status !== "saving") acts.push(`<button class="pl-mini" data-cancel="${esc(j.prompt_id)}">${esc(t("cancel"))}</button>`);
      if (j.status === "done" && j.tracks && j.tracks[0]) acts.push(`<button class="pl-mini" data-playname="${esc(j.tracks[0])}">▶ ${esc(t("play"))}</button>`);
      acts.push(`<button class="pl-mini" data-reusejob="${esc(j.prompt_id)}">${esc(t("reuse"))}</button>`);
      return `<li class="q-item"><div class="q-top"><span class="q-title" title="${esc(s.caption)}">${esc(j.title || (s.caption || "").slice(0, 60))}</span>
        <span class="q-state ${esc(j.status)}">${esc(t("st_" + j.status))}</span></div>
        <div class="q-sub">${esc(sub)}</div>${j.error ? `<div class="q-err">${esc(j.error)}</div>` : ""}
        <div class="q-actions">${acts.join("")}</div></li>`;
    }).join("");
    renderMeter();
  }

  function renderMeter() {
    const running = S.jobs.find((j) => j.status === "running") || S.jobs.find((j) => j.status === "saving");
    const bar = $("#render-fill").parentElement;
    const pending = S.jobs.filter((j) => j.status === "queued").length;
    if (!running) {
      bar.classList.toggle("indet", pending > 0);
      $("#render-fill").style.width = "0%";
      $("#render-pct").textContent = pending ? `${t("st_queued")} ${pending}` : t("idle");
      $("#render-stage").textContent = pending ? "…" : "—";
      return;
    }
    const p = S.progress[running.prompt_id] || {};
    const pct = p.max ? Math.round((p.value / p.max) * 100) : null;
    bar.classList.toggle("indet", pct === null);
    $("#render-fill").style.width = `${pct ?? 0}%`;
    $("#render-pct").textContent = running.status === "saving" ? t("st_saving") : pct === null ? t("st_running") : `${p.value}/${p.max} ${pct}%`;
    $("#render-stage").textContent = `${running.status === "saving" ? t("st_saving") : t(p.stage || "stage_load")} · ${(running.title || running.settings.caption || "").slice(0, 70)}${pending ? ` · +${pending} ${t("st_queued")}` : ""}`;
  }

  $("#queue-list").addEventListener("click", async (e) => {
    const c = e.target.closest("[data-cancel]");
    if (c) { try { await api(`/api/jobs/${c.dataset.cancel}`, { method: "DELETE" }); schedulePoll(300); } catch (ex) { toast(ex.message, true); } return; }
    const r = e.target.closest("[data-reusejob]");
    if (r) { const j = S.jobs.find((x) => x.prompt_id === r.dataset.reusejob); if (j) loadPatch({ settings: { ...j.settings, seed: j.seed }, title: j.title }); return; }
    const p = e.target.closest("[data-playname]");
    if (p) { await loadLibrary(); const i = S.library.findIndex((x) => x.name === p.dataset.playname); if (i >= 0) playIndex(i); }
  });
  $("#btn-interrupt").addEventListener("click", async () => {
    try { await api("/api/interrupt", { method: "POST" }); toast(t("interrupted")); schedulePoll(400); } catch (ex) { toast(ex.message, true); }
  });

  let pollTimer = null;
  function schedulePoll(ms = 3000) { clearTimeout(pollTimer); pollTimer = setTimeout(pollJobs, ms); }
  async function pollJobs() {
    try {
      const before = new Map(S.jobs.map((j) => [j.prompt_id, j.status]));
      const list = await api("/api/jobs");
      S.jobs = list;
      const fresh = [];
      for (const j of list) {
        const was = before.get(j.prompt_id);
        if (j.status === "done" && was && was !== "done") fresh.push(j);
        if (j.status === "error" && was && was !== "error") toast(`${t("failed")}: ${j.error}`, true);
      }
      renderQueue();
      if (fresh.length) {
        toast(t("saved"));
        await loadLibrary();
        if (audio.paused && fresh[0].tracks && fresh[0].tracks[0]) {
          const i = S.library.findIndex((x) => x.name === fresh[0].tracks[0]);
          if (i >= 0) playIndex(i);
        }
      }
      schedulePoll(list.some(isActive) ? 2000 : 15000);
    } catch { schedulePoll(8000); }
    updateLeds();
  }

  // ================================================================== websocket (live progress)
  let ws, wsRetry = 1000;
  function connectWs() {
    try {
      const proto = location.protocol === "https:" ? "wss" : "ws";
      ws = new WebSocket(`${proto}://${location.host}/ws?clientId=${encodeURIComponent(clientId)}`);
      ws.onopen = () => { S.wsOk = true; wsRetry = 1000; updateLeds(); };
      ws.onclose = () => { S.wsOk = false; updateLeds(); setTimeout(connectWs, wsRetry); wsRetry = Math.min(wsRetry * 2, 15000); };
      ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
      ws.onmessage = (ev) => {
        if (typeof ev.data !== "string") return;
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        onWs(m.type, m.data || {});
      };
    } catch { S.wsOk = false; setTimeout(connectWs, wsRetry); wsRetry = Math.min(wsRetry * 2, 15000); }
  }
  function markJob(pid, status, error) {
    const j = S.jobs.find((x) => x.prompt_id === pid);
    if (!j || j.status === "done") return;
    j.status = status; if (error) j.error = error; renderQueue();
  }
  function onWs(type, d) {
    const pid = d.prompt_id;
    wsToLog(type, d);
    switch (type) {
      case "execution_start": S.progress[pid] = { stage: "stage_load" }; markJob(pid, "running"); break;
      case "executing":
        if (d.node == null) schedulePoll(300);
        else if (pid) { S.progress[pid] = { stage: NODE_STAGE[String(d.node)] || (S.progress[pid] || {}).stage }; markJob(pid, "running"); }
        break;
      case "progress":
        if (pid) { S.progress[pid] = { stage: NODE_STAGE[String(d.node)] || (S.progress[pid] || {}).stage, value: d.value, max: d.max }; markJob(pid, "running"); }
        break;
      case "execution_success": markJob(pid, "saving"); schedulePoll(300); break;
      case "execution_error": markJob(pid, "error", d.exception_message || "ComfyUI error"); schedulePoll(300); break;
      case "execution_interrupted": markJob(pid, "cancelled"); schedulePoll(300); break;
      case "rmb_error": S.wsOk = false; break;
      default: break;
    }
    updateLeds();
  }

  // ================================================================== health / telemetry LEDs
  async function checkHealth() {
    try { S.health = await api("/api/health"); } catch { S.health = { comfy: false }; }
    if (S.health) {
      $("#ckpt-name").textContent = S.health.checkpoint || "—";
      $("#ckpt-name").title = S.health.checkpoint || "";
      if (S.health.output_dir) $("#pl-path").textContent = S.health.output_dir;
    }
    updateLeds();
    setTimeout(checkHealth, S.health && S.health.comfy ? 30000 : 5000);
  }
  async function pollStats() {
    try { S.stats = await api("/api/stats"); } catch { S.stats = { comfy: false }; }
    const dev = S.stats && S.stats.devices && S.stats.devices[0];
    if (dev && dev.vram_total) {
      const used = dev.vram_total - (dev.vram_free || 0);
      $("#gpu-name").textContent = (dev.name || "GPU").replace(/^cuda:\d+\s*/, "").replace(/\s*:\s*cudaMallocAsync/, "");
      $("#vram-text").textContent = `${(used / 2 ** 30).toFixed(1)}/${(dev.vram_total / 2 ** 30).toFixed(1)} GB`;
      $("#vram-fill").style.width = `${Math.min(100, (used / dev.vram_total) * 100)}%`;
    }
    renderMonitor();
    updateLeds();
    setTimeout(pollStats, 5000);
  }
  async function loadOptions() {
    try {
      const o = await api("/api/options");
      const fill = (sel, list, keep) => { const cur = keep || sel.value; sel.innerHTML = list.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join(""); ensureOption(sel, cur); };
      const saved = JSON.parse(localStorage.getItem("rmb.patch") || "{}");
      fill($("#sampler"), o.samplers || ["ab3"], saved.sampler || "ab3");
      fill($("#scheduler"), o.schedulers || ["simple"], saved.scheduler || "simple");
    } catch { /* keep defaults */ }
  }
  function updateLeds() {
    const h = S.health, online = !!(h && h.comfy) && !(S.stats && S.stats.comfy === false);
    const rendering = S.jobs.some((j) => j.status === "running" || j.status === "saving");
    const ready = $("#led-ready"), render = $("#led-render"), link = $("#led-link");
    ready.className = "led led-green" + (online ? " on" + (rendering ? "" : " pulse") : "");
    render.className = "led led-amber" + (rendering ? " on blink" : (S.jobs.some((j) => j.status === "queued") ? " on" : ""));
    link.className = "led led-red" + (!online || !S.wsOk ? " on blink" : "");
    let title = online ? t("ready") : t("offline");
    if (h && h.checkpoint_found === false) { title = t("noCkpt"); ready.className = "led led-green"; render.className = "led led-amber on blink"; }
    ready.parentElement.title = title;
    const dr = $("#d-led-ready"), dre = $("#d-led-render"), dl = $("#d-led-link");
    if (dr) {
      dr.className = ready.className.replace(" pulse", " blink-slow");
      dre.className = render.className; dl.className = link.className;
      const q = S.jobs.filter((j) => j.status === "queued").length;
      $("#d-status-text").textContent = [online ? t("stOnline") : t("stOffline"), !S.wsOk && online ? t("stWsDown") : "",
        rendering ? t("ledRender") : "", q ? `${q} ${t("pending")}` : ""].filter(Boolean).join(" · ");
    }
    if (h && !h.comfy && h.error) link.parentElement.title = h.error;
    renderMeter();
  }

  // ================================================================== library / playlist
  async function loadLibrary() {
    try { S.library = await api("/api/library"); } catch (ex) { toast(ex.message, true); }
    if (S.current) S.playIndex = S.library.findIndex((x) => x.name === S.current.name);
    renderPlaylist();
  }
  function trackLen(tr) { return tr.duration_sec || (tr.settings && tr.settings.duration) || 0; }
  function renderPlaylist() {
    const ol = $("#playlist"); if (!ol) return;
    const f = S.filter.toLowerCase();
    const rows = S.library.map((tr, i) => ({ tr, i })).filter(({ tr }) => !f || tr.title.toLowerCase().includes(f) || tr.name.toLowerCase().includes(f)
      || ((tr.settings || {}).caption || "").toLowerCase().includes(f));
    if (!rows.length) ol.innerHTML = `<li class="empty">${esc(t("libEmpty"))}</li>`;
    else ol.innerHTML = rows.map(({ tr, i }) => {
      const s = tr.settings || {};
      const cls = ["pl-row", S.current && S.current.name === tr.name ? "current" : "", S.selected === tr.name ? "selected" : ""].join(" ");
      const tags = [s.ui && s.ui.bpm ? `${s.ui.bpm} BPM` : "", s.ui && s.ui.key ? s.ui.key : "", s.instrumental ? "BGM" : "VOCAL", `SEED ${s.seed ?? "?"}`].filter(Boolean).join(" · ");
      const len = tr.duration_sec ? shortTime(tr.duration_sec) : `≤${shortTime(s.duration || 0)}`;
      return `<li class="${cls}" data-i="${i}">
        <span class="pl-idx">${pad(i + 1)}.</span>
        <span class="pl-name" title="${esc(tr.name)}">${esc(tr.title)}<small>${esc(tr.name)} · ${esc(tags)}</small></span>
        <span class="pl-time">${esc(len)}</span>
        <span class="pl-acts">
          <button type="button" data-act="play" title="${esc(t("playTip"))}">▶</button>
          <a href="${esc(tr.url)}?download=true" download="${esc(tr.name)}" title="${esc(t("dlTip2"))}">⤓</a>
          <button type="button" data-act="patch" title="${esc(t("patchTip"))}">⎘</button>
          <button type="button" data-act="video" class="vid${S.sentVideo.has(tr.name) ? " sent" : ""}" title="${esc(t("sendVideo"))}">🎬</button>
          <button type="button" data-act="del" class="del" title="${esc(t("delTip"))}">✕</button>
        </span></li>`;
    }).join("");
    const total = S.library.reduce((a, tr) => a + (tr.duration_sec || 0), 0);
    $("#pl-count").textContent = `${S.library.length} ${t("tracks")}`;
    $("#pl-total").textContent = shortTime(total);
  }
  $("#playlist").addEventListener("click", async (e) => {
    const row = e.target.closest(".pl-row"); if (!row) return;
    const i = Number(row.dataset.i), tr = S.library[i]; if (!tr) return;
    const act = (e.target.closest("[data-act]") || {}).dataset?.act;
    if (e.target.closest("a")) return;
    if (act === "play") { playIndex(i); return; }
    if (act === "patch") { loadPatch(tr); return; }
    if (act === "video") {
      const b = e.target.closest("[data-act]"); b.disabled = true;
      try {
        const r = await api(`/api/library/${encodeURIComponent(tr.name)}/send-to-video`, { method: "POST" });
        S.sentVideo.add(tr.name); toast(`${t("sentVideo")} · ${r.name}${r.converted ? ` (${t("converted")})` : ""}`);
        renderPlaylist(); if (S.mediaLoaded) loadMedia();
      } catch (ex) { toast(ex.message, true); } finally { b.disabled = false; }
      return;
    }
    if (act === "del") {
      if (!window.confirm(t("confirmDelete"))) return;
      try {
        await api(`/api/library/${encodeURIComponent(tr.name)}`, { method: "DELETE" });
        if (S.current && S.current.name === tr.name) stopPlayback(true);
        S.peaks.delete(tr.name); await loadLibrary();
      } catch (ex) { toast(ex.message, true); }
      return;
    }
    S.selected = tr.name; renderPlaylist();
  });
  $("#playlist").addEventListener("dblclick", (e) => { const row = e.target.closest(".pl-row"); if (row && !e.target.closest(".pl-acts")) playIndex(Number(row.dataset.i)); });
  $("#pl-refresh").addEventListener("click", loadLibrary);
  $("#pl-search").addEventListener("input", (e) => { S.filter = e.target.value; renderPlaylist(); });

  // ================================================================== player
  const audio = $("#audio");
  let actx = null, analyser = null, freq = null;
  function ensureGraph() {
    if (actx) { if (actx.state === "suspended") actx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC();
    analyser = actx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.78;
    const src = actx.createMediaElementSource(audio); src.connect(analyser); analyser.connect(actx.destination);
    freq = new Uint8Array(analyser.frequencyBinCount);
  }

  function playIndex(i) {
    const tr = S.library[i]; if (!tr) return;
    ensureGraph();
    S.playIndex = i; S.current = tr; S.selected = tr.name;
    audio.src = tr.url; audio.playbackRate = Number($("#speed").value);
    audio.play().catch(() => { /* autoplay policy: user can press PLAY */ });
    updateNowPlaying(); renderPlaylist(); loadPeaks(tr);
    if ("mediaSession" in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: tr.title, artist: "RMB · ACE Music Flash" });
  }
  function stopPlayback(unload = false) {
    audio.pause(); try { audio.currentTime = 0; } catch { /* ignore */ }
    if (unload) { audio.removeAttribute("src"); audio.load(); S.current = null; S.playIndex = -1; updateNowPlaying(); }
    setState("STOP");
  }
  function step(dir) {
    if (!S.library.length) return;
    let i = S.playIndex + dir;
    if (i < 0) i = S.loop === "all" ? S.library.length - 1 : 0;
    if (i >= S.library.length) { if (S.loop === "all") i = 0; else { stopPlayback(); return; } }
    playIndex(i);
  }
  function setState(s) { $("#lcd-state").textContent = s; $("#btn-play").classList.toggle("lit", s === "PLAY"); $("#btn-pause").classList.toggle("lit", s === "PAUSE"); }

  function updateNowPlaying() {
    const tr = S.current;
    if (!tr) {
      $("#marquee-text").textContent = t("marqueeIdle");
      ["#meta-bpm", "#meta-key", "#meta-seed", "#meta-len"].forEach((s) => { $(s).textContent = "---"; });
      $("#lcd-format").textContent = "---"; $("#lcd-index").textContent = `--/${pad(S.library.length)}`;
      $("#time-cur").textContent = "00:00"; $("#time-dur").textContent = "00:00"; $("#wave-hint").hidden = false;
      $("#btn-dl").removeAttribute("href"); drawWave(); return;
    }
    const s = tr.settings || {}, u = s.ui || {};
    const style = (u.style || s.caption || "").replace(/\s+/g, " ").slice(0, 140);
    const bits = [`${pad(S.playIndex + 1)}. ${tr.title}`, style && `STYLE: ${style}`, u.bpm && `${u.bpm} BPM`, u.key && `KEY ${u.key}`,
      u.meter && u.meter, s.instrumental ? "INSTRUMENTAL" : (u.lang ? `${(LANG_NAME[u.lang] || u.lang).toUpperCase()} VOCALS` : "VOCAL")].filter(Boolean);
    $("#marquee-text").textContent = `*** ${bits.join(" *** ")} ***`;
    $("#meta-bpm").textContent = u.bpm || "AUTO"; $("#meta-key").textContent = (u.key || "AUTO").toUpperCase();
    $("#meta-seed").textContent = s.seed ?? "---"; $("#meta-len").textContent = tr.duration_sec ? shortTime(tr.duration_sec) : "---";
    $("#lcd-format").textContent = (tr.name.split(".").pop() || "").toUpperCase();
    $("#lcd-index").textContent = `${pad(S.playIndex + 1)}/${pad(S.library.length)}`;
    $("#btn-dl").href = `${tr.url}?download=true`; $("#btn-dl").setAttribute("download", tr.name);
    $("#wave-hint").hidden = true;
  }

  $("#btn-play").addEventListener("click", () => {
    ensureGraph();
    if (!audio.src || !S.current) { const i = S.library.findIndex((x) => x.name === S.selected); playIndex(i >= 0 ? i : 0); return; }
    audio.play().catch(() => {});
  });
  $("#btn-pause").addEventListener("click", () => { if (!audio.src) return; if (audio.paused) audio.play().catch(() => {}); else audio.pause(); });
  $("#btn-stop").addEventListener("click", () => stopPlayback(false));
  $("#btn-prev").addEventListener("click", () => { if (audio.currentTime > 3) audio.currentTime = 0; else step(-1); });
  $("#btn-next").addEventListener("click", () => step(1));
  const LOOPS = ["off", "all", "one"];
  $("#btn-loop").addEventListener("click", () => {
    S.loop = LOOPS[(LOOPS.indexOf(S.loop) + 1) % LOOPS.length]; localStorage.setItem("rmb.loop", S.loop); renderLoop();
  });
  function renderLoop() {
    $("#lcd-loop").textContent = `LOOP ${S.loop.toUpperCase()}`;
    $("#loop-label").textContent = S.loop === "off" ? "LOOP" : S.loop === "all" ? "LOOP ALL" : "LOOP 1";
    $("#btn-loop").classList.toggle("lit", S.loop !== "off");
  }
  const vol = $("#volume"), speed = $("#speed");
  vol.addEventListener("input", () => { audio.volume = Number(vol.value); $("#vol-val").textContent = Math.round(vol.value * 100); localStorage.setItem("rmb.vol", vol.value); });
  speed.addEventListener("input", () => { audio.playbackRate = Number(speed.value); $("#speed-val").textContent = `${Number(speed.value).toFixed(2)}×`; });
  speed.addEventListener("dblclick", () => { speed.value = 1; speed.dispatchEvent(new Event("input")); });

  audio.addEventListener("play", () => setState("PLAY"));
  audio.addEventListener("pause", () => { if (audio.currentTime > 0 && !audio.ended) setState("PAUSE"); });
  audio.addEventListener("loadedmetadata", () => {
    $("#time-dur").textContent = clock(audio.duration);
    if (S.current && !S.current.duration_sec && isFinite(audio.duration)) { S.current.duration_sec = audio.duration; $("#meta-len").textContent = shortTime(audio.duration); renderPlaylist(); }
  });
  audio.addEventListener("timeupdate", () => { $("#time-cur").textContent = clock(audio.currentTime); });
  audio.addEventListener("ended", () => { if (S.loop === "one") { audio.currentTime = 0; audio.play().catch(() => {}); } else step(1); });
  audio.addEventListener("error", () => { if (audio.getAttribute("src")) toast("Audio could not be loaded", true); });

  // ---------- waveform (seek bar) ----------
  async function loadPeaks(tr) {
    if (S.peaks.has(tr.name)) { drawWave(); return; }
    S.peaks.set(tr.name, null); drawWave();
    try {
      ensureGraph(); if (!actx) return;
      const buf = await (await fetch(tr.url)).arrayBuffer();
      const decoded = await new Promise((res, rej) => { const p = actx.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); });
      const N = 1200, ch0 = decoded.getChannelData(0), ch1 = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : ch0;
      const block = Math.max(1, Math.floor(ch0.length / N)), peaks = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        let m = 0; const start = i * block, end = Math.min(ch0.length, start + block);
        for (let j = start; j < end; j += 8) { const v = Math.max(Math.abs(ch0[j]), Math.abs(ch1[j])); if (v > m) m = v; }
        peaks[i] = m;
      }
      S.peaks.set(tr.name, peaks);
    } catch { S.peaks.delete(tr.name); }
    drawWave();
  }
  const wave = $("#waveform");
  function fitCanvas(c) {
    const dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext("2d"); if (g) g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [g, w, h];
  }
  function drawWave() {
    const [g, w, h] = fitCanvas(wave); if (!g) return;
    g.clearRect(0, 0, w, h);
    const peaks = S.current ? S.peaks.get(S.current.name) : null;
    const prog = audio.duration ? audio.currentTime / audio.duration : 0;
    const bars = Math.max(60, Math.floor(w / 3)), bw = w / bars, mid = h / 2;
    for (let i = 0; i < bars; i++) {
      let v;
      if (peaks) { const a = Math.floor((i / bars) * peaks.length), b = Math.max(a + 1, Math.floor(((i + 1) / bars) * peaks.length)); v = 0; for (let k = a; k < b; k++) v = Math.max(v, peaks[k]); }
      else v = S.current ? 0.08 + 0.05 * Math.sin(i * 0.4 + performance.now() / 300) : 0.03;
      const bh = Math.max(1, Math.min(1, v) * (h - 6));
      const played = i / bars < prog;
      g.fillStyle = played ? "#22C55E" : "rgba(34,197,94,.28)";
      if (played) { g.shadowColor = "#22C55E"; g.shadowBlur = 6; } else g.shadowBlur = 0;
      g.fillRect(i * bw + 0.5, mid - bh / 2, Math.max(1, bw - 1), bh);
    }
    g.shadowBlur = 0;
    if (S.current) { g.fillStyle = "#F59E0B"; g.fillRect(Math.round(prog * w) - 1, 0, 2, h); }
  }
  let seeking = false;
  function seekFromEvent(e) {
    if (!audio.duration) return;
    const r = wave.getBoundingClientRect();
    const x = Math.min(Math.max(0, (e.clientX ?? (e.touches && e.touches[0].clientX)) - r.left), r.width);
    audio.currentTime = (x / r.width) * audio.duration; drawWave();
  }
  wave.addEventListener("pointerdown", (e) => { seeking = true; wave.setPointerCapture(e.pointerId); seekFromEvent(e); });
  wave.addEventListener("pointermove", (e) => { if (seeking) seekFromEvent(e); });
  wave.addEventListener("pointerup", () => { seeking = false; });
  wave.addEventListener("pointercancel", () => { seeking = false; });

  // ---------- spectrum analyzer ----------
  const spec = $("#spectrum");
  let capH = [];
  function drawSpectrum() {
    const [g, w, h] = fitCanvas(spec);
    if (g) {
      g.clearRect(0, 0, w, h);
      const bars = Math.max(16, Math.min(64, Math.floor(w / 10)));
      const bw = w / bars, segH = 4, gap = 1.5;
      if (capH.length !== bars) capH = new Array(bars).fill(0);
      const live = analyser && !audio.paused;
      if (live) analyser.getByteFrequencyData(freq);
      const now = performance.now() / 1000;
      const nyq = actx ? actx.sampleRate / 2 : 24000;
      for (let i = 0; i < bars; i++) {
        let v;
        if (live) {
          // log-spaced bands 20 Hz … 20 kHz
          const f0 = 20 * Math.pow(1000, i / bars), f1 = 20 * Math.pow(1000, (i + 1) / bars);
          const a = Math.floor((f0 / nyq) * freq.length), b = Math.max(a + 1, Math.ceil((f1 / nyq) * freq.length));
          let m = 0; for (let k = a; k < Math.min(b, freq.length); k++) m = Math.max(m, freq[k]);
          v = m / 255;
        } else v = 0.04 + 0.03 * (1 + Math.sin(now * 2 + i * 0.5));
        const level = v * h;
        const segs = Math.floor(level / (segH + gap));
        for (let s = 0; s < segs; s++) {
          const y = h - (s + 1) * (segH + gap);
          const r = 1 - y / h;
          g.fillStyle = r > 0.82 ? "#EF4444" : r > 0.6 ? "#F59E0B" : "#22C55E";
          g.globalAlpha = live ? 0.95 : 0.35;
          g.fillRect(i * bw + 1, y, bw - 2, segH);
        }
        capH[i] = Math.max(level, capH[i] - h * 0.012);
        if (live && capH[i] > 2) { g.globalAlpha = 1; g.fillStyle = "#06B6D4"; g.fillRect(i * bw + 1, h - capH[i] - 2, bw - 2, 2); }
      }
      g.globalAlpha = 1;
    }
    if (!audio.paused || seeking) drawWave();
    requestAnimationFrame(drawSpectrum);
  }
  window.addEventListener("resize", drawWave);

  document.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
    if (e.code === "Space") { e.preventDefault(); $("#btn-pause").click(); }
    else if (e.key === "x" || e.key === "X") $("#btn-play").click();
    else if (e.key === "v" || e.key === "V") $("#btn-stop").click();
    else if (e.key === "z" || e.key === "Z") $("#btn-prev").click();
    else if (e.key === "b" || e.key === "B") $("#btn-next").click();
  });

  // ================================================================== rack collapse
  $$(".unit").forEach((unit) => {
    const btn = $(".collapse-btn", unit);
    const key = `rmb.collapsed.${unit.id}`;
    if (localStorage.getItem(key) === "1") { unit.classList.add("collapsed"); btn.setAttribute("aria-expanded", "false"); }
    $(".unit-head", unit).addEventListener("click", (e) => {
      const hit = e.target.closest("button");
      if (hit && hit !== btn) return;
      if (hit !== btn && !window.matchMedia("(max-width: 700px)").matches) return;
      const c = unit.classList.toggle("collapsed");
      btn.setAttribute("aria-expanded", String(!c)); localStorage.setItem(key, c ? "1" : "0");
      if (!c) setTimeout(drawWave, 30);
    });
  });


  // ================================================================== theme / dock
  function renderTheme() {
    document.documentElement.dataset.theme = S.theme;
    $("#theme-label").textContent = t(S.theme === "dark" ? "themeDark" : "themeLight");
    $(".theme-ico").textContent = S.theme === "dark" ? "☾" : "☀";
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = S.theme === "dark" ? "#0B0E14" : "#E5E7EB";
  }
  let docked = localStorage.getItem("rmb.logDocked") === "1";
  function renderDock() {
    $("#unit-monitor").classList.toggle("docked", docked);
    document.body.classList.toggle("log-docked", docked);
    $("#log-dock").textContent = t(docked ? "undock" : "dock");
  }
  $("#log-dock").addEventListener("click", () => { docked = !docked; localStorage.setItem("rmb.logDocked", docked ? "1" : "0"); $("#unit-monitor").classList.remove("collapsed"); renderDock(); scrollLog(true); });

  // ================================================================== system monitor
  const gb = (b) => (b / 2 ** 30).toFixed(1);
  function setMeter(id, frac) {
    const el = $(id); if (!el) return;
    el.style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;
    el.parentElement.classList.toggle("warn", frac > 0.75 && frac <= 0.9);
    el.parentElement.classList.toggle("crit", frac > 0.9);
  }
  function renderMonitor() {
    const st = S.stats; if (!st || !$("#d-gpu")) return;
    const dev = st.devices && st.devices[0];
    if (dev && dev.vram_total) {
      const used = dev.vram_total - (dev.vram_free || 0);
      $("#d-gpu").textContent = (dev.name || "GPU").replace(/^cuda:\d+\s*/, "").replace(/\s*:\s*\w+$/, "");
      $("#d-vram").textContent = `${gb(used)} / ${gb(dev.vram_total)} GB`;
      setMeter("#d-vram-fill", used / dev.vram_total);
    } else { $("#d-gpu").textContent = st.comfy ? "CPU" : "—"; $("#d-vram").textContent = "—"; setMeter("#d-vram-fill", 0); }
    if (st.ram && st.ram.total) {
      const used = st.ram.total - st.ram.free;
      $("#d-ram").textContent = `${gb(used)} / ${gb(st.ram.total)} GB`;
      setMeter("#d-ram-fill", used / st.ram.total);
    }
    $("#d-load").textContent = st.load ? st.load.map((x) => x.toFixed(2)).join(" ") : "—";
    if (st.drive && st.drive.total) {
      $("#d-drive").textContent = `${gb(st.drive.free)} GB ${t("free")}`;
      $("#d-drive").title = st.drive.path;
      setMeter("#d-drive-fill", st.drive.used / st.drive.total);
    } else { $("#d-drive").textContent = "—"; setMeter("#d-drive-fill", 0); }
    $("#d-disk").textContent = st.disk ? `${gb(st.disk.free)} GB` : "—";
    const sys = st.system || {};
    $("#d-comfy").textContent = st.comfy ? `ComfyUI ${sys.comfyui_version || ""}`.trim() : t("stOffline");
    $("#d-torch").textContent = sys.pytorch_version || "—";
    const q = st.queue || {};
    $("#d-queue").textContent = `${q.running || 0} ${t("running")} · ${q.pending || 0} ${t("pending")}`;
  }

  // ================================================================== live log
  const LOG_MAX = 2500;
  const logLines = [];
  let logFilter = "all", logES = null;
  const screen = $("#log-screen");
  const hhmmss = (ts) => { const d = new Date(ts * 1000); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
  function lineVisible(l) { return logFilter === "all" || (logFilter === "error" ? l.level === "error" : l.src === logFilter); }
  function lineHtml(l) {
    return `<span class="ln l-${esc(l.level)}"><span class="ts">${hhmmss(l.t)}</span> <span class="src s-${esc(l.src)}">[${esc(l.src.toUpperCase())}]</span> ${esc(l.msg)}</span>`;
  }
  function scrollLog(force) { if (force || $("#log-autoscroll").checked) screen.scrollTop = screen.scrollHeight; }
  let pendingHtml = "", flushQueued = false;
  function addLog(l) {
    logLines.push(l);
    if (logLines.length > LOG_MAX) { logLines.splice(0, logLines.length - LOG_MAX); renderLogFilter(); return; }
    if (!lineVisible(l)) return;
    pendingHtml += lineHtml(l);
    if (!flushQueued) {
      flushQueued = true;
      requestAnimationFrame(() => {
        screen.insertAdjacentHTML("beforeend", pendingHtml); pendingHtml = ""; flushQueued = false;
        while (screen.childElementCount > LOG_MAX) screen.firstElementChild.remove();
        scrollLog();
      });
    }
  }
  function renderLogFilter() { screen.innerHTML = logLines.filter(lineVisible).map(lineHtml).join(""); scrollLog(true); }
  function localLog(src, level, msg) { addLog({ t: Date.now() / 1000, src, level, msg }); }
  $("#log-filter").addEventListener("change", (e) => { logFilter = e.target.value; renderLogFilter(); });
  $("#log-clear").addEventListener("click", () => { logLines.length = 0; screen.innerHTML = ""; });
  $("#log-copy").addEventListener("click", async () => {
    const text = logLines.filter(lineVisible).map((l) => `${hhmmss(l.t)} [${l.src.toUpperCase()}] ${l.msg}`).join("\n");
    try { await navigator.clipboard.writeText(text); toast(t("copied")); }
    catch {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast(t("copied")); } catch { toast("Copy failed", true); } ta.remove();
    }
  });
  screen.addEventListener("scroll", () => {
    const atBottom = screen.scrollHeight - screen.scrollTop - screen.clientHeight < 30;
    if (!atBottom && $("#log-autoscroll").checked && screen.matches(":hover")) $("#log-autoscroll").checked = false;
  });
  function connectLog() {
    if (!window.EventSource) { localLog("studio", "warning", "EventSource not supported by this browser"); return; }
    try { if (logES) logES.close(); } catch { /* ignore */ }
    let first = true;
    logES = new EventSource("/api/logs/stream?backlog=400");
    logES.onopen = () => { $("#term-led").className = "led led-green on pulse"; if (first) { localLog("studio", "info", t("logConnected")); first = false; } };
    logES.onmessage = (ev) => { try { addLog(JSON.parse(ev.data)); } catch { /* ignore */ } };
    logES.onerror = () => { $("#term-led").className = "led led-red on blink"; };
  }

  const NODE_NAMES = { "1": "CheckpointLoaderSimple", "2": "Caption", "3": "Lyrics", "4": "Duration", "5": "SeedNode", "6": "AceMusicFlashGenerateABC",
    "7": "TextEncodeAceMusicFlash", "8": "EmptyAceMusicFlashLatentAudio", "9": "ConditioningZeroOut", "10": "KSampler", "11": "VAEDecodeAudio", "13": "SaveAudioAdvanced" };
  const lastPct = {};
  function wsToLog(type, d) {
    const id = d.prompt_id ? String(d.prompt_id).slice(0, 8) : "";
    switch (type) {
      case "execution_start": localLog("ws", "info", `▶ ${id} execution_start`); break;
      case "execution_cached": if (d.nodes && d.nodes.length) localLog("ws", "info", `${id} cached nodes: ${d.nodes.join(", ")}`); break;
      case "executing":
        if (d.node != null) localLog("ws", "info", `${id} executing node #${d.node} ${NODE_NAMES[String(d.node)] || ""}`);
        break;
      case "progress": {
        if (!d.max) break;
        const key = `${d.prompt_id}:${d.node}`, pct = Math.floor((d.value / d.max) * 10);
        if (d.value === d.max || lastPct[key] === undefined || pct > lastPct[key] || d.max <= 50) {
          lastPct[key] = pct;
          localLog("ws", "info", `${id} node #${d.node} ${NODE_NAMES[String(d.node)] || ""} step ${d.value}/${d.max}`);
        }
        break;
      }
      case "executed": if (d.node) localLog("ws", "info", `${id} executed node #${d.node} ${NODE_NAMES[String(d.node)] || ""}`); break;
      case "execution_success": localLog("ws", "info", `✔ ${id} execution_success`); break;
      case "execution_interrupted": localLog("ws", "warning", `■ ${id} interrupted at node #${d.node_id ?? "?"}`); break;
      case "execution_error":
        localLog("ws", "error", `✖ ${id} ${d.node_type || ""} #${d.node_id ?? "?"}: ${d.exception_type || ""} ${d.exception_message || ""}`);
        if (Array.isArray(d.traceback)) d.traceback.join("").split("\n").filter(Boolean).forEach((ln) => localLog("ws", "error", ln));
        break;
      default: break;
    }
  }

  // ================================================================== shared drive media browser
  $("#lib-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]"); if (!b) return;
    $$("#lib-tabs button").forEach((x) => x.classList.toggle("on", x === b));
    $("#tab-music").hidden = b.dataset.tab !== "music"; $("#tab-shared").hidden = b.dataset.tab !== "shared";
    if (b.dataset.tab === "shared" && !S.mediaLoaded) loadMedia();
  });
  $("#media-refresh").addEventListener("click", loadMedia);
  $("#media-filter").addEventListener("change", renderMedia);
  $("#media-close").addEventListener("click", () => { $("#media-stage").innerHTML = ""; $("#media-preview").hidden = true; S.mediaSel = null; renderMedia(); });
  async function loadMedia() {
    try { const r = await api("/api/media"); S.media = r.items || []; S.mediaRoots = r.roots || {}; S.mediaLoaded = true; }
    catch (ex) { toast(ex.message, true); }
    renderMedia();
  }
  const fmtSize = (b) => (b >= 2 ** 30 ? `${(b / 2 ** 30).toFixed(2)} GB` : b >= 2 ** 20 ? `${(b / 2 ** 20).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  const KIND_ICO = { audio: "♫", video: "🎞", image: "🖼" };
  function renderMedia() {
    const ul = $("#media-list"); if (!ul) return;
    const f = $("#media-filter").value;
    const items = S.media.filter((m) => f === "all" || m.kind === f);
    ul.innerHTML = items.length ? items.map((m, i) => `<li class="media-row${S.mediaSel === m.url ? " on" : ""}" data-url="${esc(m.url)}">
        <span class="media-ico">${KIND_ICO[m.kind] || "•"}</span>
        <span class="media-name" title="${esc(m.path)}">${esc(m.name)}<small>${esc(m.folder || "/")}</small></span>
        <span class="media-badge ${esc(m.root)}">${m.root === "music" ? "MUSIC" : "VIDEO"}</span>
        <span class="media-size">${fmtSize(m.size)}</span></li>`).join("") : `<li class="empty">${esc(t("mediaEmpty"))}</li>`;
    $("#media-count").textContent = `${items.length} ${t("files")}`;
    $("#media-roots").textContent = Object.values(S.mediaRoots).map((r) => r.path.split("/").pop() + (r.exists ? "" : " ✕")).join(" · ");
  }
  $("#media-list").addEventListener("click", (e) => {
    const row = e.target.closest(".media-row"); if (!row) return;
    const m = S.media.find((x) => x.url === row.dataset.url); if (!m) return;
    S.mediaSel = m.url;
    const stage = $("#media-stage");
    if (m.kind === "video") stage.innerHTML = `<video src="${esc(m.url)}" controls playsinline preload="metadata"></video>`;
    else if (m.kind === "image") stage.innerHTML = `<img src="${esc(m.url)}" alt="${esc(m.name)}">`;
    else stage.innerHTML = `<audio src="${esc(m.url)}" controls preload="metadata"></audio>`;
    $("#media-cap-name").textContent = `${m.root === "music" ? "RMB_Music_Output" : "RMB_Video_Source"}/${m.path}`;
    $("#media-cap-dl").href = `${m.url}&download=true`; $("#media-cap-dl").setAttribute("download", m.name);
    $("#media-preview").hidden = false;
    const el = stage.querySelector("video,audio"); if (el) { if (!audio.paused) audio.pause(); el.play().catch(() => {}); }
    renderMedia();
  });

  // ================================================================== boot
  $("#lang-switch").addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]"); if (!b || b.dataset.lang === lang) return;
    lang = b.dataset.lang; localStorage.setItem("rmb.lang", lang); applyI18n(); sync(); renderLogFilter();
  });
  S.theme = localStorage.getItem("rmb.theme") || "dark";
  $("#theme-btn").addEventListener("click", () => { S.theme = S.theme === "dark" ? "light" : "dark"; localStorage.setItem("rmb.theme", S.theme); renderTheme(); });
  S.loop = localStorage.getItem("rmb.loop") || "off"; renderLoop();
  vol.value = localStorage.getItem("rmb.vol") || vol.value; audio.volume = Number(vol.value); $("#vol-val").textContent = Math.round(vol.value * 100);
  try { loadUi(JSON.parse(localStorage.getItem("rmb.patch") || "null")); } catch { /* ignore */ }
  if (!$("#style").value.trim()) $("#preset-bank .preset").click();
  sync(); applyI18n(); updateNowPlaying();
  renderTheme(); renderDock();
  checkHealth(); pollStats(); loadOptions(); pollJobs(); loadLibrary(); connectWs(); connectLog();
  requestAnimationFrame(drawSpectrum);
})();
