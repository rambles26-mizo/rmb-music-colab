/* RMB // ACE MUSIC FLASH — "Dark Neon Punk" studio client
 * REST: /api/*  ·  live progress: /ws (relay of the ComfyUI websocket)  ·  live log: /api/logs/stream (SSE)
 * Every Song Builder control maps to one input of workflows/ace_music_flash_api.json.
 * The Gemini key stays in this browser (localStorage) and is sent only to Google.
 */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const mmss = (sec) => { sec = Math.max(0, Math.floor(Number(sec) || 0)); return `${Math.floor(sec / 60)}:${pad(sec % 60)}`; };
  const gb = (b) => (Number(b || 0) / 2 ** 30).toFixed(1);
  const store = {
    get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  // ================================================================== i18n
  const I18N = {
    en: {
      statusTip: "Open Monitor & Live Log", themeGlass: "Glass", themePunk: "Punk", themeLight: "Light", monitor: "Monitor & Log",
      builder: "Song Builder", modeVocal: "Vocal + Lyrics", modeVocalSub: "sung song with your words",
      modeInst: "Instrumental / BGM", modeInstSub: "no vocals, lyrics off",
      style: "Style & sound", stylePh: "Genre, mood, instruments, vocal tone, production…", key: "Key", voice: "Voice",
      auto: "Auto", male: "Male", female: "Female", duet: "Duet", language: "Language",
      lockTip: "Pin BPM / key / meter / language exactly through the model's supplied-plan input. Off = they are hints in the caption.",
      lock: "Lock to plan", lockSub: "exact BPM / key", captionSent: "Caption sent to ComfyUI",
      lyrics: "Lyrics", lyricsPh: "[Verse]\nWrite your lyrics here…\n\n[Chorus]\n…",
      instNote: "Instrumental mode: lyrics are kept here but not sent. Switch to Vocal + Lyrics to use them.",
      stVocal: "SENT TO #3", stInst: "OFF · INSTRUMENTAL",
      composer: "Gemini AI Composer", composerSub: "idea → full song, or polish lyrics",
      gmKey: "Google AI Studio API key (kept in this browser)", getKey: "Get key", gmModel: "Model", list: "List",
      gmIdea: "Idea / reference → Full track", gmPolishMode: "Polish lyrics",
      gmRef: "Reference (optional): artist, song or YouTube link", gmRefPh: "e.g. YOASOBI – Idol, or https://www.youtube.com/watch?v=…",
      gmRefHint: "Gemini turns the reference into style tags, BPM, key and a section structure, then writes original lyrics. It never copies the reference's lyrics or names. YouTube links (public videos) are listened to; names are matched from Gemini's own knowledge.",
      gmListened: "listened on YouTube", gmKnowledge: "from Gemini's knowledge", gmNeedIdeaOrRef: "Type a song idea or a reference first.",
      naturalEnding: "Natural ending buffer (+15 s)", endingNote: "When sent (vocal mode): “clean resolved ending” is added, plus an empty [Outro] if the lyrics have none, and the model gets 15 s of extra room to finish.",
      gmIdeaPh: "e.g. heartbreak rock song, heavy groove, clean vocals, no screaming", gmLyricLang: "Lyric language",
      gmAuto: "Same as idea", gmInst: "Instrumental", gmAutoRender: "Generate right after",
      gmPolishHint: "Balances syllables, rhyme and section tags of the lyrics above so the model sings them without rushing.",
      gmNotesPh: "Optional notes, e.g. keep the chorus hook", undo: "Undo", gmApply: "Use polished lyrics",
      gmCompose: "Compose", gmPolish: "Polish", gmNeedIdea: "Type a song idea first.", gmNeedLyrics: "There are no lyrics to polish (or Instrumental mode is on).",
      gmApplied: "Filled into the Song Builder", gmPolished: "Polished lyrics ready, press “Use polished lyrics”", gmUndone: "Previous song restored",
      gmFallback: "is not available, trying", noKey: "Enter your Gemini API key first.", writing: "Writing…", models: "Models",
      duration: "Max duration", custom: "Custom", variations: "Variations", advanced: "Advanced · Seed / Steps / CFG",
      seed: "Seed", diceTip: "New random seed", seedLock: "Keep seed", steps: "Steps", sampler: "Sampler", scheduler: "Scheduler",
      structure: "Structure", scoreAbc: "Score first (best)", scoreAuto: "Auto score", scoreFast: "No score (fastest)",
      meter: "Meter", format: "File format", mTemp: "Music temperature", mTopP: "Music top-p", sTemp: "Score temperature",
      advReset: "Reset to official defaults", advDone: "Official defaults restored", titlePh: "Track name (optional)",
      generate: "GENERATE TRACK", queuing: "QUEUING…",
      prev: "Previous", playPause: "Play / pause", stop: "Stop", next: "Next", loop: "Loop: off → all → one",
      tabTracks: "Generated Tracks", tabQueue: "Queue", tabMedia: "Shared Drive Media", search: "Search tracks…", refresh: "Refresh",
      stopRender: "Stop current render", all: "All", audio: "Audio", video: "Video", images: "Images",
      monitorTitle: "Monitor & Live Log", close: "Close", ram: "System RAM", drive: "Google Drive", engine: "Engine",
      events: "Events", errors: "Errors", autoScroll: "Auto-scroll", copy: "Copy", clear: "Clear",
      ready: "READY", rendering: "RENDERING", queued: "QUEUED", offline: "OFFLINE", noModel: "NO MODEL", connecting: "CONNECTING",
      captionRequired: "Describe the style first (the caption can't be empty).", tooLong: "Caption + lyrics exceed 4096 characters.",
      sent: "Queued on ComfyUI", saved: "Saved to Google Drive", failed: "Render failed",
      libEmpty: "No tracks yet. Build a song on the left and press GENERATE TRACK.", queueEmpty: "No renders yet.",
      mediaEmpty: "No media found in the shared Drive folders.",
      play: "Play", download: "Download", reuse: "Reuse prompt & seed", sendVideo: "Send to Video Studio", del: "Delete",
      sendAf: "Send song to AutoFlow", afAspect: "Video aspect", afBy: "Storyboard by", afUp: "Upscale", afBrief: "MV idea (optional)",
      afSubs: "Burn in lyric subtitles", afCancel: "Cancel", afGo: "Send to AutoFlow", afSent: "Sent to AutoFlow",
      afQueued: "Broker offline: ticket saved in 00_Inbox, n8n picks it up later", afAgain: "Already sent as {id}. Send again to start a new project.",
      sureDel: "Delete?", sentVideo: "Sent to Video Studio", converted: "converted to WAV", alreadySent: "already in Video Studio (refmods/from_music)", reused: "Prompt & seed loaded into the Song Builder",
      deleted: "Moved to .trash on Drive", cancel: "Cancel", interrupted: "Render stopped", nothingRunning: "Nothing is rendering",
      st_queued: "QUEUED", st_running: "RENDERING", st_saving: "SAVING", st_done: "DONE", st_error: "ERROR", st_cancelled: "CANCELLED",
      free: "free", running: "running", pending: "pending", load: "load", copied: "Log copied", logConnected: "live log connected",
      nbOld: "This Colab notebook copy is old: open ace_music_studio.ipynb again from GitHub and run cells 1 → 6 (old cell 6 = Colab proxy link 404, no tunnel DNS check)",
      noServer: "STUDIO SERVER UNREACHABLE", connLost: "Cannot reach the studio server", connBack: "Studio server reachable again",
      netError: "network error (tunnel down, DNS not ready or server stopped)", netTimeout: "no answer in time",
      proxyNotFound: "from the proxy: link is stale or points to the wrong port; re-run Colab cell 6 and use the new link",
      proxyDown: "from the tunnel / proxy: the studio server did not answer", proxySlow: "from the tunnel / proxy: the studio server was too slow",
      connHelp: "Check that Colab cell 6 is still running; if its link changed, open the new one.",
      comfyDown: "ComfyUI is not answering", wsDown: "live progress socket closed", wsFallback: "progress falls back to polling every few seconds",
      logPolling: "Live log over HTTP polling (every 3 s)", logSseErr: "live log stream interrupted, retrying…", logBuffered: "stream buffered by the proxy",
      variantsLbl: "Variations", nothingLoaded: "Pick a track to play", audioErr: "The audio could not be loaded",
      inst: "BGM", vocal: "VOCAL", files: "files",
      presetNamePh: "Preset name", save: "Save", addPreset: "+ Save preset", presetSaved: "Preset saved", presetDeleted: "Preset deleted",
      presetNeedName: "Give the preset a name", mastering: "Ending & mastering", fadeOut: "Clean ending: trim tail silence + 1.5 s fade",
      loudnorm: "Loudness normalize (−14 LUFS)", elapsed: "Elapsed", freeMem: "Free GPU & RAM now",
      freeHint: "Unloads the model when the queue is idle. Also happens by itself after 15 idle minutes.",
      freed: "ComfyUI will free GPU & RAM as soon as the queue is idle",
      s1: "Loading model into GPU", s2: "Writing score & plan", s3: "Composing music tokens", s4: "Generating audio",
      s5: "Decoding waveform", s6: "Mastering & saving to Drive", sQueue: "Waiting in queue", sStep: "step", sTokens: "tokens",
      varOf: "Variation", of: "of", skipped: "skipped",
      gmOnline: "Gemini Online", gmChecking: "Checking…", gmNoKey: "No API key", gmInvalid: "Invalid key", gmOffline: "Offline",
      gmMiniTip: "Gemini AI Composer status: click to open",
      cuLedger: "Shared CU ledger", cuRateNow: "Rate now", cuSession: "Used this session", cuSetHint: "Match the balance on Colab → Resources",
      cuSet: "Set", cuAdd: "+200 CU new billing cycle", cuResTip: "In Colab: Runtime → View resources", cuRemaining: "Remaining compute units",
      poolCap: "One ledger on Google Drive, shared by both studios.", sysHealth: "System health", colabDisk: "Colab disk",
      cuBurn: "Session Burn", cuSessionSub: "CU used since this Colab runtime started", cuPerMin: "Per minute", gpuLoad: "GPU load",
      sparkNote: "Lines show the last 12 minutes, sampled every 5 s.", freeMemBtn: "Free GPU / RAM", tabRendering: "A song is rendering",
      memPressure: "RAM is nearly full. The studio cleared ComfyUI's cache between jobs; press Free GPU / RAM if renders slow down.",
      cuLowToast: "Compute units are low:", cuLeftT4: "left on a T4", gpuLoadTip: "load", cuRateTip: "estimated burn on this GPU", cuRate: "Burn rate", cuUptime: "Runtime on", cuLeftHere: "Left at this rate", cuAdjust: "Adjust balance",
      cuNote: "Colab has no API for the real balance, so this is an estimate from GPU time. Set it to match Colab → Resources now and then.",
      cuShare: "CU used by project", allTime: "all time", cuDaily: "CU per day · last 7 days", showTable: "Show as table",
      cuSaved: "Balance set to", cuAdded: "Added 200 CU · balance", cuOff: "CU tracking is off", cuNoDrive: "Ledger not reachable (is Drive mounted?)",
      cuPool: "Shared pool", cuActive: "running now", cuIdle: "idle", cuLastSeen: "last seen", cuNoData: "No usage recorded yet",
      hudIdle: "Idle", hudRender: "Rendering", hudSaving: "Saving to Drive", hudIo: "Disk + network throughput",
      tipDriveOk: "Google Drive mounted · answered in", tipDriveSlow: "Google Drive is slow or read-only", tipDriveOff: "Google Drive is not mounted",
      tipComfyOk: "ComfyUI / ACE backend online", tipComfyOff: "ComfyUI is not answering (rerun the ComfyUI cell)",
      tipGpuNone: "No GPU found (Runtime → Change runtime type)", date: "Date", total: "Total", other: "Other",
      hoursShort: "h", minShort: "min", daysShort: "days", updated: "updated", favorites: "Favorites", favEmpty: "No starred tracks yet. Tap ☆ on a track to keep it here.",
      star: "Star / unstar (saved on Drive)", starred: "★ Starred", unstarred: "Unstarred",
      catAll: "All", catPop: "Pop & Folk", catRock: "Rock & Metal", catElectronic: "Electronic", catUrban: "Hip-Hop & R&B", catAsia: "Asian", catInst: "Instrumental",
      reuseShort: "Reuse", coverBtn: "Cover Art", coverShort: "Cover", coverTitle: "Album Cover Studio (1024×1024)",
      coverSong: "🎵 Song-themed", coverGeneral: "🖼 General Art", coverShowText: "Show title on cover", ctAuto: "✨ Match song",
      coverRand: "Randomize", coverAi: "AI Cover (Gemini)", coverSave: "Save Cover", coverSaved: "Cover art saved to Drive",
      coverGenAi: "Generating AI cover with Gemini…", coverAiOk: "AI cover ready! Click Save Cover to keep on Drive",
      coverAiFallback: "Gemini image model unavailable — generated styled cover instead",
    },
    th: {
      statusTip: "เปิดมอนิเตอร์และ Log สด", themeGlass: "กลาส", themePunk: "นีออนพังก์", themeLight: "สว่าง", monitor: "มอนิเตอร์ & Log",
      builder: "สร้างเพลง", modeVocal: "ร้อง + เนื้อเพลง", modeVocalSub: "เพลงร้องตามเนื้อที่คุณเขียน",
      modeInst: "บรรเลง / BGM", modeInstSub: "ไม่มีเสียงร้อง ปิดเนื้อเพลง",
      style: "สไตล์และเสียง", stylePh: "แนวเพลง อารมณ์ เครื่องดนตรี โทนเสียงร้อง การมิกซ์…", key: "คีย์", voice: "เสียงร้อง",
      auto: "อัตโนมัติ", male: "ชาย", female: "หญิง", duet: "คู่", language: "ภาษา",
      lockTip: "บังคับ BPM / คีย์ / จังหวะ / ภาษา ให้ตรงเป๊ะผ่านช่อง supplied plan ของโมเดล ถ้าปิดจะเป็นแค่คำแนะนำใน caption",
      lock: "ล็อกด้วย Plan", lockSub: "BPM / คีย์ ตรงเป๊ะ", captionSent: "Caption ที่ส่งไป ComfyUI",
      lyrics: "เนื้อเพลง", lyricsPh: "[Verse]\nพิมพ์เนื้อเพลงที่นี่…\n\n[Chorus]\n…",
      instNote: "โหมดบรรเลง: เนื้อเพลงยังเก็บไว้แต่จะไม่ถูกส่ง สลับเป็น ร้อง + เนื้อเพลง เพื่อใช้งาน",
      stVocal: "ส่งไป #3", stInst: "ปิด · บรรเลง",
      composer: "Gemini AI แต่งเพลง", composerSub: "ไอเดีย → เพลงเต็ม หรือขัดเกลาเนื้อเพลง",
      gmKey: "Google AI Studio API key (เก็บไว้ในเบราว์เซอร์นี้)", getKey: "ขอคีย์", gmModel: "โมเดล", list: "ดึงรายชื่อ",
      gmIdea: "ไอเดีย / ต้นแบบ → เพลงเต็ม", gmPolishMode: "ขัดเกลาเนื้อเพลง",
      gmRef: "ต้นแบบ (ไม่บังคับ): ศิลปิน ชื่อเพลง หรือลิงก์ YouTube", gmRefPh: "เช่น YOASOBI – Idol หรือ https://www.youtube.com/watch?v=…",
      gmRefHint: "Gemini แปลงต้นแบบเป็นแท็กสไตล์ BPM คีย์ และโครงเพลง แล้วแต่งเนื้อใหม่ ไม่คัดลอกเนื้อหรือชื่อจากต้นแบบ ลิงก์ YouTube (วิดีโอสาธารณะ) Gemini จะฟังจริง ส่วนชื่อศิลปิน/เพลงใช้ความรู้ของ Gemini",
      gmListened: "ฟังจาก YouTube", gmKnowledge: "จากความรู้ของ Gemini", gmNeedIdeaOrRef: "พิมพ์ไอเดียหรือต้นแบบก่อน",
      naturalEnding: "เผื่อตอนจบธรรมชาติ (+15 วิ)", endingNote: "ตอนส่ง (โหมดร้อง): เพิ่ม “clean resolved ending” และท่อน [Outro] ว่างถ้าเนื้อเพลงยังไม่มี และให้โมเดลมีเวลาเพิ่ม 15 วิ เพื่อจบเพลง",
      gmIdeaPh: "เช่น เพลงร็อกอกหัก จังหวะหนักแน่น ร้องคลีน ไม่ว้าก", gmLyricLang: "ภาษาเนื้อร้อง",
      gmAuto: "ตามภาษาไอเดีย", gmInst: "บรรเลง", gmAutoRender: "สร้างเพลงทันทีเมื่อเสร็จ",
      gmPolishHint: "ปรับจำนวนพยางค์ สัมผัส และแท็กท่อนของเนื้อเพลงด้านบน ให้โมเดลร้องได้ลื่นไม่รีบ",
      gmNotesPh: "หมายเหตุ (ไม่บังคับ) เช่น คงฮุคท่อนฮุคไว้", undo: "ย้อนกลับ", gmApply: "ใช้เนื้อเพลงที่ขัดเกลาแล้ว",
      gmCompose: "แต่งเพลง", gmPolish: "ขัดเกลา", gmNeedIdea: "พิมพ์ไอเดียเพลงก่อน", gmNeedLyrics: "ยังไม่มีเนื้อเพลงให้ขัดเกลา (หรืออยู่ในโหมดบรรเลง)",
      gmApplied: "ใส่ลงในช่องสร้างเพลงแล้ว", gmPolished: "ขัดเกลาเสร็จ กด “ใช้เนื้อเพลงที่ขัดเกลาแล้ว”", gmUndone: "คืนค่าเพลงก่อนหน้าแล้ว",
      gmFallback: "ใช้ไม่ได้ กำลังลอง", noKey: "กรุณาใส่ Gemini API key ก่อน", writing: "กำลังเขียน…", models: "โมเดล",
      duration: "ความยาวสูงสุด", custom: "กำหนดเอง", variations: "จำนวนเวอร์ชัน", advanced: "ขั้นสูง · Seed / Steps / CFG",
      seed: "Seed", diceTip: "สุ่ม seed ใหม่", seedLock: "คง seed", steps: "สเต็ป", sampler: "แซมเพลอร์", scheduler: "สเกดูลเลอร์",
      structure: "โครงสร้าง", scoreAbc: "เขียนโน้ตก่อน (ดีที่สุด)", scoreAuto: "โน้ตอัตโนมัติ", scoreFast: "ไม่ใช้โน้ต (เร็วสุด)",
      meter: "จังหวะ", format: "ไฟล์", mTemp: "ความหลากหลายทำนอง", mTopP: "Top-p ทำนอง", sTemp: "ความหลากหลายโน้ต",
      advReset: "คืนค่ามาตรฐาน", advDone: "คืนค่ามาตรฐานแล้ว", titlePh: "ชื่อเพลง (ไม่บังคับ)",
      generate: "สร้างเพลง", queuing: "กำลังส่ง…",
      prev: "ก่อนหน้า", playPause: "เล่น / พัก", stop: "หยุด", next: "ถัดไป", loop: "วนซ้ำ: ปิด → ทั้งหมด → เพลงเดียว",
      tabTracks: "เพลงที่สร้าง", tabQueue: "คิว", tabMedia: "สื่อบน Drive ร่วม", search: "ค้นหาเพลง…", refresh: "รีเฟรช",
      stopRender: "หยุดเรนเดอร์ปัจจุบัน", all: "ทั้งหมด", audio: "เสียง", video: "วิดีโอ", images: "ภาพ",
      monitorTitle: "มอนิเตอร์ & Log สด", close: "ปิด", ram: "RAM ระบบ", drive: "Google Drive", engine: "เอนจิน",
      events: "เหตุการณ์", errors: "ข้อผิดพลาด", autoScroll: "เลื่อนอัตโนมัติ", copy: "คัดลอก", clear: "ล้าง",
      ready: "พร้อม", rendering: "กำลังเรนเดอร์", queued: "รอคิว", offline: "ออฟไลน์", noModel: "ไม่พบโมเดล", connecting: "กำลังเชื่อมต่อ",
      captionRequired: "ใส่สไตล์เพลงก่อน (caption ห้ามว่าง)", tooLong: "caption + เนื้อเพลง เกิน 4096 ตัวอักษร",
      sent: "ส่งเข้าคิว ComfyUI แล้ว", saved: "บันทึกลง Google Drive แล้ว", failed: "เรนเดอร์ไม่สำเร็จ",
      libEmpty: "ยังไม่มีเพลง สร้างเพลงทางซ้ายแล้วกด สร้างเพลง", queueEmpty: "ยังไม่มีงานเรนเดอร์",
      mediaEmpty: "ไม่พบไฟล์สื่อในโฟลเดอร์ Drive ร่วม",
      play: "เล่น", download: "ดาวน์โหลด", reuse: "ใช้ prompt & seed ซ้ำ", sendVideo: "ส่งไป Video Studio", del: "ลบ",
      sendAf: "ส่งเพลงเข้า AutoFlow", afAspect: "สัดส่วนวิดีโอ", afBy: "ใครเขียนบท", afUp: "อัพสเกล", afBrief: "ไอเดีย MV (ไม่บังคับ)",
      afSubs: "ฝังซับเนื้อร้อง", afCancel: "ยกเลิก", afGo: "ส่งเข้า AutoFlow", afSent: "ส่งเข้า AutoFlow แล้ว",
      afQueued: "Broker ติดต่อไม่ได้: เก็บใบงานไว้ใน 00_Inbox แล้ว n8n จะรับต่อเอง", afAgain: "เพลงนี้ส่งแล้ว ({id}) กดส่งอีกครั้งเพื่อเริ่มโปรเจกต์ใหม่",
      sureDel: "ลบจริง?", sentVideo: "ส่งไป Video Studio แล้ว", converted: "แปลงเป็น WAV", alreadySent: "มีอยู่ใน Video Studio แล้ว (refmods/from_music)", reused: "โหลด prompt & seed กลับเข้าช่องสร้างเพลงแล้ว",
      deleted: "ย้ายไป .trash บน Drive แล้ว", cancel: "ยกเลิก", interrupted: "หยุดเรนเดอร์แล้ว", nothingRunning: "ไม่มีงานที่กำลังเรนเดอร์",
      st_queued: "รอคิว", st_running: "กำลังเรนเดอร์", st_saving: "กำลังบันทึก", st_done: "เสร็จ", st_error: "ผิดพลาด", st_cancelled: "ยกเลิก",
      free: "ว่าง", running: "กำลังทำ", pending: "รอ", load: "โหลด", copied: "คัดลอก Log แล้ว", logConnected: "เชื่อม Log สดแล้ว",
      nbOld: "โน้ตบุ๊ก Colab ที่เปิดอยู่เป็นสำเนาเก่า: เปิด ace_music_studio.ipynb ใหม่จาก GitHub แล้วรันช่อง 1 → 6 (ช่อง 6 เก่า = ลิงก์ Colab proxy ขึ้น 404 และไม่รอ DNS ของ tunnel)",
      noServer: "ติดต่อเซิร์ฟเวอร์ไม่ได้", connLost: "ติดต่อเซิร์ฟเวอร์ Studio ไม่ได้", connBack: "ติดต่อเซิร์ฟเวอร์ Studio ได้อีกครั้ง",
      netError: "เครือข่ายผิดพลาด (tunnel หลุด, DNS ยังไม่พร้อม หรือเซิร์ฟเวอร์หยุด)", netTimeout: "ไม่ตอบภายในเวลา",
      proxyNotFound: "จาก proxy: ลิงก์เก่าหรือชี้ผิดพอร์ต ให้รันเซลล์ 6 ใน Colab ใหม่แล้วใช้ลิงก์ใหม่",
      proxyDown: "จาก tunnel / proxy: เซิร์ฟเวอร์ Studio ไม่ตอบ", proxySlow: "จาก tunnel / proxy: เซิร์ฟเวอร์ Studio ตอบช้าเกินไป",
      connHelp: "ตรวจว่าเซลล์ 6 ใน Colab ยังรันอยู่ ถ้าลิงก์เปลี่ยนให้เปิดลิงก์ใหม่",
      comfyDown: "ComfyUI ไม่ตอบ", wsDown: "ช่องความคืบหน้าสด (WebSocket) ปิด", wsFallback: "จะดึงความคืบหน้าทุกไม่กี่วินาทีแทน",
      logPolling: "Log สดแบบดึงทุก 3 วินาที (HTTP)", logSseErr: "สตรีม Log สะดุด กำลังลองใหม่…", logBuffered: "proxy กักสตรีมไว้",
      variantsLbl: "เวอร์ชัน", nothingLoaded: "เลือกเพลงเพื่อเล่น", audioErr: "โหลดไฟล์เสียงไม่ได้",
      inst: "BGM", vocal: "ร้อง", files: "ไฟล์",
      presetNamePh: "ชื่อพรีเซ็ต", save: "บันทึก", addPreset: "+ บันทึกพรีเซ็ต", presetSaved: "บันทึกพรีเซ็ตแล้ว", presetDeleted: "ลบพรีเซ็ตแล้ว",
      presetNeedName: "ตั้งชื่อพรีเซ็ตก่อน", mastering: "ตอนจบและมาสเตอร์ริ่ง", fadeOut: "ตอนจบสะอาด: ตัดเงียบท้ายเพลง + เฟด 1.5 วิ",
      loudnorm: "ปรับความดังมาตรฐาน (−14 LUFS)", elapsed: "ใช้เวลา", freeMem: "คืน GPU & RAM ตอนนี้",
      freeHint: "เอาโมเดลออกจากหน่วยความจำเมื่อคิวว่าง และจะทำเองหลังว่าง 15 นาที",
      freed: "ComfyUI จะคืน GPU & RAM ทันทีที่คิวว่าง",
      s1: "กำลังโหลดโมเดลเข้า GPU", s2: "กำลังเขียนโน้ตและแผนเพลง", s3: "กำลังแต่งโทเคนดนตรี", s4: "กำลังสร้างเสียง",
      s5: "กำลังถอดรหัสคลื่นเสียง", s6: "มาสเตอร์และบันทึกลง Drive", sQueue: "รอคิว", sStep: "สเต็ป", sTokens: "โทเคน",
      varOf: "เวอร์ชัน", of: "จาก", skipped: "ข้าม",
      gmOnline: "Gemini ออนไลน์", gmChecking: "กำลังตรวจ…", gmNoKey: "ยังไม่มีคีย์", gmInvalid: "คีย์ไม่ถูกต้อง", gmOffline: "ออฟไลน์",
      gmMiniTip: "สถานะ Gemini AI: คลิกเพื่อเปิด",
      cuLedger: "บัญชี CU กลาง", cuRateNow: "เรตตอนนี้", cuSession: "ใช้ไปเซสชันนี้", cuSetHint: "ตั้งยอดให้ตรงกับหน้า Colab → Resources",
      cuSet: "ตั้งยอด", cuAdd: "+200 CU รอบบิลใหม่", cuResTip: "ใน Colab: Runtime → View resources", cuRemaining: "Compute Units คงเหลือ",
      poolCap: "บัญชีเดียวบน Google Drive ใช้ร่วมกันทั้งสองสตูดิโอ", sysHealth: "สุขภาพระบบ", colabDisk: "ดิสก์ Colab",
      cuBurn: "Session Burn", cuSessionSub: "CU ที่ใช้ไปตั้งแต่เปิด runtime Colab นี้", cuPerMin: "ต่อนาที", gpuLoad: "โหลด GPU",
      sparkNote: "เส้นกราฟคือ 12 นาทีล่าสุด เก็บทุก 5 วินาที", freeMemBtn: "ล้าง GPU / RAM", tabRendering: "กำลังเจนเพลงอยู่",
      memPressure: "RAM ใกล้เต็ม สตูดิโอล้างแคชของ ComfyUI ระหว่างงานให้แล้ว ถ้าเรนเดอร์ช้าลงให้กด ล้าง GPU / RAM",
      cuLowToast: "Compute Units เหลือน้อย:", cuLeftT4: "บน T4", gpuLoadTip: "โหลด", cuRateTip: "อัตราหักโดยประมาณบน GPU นี้", cuRate: "อัตราหัก", cuUptime: "เปิดเครื่องมาแล้ว", cuLeftHere: "ใช้ต่อได้ที่เรตนี้", cuAdjust: "ปรับยอด",
      cuNote: "Colab ไม่มี API บอกยอดจริง ตัวเลขนี้ประมาณจากเวลาใช้ GPU ควรตั้งยอดให้ตรงกับหน้า Colab → Resources เป็นระยะ",
      cuShare: "สัดส่วน CU ตามโปรเจกต์", allTime: "สะสมทั้งหมด", cuDaily: "CU รายวัน · 7 วันล่าสุด", showTable: "ดูเป็นตาราง",
      cuSaved: "ตั้งยอดเป็น", cuAdded: "เติม 200 CU แล้ว · ยอด", cuOff: "ปิดการนับ CU อยู่", cuNoDrive: "เข้าถึงไฟล์บัญชีไม่ได้ (mount Drive แล้วหรือยัง?)",
      cuPool: "กองกลาง", cuActive: "กำลังรัน", cuIdle: "ว่าง", cuLastSeen: "ล่าสุด", cuNoData: "ยังไม่มีการใช้งานที่บันทึกไว้",
      hudIdle: "ว่าง", hudRender: "กำลังเรนเดอร์", hudSaving: "กำลังเซฟลง Drive", hudIo: "ความเร็วรับส่งดิสก์ + เครือข่าย",
      tipDriveOk: "Google Drive เชื่อมต่อแล้ว · ตอบใน", tipDriveSlow: "Google Drive ตอบช้าหรือเขียนไม่ได้", tipDriveOff: "ยังไม่ได้ mount Google Drive",
      tipComfyOk: "ComfyUI / ACE พร้อมใช้งาน", tipComfyOff: "ComfyUI ไม่ตอบ (รันเซลล์ ComfyUI ใหม่)",
      tipGpuNone: "ไม่พบ GPU (Runtime → Change runtime type)", date: "วันที่", total: "รวม", other: "อื่น ๆ",
      hoursShort: "ชม.", minShort: "นาที", daysShort: "วัน", updated: "อัปเดต", favorites: "รายการโปรด", favEmpty: "ยังไม่มีเพลงที่ติดดาว แตะ ☆ ที่เพลงเพื่อเก็บไว้ที่นี่",
      star: "ติดดาว / เอาดาวออก (บันทึกบน Drive)", starred: "★ ติดดาวแล้ว", unstarred: "เอาดาวออกแล้ว",
      catAll: "ทั้งหมด", catPop: "ป็อป & โฟล์ก", catRock: "ร็อก & เมทัล", catElectronic: "อิเล็กทรอนิก", catUrban: "ฮิปฮอป & R&B", catAsia: "เอเชีย", catInst: "บรรเลง",
      reuseShort: "ใช้ซ้ำ", coverBtn: "ทำปกอัลบั้ม", coverShort: "ปก", coverTitle: "สร้างปกอัลบั้ม (1024×1024)",
      coverSong: "🎵 เกี่ยวกับเพลง", coverGeneral: "🖼 ภาพทั่วไป", coverShowText: "ใส่ชื่อเพลงบนปก", ctAuto: "✨ สุ่มเข้ากับเพลง",
      coverRand: "สุ่มปกใหม่", coverAi: "เจนปก AI (Gemini)", coverSave: "บันทึกปกนี้", coverSaved: "บันทึกปกอัลบั้มลง Drive แล้ว",
      coverGenAi: "กำลังให้ Gemini AI วาดปกอัลบั้ม…", coverAiOk: "ได้ปก AI แล้ว! กด บันทึกปกนี้ เพื่อเก็บลง Drive",
      coverAiFallback: "โมเดลภาพ Gemini ยังไม่พร้อม — สุ่มปกกราฟิกสวยงามให้แทนแล้ว",
    },
  };
  let lang = store.get("rmb.lang") || ((navigator.language || "").toLowerCase().startsWith("th") ? "th" : "en");
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;

  // ================================================================== constants
  const KEYS = ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "Gb", "G", "Ab", "A", "Bb", "B"];
  const LANGS = [["", "Auto"], ["th", "ไทย Thai"], ["en", "English"], ["ja", "日本語"], ["zh", "中文"], ["ko", "한국어"], ["es", "Español"],
    ["fr", "Français"], ["de", "Deutsch"], ["pt", "Português"], ["it", "Italiano"], ["ru", "Русский"], ["vi", "Tiếng Việt"],
    ["id", "Bahasa Indonesia"], ["hi", "हिन्दी"]];
  const LANG_NAME = { th: "Thai", en: "English", ja: "Japanese", zh: "Chinese", ko: "Korean", es: "Spanish", fr: "French", de: "German",
    pt: "Portuguese", it: "Italian", ru: "Russian", vi: "Vietnamese", id: "Indonesian", hi: "Hindi" };
  const VOICE_TEXT = { male: "male lead vocal", female: "female lead vocal", duet: "male and female duet vocals" };
  const PRESETS = [
    { name: "Thai Pop-Rock", cat: "rock asia", th: "ป็อปร็อกไทย", style: "Thai pop-rock anthem, driving overdriven electric guitars, punchy live drums, melodic bass, bright piano layers, big sing-along chorus, polished modern radio mix",
      bpm: 128, key: "E major", meter: "4/4", voice: "male", lang: "th", mode: "vocal" },
    { name: "Anime Rock Ballad", cat: "rock asia", th: "ร็อกบัลลาดอนิเมะ", style: "Emotional anime rock ballad, clean arpeggiated guitars into soaring distorted guitars, piano, string swells, powerful drums in the final chorus, cinematic build, glossy J-rock production",
      bpm: 84, key: "D major", meter: "4/4", voice: "female", lang: "ja", mode: "vocal" },
    { name: "Anime J-Pop Rock", cat: "rock asia", th: "อนิเมะ J-Pop ร็อก", style: "Upbeat Japanese anime opening theme, J-pop rock, bright distorted guitars with fast riffs, driving bass, energetic drums with fills, sparkling synth and piano layers, soaring catchy chorus, bright powerful female vocal, glossy anisong production",
      bpm: 168, key: "E major", meter: "4/4", voice: "female", lang: "ja", mode: "vocal" },
    { name: "Synthwave Night Drive", cat: "electronic", th: "ซินธ์เวฟขับรถกลางคืน", style: "1980s synthwave, pulsing analog bass arpeggios, gated reverb drums, shimmering pads, neon night-drive mood, dreamy male vocal with chorus effect",
      bpm: 104, key: "F# minor", meter: "4/4", voice: "male", lang: "en", mode: "vocal" },
    { name: "1990s EDM 140", cat: "electronic", th: "EDM ยุค 90", style: "1990s Eurodance / trance EDM, four-on-the-floor kick, offbeat bass, supersaw stabs, rave piano chords, uplifting breakdown and drop, vintage synths, club mix",
      bpm: 140, key: "A minor", meter: "4/4", voice: "female", lang: "en", mode: "vocal" },
    { name: "Punk Rock", cat: "rock", th: "พังก์ร็อก", style: "Fast melodic punk rock, buzzing power-chord guitars, driving eighth-note bass, energetic snare-heavy drums, shouted gang-vocal chorus, raw garage production",
      bpm: 176, key: "D major", meter: "4/4", voice: "male", lang: "en", mode: "vocal" },
    { name: "Japanese Anime BGM", cat: "inst asia", th: "BGM อนิเมะญี่ปุ่น", style: "Japanese anime slice-of-life background music, light orchestral strings, glockenspiel, acoustic guitar, flute melody, gentle pizzicato, warm and nostalgic",
      bpm: 100, key: "G major", meter: "4/4", voice: "", lang: "", mode: "instrumental" },
    { name: "Lo-Fi Chill", cat: "inst", th: "โลไฟชิล", style: "Lo-fi chill hip hop beat, dusty swung drums, mellow Rhodes jazz chords, warm upright bass, vinyl crackle, tape saturation, relaxing study vibe",
      bpm: 78, key: "F major", meter: "4/4", voice: "", lang: "", mode: "instrumental" },
    { name: "Cinematic Trailer", cat: "inst", th: "ดนตรีตัวอย่างหนัง", style: "Epic cinematic trailer music, huge taiko and orchestral percussion, brass stabs, rising string ostinato, braams, dark tension building to a massive climax",
      bpm: 90, key: "C minor", meter: "4/4", voice: "", lang: "", mode: "instrumental" },
    // ---- expanded genre set (descriptive tags only, no artist names) ----
    { name: "Nu-Metal", cat: "rock", th: "นูเมทัล", style: "2000s nu-metal anthem, heavy drop-tuned syncopated electric guitar riffs, thick groovy bassline, turntable scratches and dark synth textures, dynamic verse-to-chorus contrast with rhythmic vocal delivery exploding into a soaring emotional rock chorus, punchy live drums",
      bpm: 102, key: "D minor", meter: "4/4", voice: "male", lang: "en", mode: "vocal" },
    { name: "Heavy Metal", cat: "rock", th: "เฮฟวีเมทัล", style: "Classic and modern heavy metal, galloping palm-muted riffs, twin harmonized lead guitars, blazing guitar solo, double-kick drums, driving bass, powerful high-range clean male vocal with grit, epic fist-pumping chorus, big arena production",
      bpm: 145, key: "E minor", meter: "4/4", voice: "male", lang: "en", mode: "vocal" },
    { name: "K-Pop Dance", cat: "pop asia", th: "เคป็อปแดนซ์", style: "High-energy K-pop dance track, punchy trap-influenced drums switching to four-on-the-floor, deep sub bass, glossy synth stabs, rap verse into a powerful melodic pre-chorus, explosive catchy hook, dramatic beat switch in the bridge, crisp polished idol production, confident female group vocals",
      bpm: 124, key: "A minor", meter: "4/4", voice: "female", lang: "ko", mode: "vocal" },
    { name: "Japanese City Pop", cat: "pop asia", th: "ซิตี้ป็อปญี่ปุ่น", style: "1980s Japanese city pop, groovy slap bass, clean funky rhythm guitar, lush Rhodes and analog synth pads, bright brass hits, smooth disco-funk drums, breezy nostalgic night-city mood, warm female vocal, glossy analog studio sound",
      bpm: 112, key: "Bb major", meter: "4/4", voice: "female", lang: "ja", mode: "vocal" },
    { name: "Modern Luk Thung", cat: "pop asia", th: "ลูกทุ่งสมัยใหม่", style: "Modern Thai luk thung pop, phin and khaen melodic hooks, bright brass section, bouncy electric bass, upbeat Thai-dance drums, accordion-style keys, expressive emotional female vocal with ornamented melisma, warm countryside storytelling mood, polished modern mix",
      bpm: 120, key: "G major", meter: "4/4", voice: "female", lang: "th", mode: "vocal" },
    { name: "Neo-Soul R&B", cat: "urban", th: "นีโอโซล R&B", style: "Smooth neo-soul R&B, laid-back swung drums with crisp rimshots, warm round bass, jazzy Rhodes and extended chords, soft guitar licks, intimate breathy female vocal with layered harmonies and runs, late-night romantic mood, warm analog mix",
      bpm: 88, key: "Eb major", meter: "4/4", voice: "female", lang: "en", mode: "vocal" },
    { name: "Trap / Hip-Hop", cat: "urban", th: "แทรป / ฮิปฮอป", style: "Dark modern trap, booming 808 bass glides, rapid hi-hat rolls, hard snare claps, haunting bell and piano melody, atmospheric pads, confident rhythmic male rap verses with a melodic auto-tuned hook, heavy club-ready mix",
      bpm: 140, key: "F# minor", meter: "4/4", voice: "male", lang: "en", mode: "vocal" },
    { name: "Liquid Drum & Bass", cat: "electronic", th: "ลิควิดดรัมแอนด์เบส", style: "Liquid drum and bass, fast rolling breakbeats, deep warm reese and sub bass, lush atmospheric pads, soulful piano chords, uplifting euphoric drop, airy ethereal female vocal, smooth wide modern production",
      bpm: 174, key: "C minor", meter: "4/4", voice: "female", lang: "en", mode: "vocal" },
    { name: "Acoustic Folk Ballad", cat: "pop", th: "อะคูสติกโฟล์ก", style: "Warm acoustic folk ballad, fingerpicked steel-string guitar, soft brushed drums entering in the second verse, upright bass, gentle cello and harmonica, heartfelt honest male vocal, intimate storytelling, natural room sound building to a full final chorus",
      bpm: 92, key: "G major", meter: "4/4", voice: "male", lang: "en", mode: "vocal" },
    { name: "Ambient Piano", cat: "inst", th: "เปียโนแอมเบียนต์", style: "Calm ambient piano instrumental, soft felt piano motifs with long sustain, warm evolving synth pads, subtle field-recording textures, slow gentle swells, spacious reverb, peaceful reflective mood for focus and sleep",
      bpm: 70, key: "D major", meter: "4/4", voice: "", lang: "", mode: "instrumental" },
  ];
  const PRESET_CATS = [["all", "catAll"], ["pop", "catPop"], ["rock", "catRock"], ["electronic", "catElectronic"], ["urban", "catUrban"], ["asia", "catAsia"], ["inst", "catInst"]];
  const DUR_CHIPS = [30, 60, 120, 180];
  const TECH_DEFAULTS = { steps: 15, cfg: 1, sampler: "ab3", scheduler: "simple", "score-mode": "abc", "music-temp": 1, "music-topp": 0.95, "abc-temp": 0.7 };
  // The real pipeline of workflows/ace_music_flash_api.json, in execution order:
  //   1/6 #1 CheckpointLoader · 2/6 #6 GenerateABC (score + plan, a language model) · 3/6 #7 Generate Music (music tokens,
  //   a language model) · 4/6 #8–#10 latent + KSampler · 5/6 #11 VAEDecodeAudio · 6/6 #13 SaveAudio + studio mastering/Drive copy
  const STAGES = ["s1", "s2", "s3", "s4", "s5", "s6"];
  const STAGE_WEIGHT = [8, 22, 30, 30, 4, 6];
  const NODE_STAGE_IDX = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 1, "7": 2, "8": 3, "9": 3, "10": 3, "11": 4, "13": 5 };
  const NODE_NAMES = { "1": "CheckpointLoaderSimple", "2": "Caption", "3": "Lyrics", "4": "Duration", "5": "SeedNode", "6": "AceMusicFlashGenerateABC",
    "7": "TextEncodeAceMusicFlash", "8": "EmptyAceMusicFlashLatentAudio", "9": "ConditioningZeroOut", "10": "KSampler", "11": "VAEDecodeAudio", "13": "SaveAudioAdvanced" };

  // ================================================================== state
  const clientId = (() => {
    let id = null; try { id = sessionStorage.getItem("rmb.client"); } catch { /* ignore */ }
    if (!id) id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}${Math.random().toString(16).slice(2)}`;
    try { sessionStorage.setItem("rmb.client", id); } catch { /* ignore */ }
    return id;
  })();
  const S = {
    mode: "vocal", variations: 1, customDur: false, preset: -1,
    health: null, stats: null, wsOk: false, jobs: [], progress: {}, library: [], filter: "",
    current: null, loop: store.get("rmb.loop", "off"), peaks: new Map(), sentVideo: new Set(),
    favOnly: store.get("rmb.favOnly") === "1", tab: "tracks", media: [], mediaRoots: {}, mediaLoaded: false, mediaKind: "all", mediaSel: null,
  };

  // ================================================================== helpers
  let toastTimer;
  function toast(msg, err = false) {
    const el = $("#toast");
    el.textContent = msg; el.className = "toast" + (err ? " err" : ""); el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, err ? 6500 : 3000);
  }
  /** Server paths ("/api/x") resolved against the page, not the host root, so the studio also works
   *  when a proxy serves it under a sub-path (e.g. https://host/proxy/8000/). Same result at the root. */
  const rel = (path) => (/^[a-z]+:/i.test(path) ? path : String(path).replace(/^\/+/, ""));
  const absUrl = (path) => new URL(rel(path), document.baseURI);
  /** Last connection problem with the studio server (shown in the status pill, HUD and Monitor). */
  const conn = { error: "", since: 0, told: false };
  function connFail(msg) {
    if (!conn.error) conn.since = Date.now();
    conn.error = msg;
    if (!conn.told) { conn.told = true; localLog("studio", "error", `${t("connLost")}: ${msg}`); }
    document.dispatchEvent(new CustomEvent("rmb:conn", { detail: { ok: false, error: msg } }));
  }
  function connOk() {
    if (conn.error) {
      localLog("studio", "info", t("connBack"));
      conn.error = ""; conn.told = false;
      document.dispatchEvent(new CustomEvent("rmb:conn", { detail: { ok: true } }));
    }
  }
  /** Status codes a reverse proxy (Cloudflare tunnel / Colab proxy) answers with when the studio itself did not. */
  const PROXY_HINT = { 404: "proxyNotFound", 502: "proxyDown", 503: "proxyDown", 504: "proxySlow", 521: "proxyDown", 522: "proxySlow", 523: "proxyDown", 524: "proxySlow", 530: "proxyDown" };
  async function api(path, opts = {}) {
    const { timeout = 20000, ...rest } = opts;
    const ctl = window.AbortController ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeout) : null;
    let res, text;
    try {
      // credentials: send the Colab proxy's Google sign-in cookie (harmless on trycloudflare / same origin)
      res = await fetch(rel(path), { headers: { "Content-Type": "application/json" }, cache: "no-store", credentials: "include", ...(ctl ? { signal: ctl.signal } : {}), ...rest });
      text = await res.text();
    } catch (ex) {
      const msg = ex && ex.name === "AbortError" ? `${t("netTimeout")} (${Math.round(timeout / 1000)} s) · ${path}` : `${t("netError")} · ${path}`;
      connFail(msg);
      throw new Error(msg);
    } finally { if (timer) clearTimeout(timer); }
    // The studio answers errors as JSON ({"detail": ...}); a plain-text / HTML 404 or 5xx came from the proxy in between.
    const fromProxy = !res.ok && (res.status === 404 || res.status >= 500) && !/^\s*\{/.test(text || "");
    if (fromProxy) {
      const msg = `HTTP ${res.status} ${t(PROXY_HINT[res.status] || "proxyDown")} · ${path}`;
      connFail(msg);
      throw new Error(msg);
    }
    connOk();
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      let msg = data && data.detail !== undefined ? data.detail : data;
      if (Array.isArray(msg)) msg = msg.map((d) => (d.loc ? d.loc.slice(-1)[0] + ": " : "") + (d.msg || JSON.stringify(d))).join("; ");
      if (msg && typeof msg === "object") {
        if (msg.error) msg = msg.error.message || JSON.stringify(msg.error);
        if (msg && typeof msg === "object") msg = JSON.stringify(msg.node_errors || msg).slice(0, 400);
      }
      throw new Error(msg || res.statusText || `HTTP ${res.status}`);
    }
    return data;
  }
  function seg(groupSel, attr, value) {
    const sel = attr.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
    $$(`${groupSel} [data-${sel}]`).forEach((b) => {
      const on = b.dataset[attr] === String(value);
      b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on));
    });
  }
  const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
  function ensureOption(sel, v, label) { if (![...sel.options].some((o) => o.value === v)) sel.add(new Option(label || v, v)); sel.value = v; }
  function fitCanvas(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth || 300, h = c.clientHeight || 60;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    let g = null; try { g = c.getContext("2d"); } catch { g = null; }
    if (g) g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [g, w, h];
  }
  // Theme colours are read once per theme change, never inside the animation loop
  // (getComputedStyle there forces a style recalculation every frame).
  const C = { cyan: "#00F0FF", mag: "#FF2A85", amber: "#FFB800", dim: "#3B3B55" };
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    C.cyan = v("--cyan", C.cyan); C.mag = v("--magenta", C.mag); C.amber = v("--amber", C.amber); C.dim = v("--line-hi", C.dim);
  }

  // ================================================================== theme + language
  function setTheme(th) {
    th = ["glass", "punk", "light"].includes(th) ? th : "glass";
    document.documentElement.dataset.theme = th; store.set("rmb.theme3", th);
    seg("#theme-switch", "themeSet", th);
    const meta = $('meta[name="theme-color"]'); if (meta) meta.content = { light: "#ECEEF2", punk: "#09090D", glass: "#07080D" }[th];
    readColors(); drawWave(); drawEqIdle();
  }
  $("#theme-switch").addEventListener("click", (e) => { const b = e.target.closest("[data-theme-set]"); if (b) setTheme(b.dataset.themeSet); });

  function applyI18n() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    seg("#lang-switch", "lang", lang);
    document.dispatchEvent(new CustomEvent("rmb:lang", { detail: lang }));
    renderPresets(); renderGmMode(); renderGmState(); sync(); renderQueue(); renderTracks(); renderMedia(); renderNow(); renderStatus(); renderMonitor(); renderLoop();
  }
  $("#lang-switch").addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]"); if (!b) return;
    lang = b.dataset.lang; store.set("rmb.lang", lang); applyI18n();
  });

  // ================================================================== song builder: controls
  $("#keyscale").innerHTML = `<option value="">Auto</option>` +
    KEYS.flatMap((k) => [`<option value="${k} major">${k} major</option>`, `<option value="${k} minor">${k} minor</option>`]).join("");
  $("#language").innerHTML = LANGS.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join("");

  // built-in presets + the user's own presets (kept in this browser)
  let userPresets = [];
  try { userPresets = JSON.parse(store.get("rmb.presets.user", "[]")) || []; } catch { userPresets = []; }
  const saveUserPresets = () => store.set("rmb.presets.user", JSON.stringify(userPresets.slice(0, 40)));
  let presetCat = store.get("rmb.presetCat", "all");
  if (!PRESET_CATS.some(([k]) => k === presetCat)) presetCat = "all";
  function renderPresets() {
    $("#preset-cats").innerHTML = PRESET_CATS.map(([k, label]) =>
      `<button type="button" data-cat="${k}" class="${k === presetCat ? "on" : ""}">${esc(t(label))}</button>`).join("");
    const builtIn = PRESETS.map((p, i) => (presetCat === "all" || p.cat.split(" ").includes(presetCat) || i === S.preset
      ? `<button type="button" data-preset="${i}" class="${i === S.preset ? "on" : ""}" title="${esc(p.style)}">${esc(lang === "th" ? p.th : p.name)}</button>` : "")).join("");
    const mine = userPresets.map((p, i) =>
      `<button type="button" data-user="${i}" class="user${S.preset === `u${i}` ? " on" : ""}" title="${esc(p.style)}">${esc(p.name)}<span class="x" data-del-user="${i}" role="button" aria-label="${esc(t("del"))}">×</span></button>`).join("");
    $("#presets").innerHTML = builtIn + mine + `<button type="button" class="add" id="preset-add">${esc(t("addPreset"))}</button>`;
  }
  function applyPreset(p) {
    $("#style").value = p.style || ""; $("#bpm").value = p.bpm || ""; $("#keyscale").value = "";
    if (p.key) ensureOption($("#keyscale"), p.key);
    $("#timesig").value = p.meter || ""; $("#voice").value = p.voice || ""; $("#language").value = p.lang || "";
    if (p.lockPlan !== undefined) $("#lock-plan").checked = !!p.lockPlan;
    setMode(p.mode, false); renderPresets(); sync();
  }
  $("#preset-cats").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]"); if (!b) return;
    presetCat = b.dataset.cat; store.set("rmb.presetCat", presetCat); renderPresets();
  });
  $("#presets").addEventListener("click", (e) => {
    const del = e.target.closest("[data-del-user]");
    if (del) {
      e.stopPropagation();
      const i = Number(del.dataset.delUser);
      userPresets.splice(i, 1); saveUserPresets();
      if (String(S.preset).startsWith("u")) S.preset = -1;
      renderPresets(); toast(t("presetDeleted")); return;
    }
    if (e.target.closest("#preset-add")) {
      $("#preset-save").hidden = false; $("#preset-name").value = ""; $("#preset-name").focus(); return;
    }
    const u = e.target.closest("[data-user]");
    if (u) { S.preset = `u${u.dataset.user}`; applyPreset(userPresets[Number(u.dataset.user)]); return; }
    const b = e.target.closest("[data-preset]"); if (!b) return;
    S.preset = Number(b.dataset.preset);
    applyPreset({ ...PRESETS[S.preset], lockPlan: undefined });
  });
  function savePreset() {
    const name = $("#preset-name").value.trim();
    if (!name) { toast(t("presetNeedName"), true); $("#preset-name").focus(); return; }
    const p = { name: name.slice(0, 32), style: $("#style").value.trim(), bpm: $("#bpm").value, key: $("#keyscale").value,
      meter: $("#timesig").value, voice: $("#voice").value, lang: $("#language").value, lockPlan: $("#lock-plan").checked, mode: S.mode };
    const same = userPresets.findIndex((x) => x.name.toLowerCase() === p.name.toLowerCase());
    if (same >= 0) userPresets[same] = p; else userPresets.push(p);
    saveUserPresets();
    S.preset = `u${same >= 0 ? same : userPresets.length - 1}`;
    $("#preset-save").hidden = true; renderPresets(); sync(); toast(t("presetSaved"));
  }
  $("#preset-save-ok").addEventListener("click", savePreset);
  $("#preset-save-cancel").addEventListener("click", () => { $("#preset-save").hidden = true; });
  $("#preset-name").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); savePreset(); }
    if (e.key === "Escape") $("#preset-save").hidden = true;
  });

  function setMode(m, doSync = true) {
    S.mode = m === "instrumental" ? "instrumental" : "vocal";
    seg("#mode", "mode", S.mode);
    if (doSync) sync();
  }
  $("#mode").addEventListener("click", (e) => { const b = e.target.closest("[data-mode]"); if (b) setMode(b.dataset.mode); });

  $("#tags").addEventListener("click", (e) => { const b = e.target.closest("[data-tag]"); if (b) insertTag(b.dataset.tag); });
  function insertTag(tag) {
    const ta = $("#lyrics"); if (ta.disabled) return;
    const s = ta.selectionStart ?? ta.value.length, en = ta.selectionEnd ?? s, v = ta.value;
    const before = v.slice(0, s);
    const prefix = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const ins = `${prefix}${tag}\n`;
    ta.value = before + ins + v.slice(en);
    ta.selectionStart = ta.selectionEnd = s + ins.length; ta.focus(); sync();
  }

  // duration: chips 30/60/120/180 or a custom slider (15–600 s) — #duration is the single source of truth
  function setDuration(sec, custom) {
    sec = Math.min(600, Math.max(15, Math.round(Number(sec) / 5) * 5 || 60));
    $("#duration").value = sec;
    S.customDur = custom === undefined ? !DUR_CHIPS.includes(sec) : !!custom;
    sync();
  }
  $("#dur-chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sec]"); if (!b) return;
    if (b.dataset.sec === "custom") setDuration($("#duration").value, true); else setDuration(Number(b.dataset.sec), false);
  });
  $("#var-chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-var]"); if (!b) return;
    S.variations = Number(b.dataset.var); sync();
  });
  $("#seed-dice").addEventListener("click", () => { $("#seed").value = randomSeed(); sync(); });
  $("#adv-reset").addEventListener("click", () => {
    for (const [id, v] of Object.entries(TECH_DEFAULTS)) { const el = $("#" + id); if (el) el.value = v; }
    ensureOption($("#sampler"), "ab3"); ensureOption($("#scheduler"), "simple");
    sync(); toast(t("advDone"));
  });

  /** The text that goes into node #2 (Caption). */
  function composeCaption() {
    const parts = [];
    const style = $("#style").value.trim().replace(/[\s,]+$/, "");
    if (style) parts.push(style);
    const bpm = parseInt($("#bpm").value, 10);
    if (bpm) parts.push(`${bpm} BPM`);
    if ($("#timesig").value) parts.push($("#timesig").value);
    if ($("#keyscale").value) parts.push($("#keyscale").value);
    if (S.mode === "instrumental") parts.push("instrumental, no vocals");
    else {
      if ($("#voice").value) parts.push(VOICE_TEXT[$("#voice").value]);
      const l = $("#language").value; if (l) parts.push(`${LANG_NAME[l]}-language vocals`);
    }
    return parts.join(", ");
  }

  function uiState() {
    return {
      style: $("#style").value, vocal: S.mode, bpm: $("#bpm").value, key: $("#keyscale").value, meter: $("#timesig").value,
      voice: $("#voice").value, lang: $("#language").value, lockPlan: $("#lock-plan").checked, lyrics: $("#lyrics").value,
      duration: Number($("#duration").value), customDur: S.customDur, variations: S.variations, title: $("#title").value,
      seed: $("#seed").value, seedLock: $("#seed-lock").checked, steps: $("#steps").value, cfg: $("#cfg").value,
      sampler: $("#sampler").value, scheduler: $("#scheduler").value, format: $("#format").value, scoreMode: $("#score-mode").value,
      musicTemp: $("#music-temp").value, musicTopP: $("#music-topp").value, abcTemp: $("#abc-temp").value, preset: S.preset,
      fadeOut: $("#fade-out").checked, loudnorm: $("#loudnorm").checked, naturalEnding: $("#natural-ending").checked,
    };
  }
  function loadUi(u) {
    if (!u) return;
    const set = (id, v) => { if (v !== undefined && v !== null) $("#" + id).value = v; };
    set("style", u.style); set("bpm", u.bpm); set("timesig", u.meter); set("voice", u.voice); set("language", u.lang);
    set("lyrics", u.lyrics); set("title", u.title); set("seed", u.seed); set("steps", u.steps); set("cfg", u.cfg);
    set("score-mode", u.scoreMode); set("music-temp", u.musicTemp); set("music-topp", u.musicTopP); set("abc-temp", u.abcTemp);
    if (u.key !== undefined) { if (u.key) ensureOption($("#keyscale"), u.key); else $("#keyscale").value = ""; }
    if (u.format) { $("#format").value = u.format; if (!$("#format").value) $("#format").selectedIndex = 0; }
    if (u.sampler) ensureOption($("#sampler"), u.sampler);
    if (u.scheduler) ensureOption($("#scheduler"), u.scheduler);
    if (u.lockPlan !== undefined) $("#lock-plan").checked = !!u.lockPlan;
    if (u.seedLock !== undefined) $("#seed-lock").checked = !!u.seedLock;
    if (u.vocal) S.mode = u.vocal === "instrumental" ? "instrumental" : "vocal";
    if (u.variations) S.variations = Math.min(4, Math.max(1, Number(u.variations) || 1));
    if (u.preset !== undefined) S.preset = String(u.preset).startsWith("u") ? u.preset : Number(u.preset);
    if (u.fadeOut !== undefined) $("#fade-out").checked = !!u.fadeOut;
    if (u.loudnorm !== undefined) $("#loudnorm").checked = !!u.loudnorm;
    if (u.naturalEnding !== undefined) $("#natural-ending").checked = !!u.naturalEnding;
    if (u.duration) { $("#duration").value = u.duration; S.customDur = u.customDur !== undefined ? !!u.customDur : !DUR_CHIPS.includes(Number(u.duration)); }
    seg("#mode", "mode", S.mode); renderPresets(); sync();
  }

  /** Re-derive every dependent piece of UI from the form. Called on every input. */
  function sync() {
    const inst = S.mode === "instrumental";
    const ly = $("#lyrics");
    ly.disabled = inst;
    $("#inst-note").hidden = !inst;
    $("#tags").classList.toggle("off", inst);
    const badge = $("#lyrics-state");
    badge.textContent = inst ? t("stInst") : t("stVocal");
    badge.className = "state-badge " + (inst ? "inst" : "vocal");
    $$(".vocal-only").forEach((el) => { el.classList.toggle("off", inst); $$("select", el).forEach((s) => { s.disabled = inst; }); });

    const cap = composeCaption();
    const ending = !inst && $("#natural-ending").checked && ly.value.trim();
    $("#caption-out").textContent = (cap || "—") + (ending ? `\n\n+ ${t("endingNote")}` : "");
    const n = cap.length + (inst ? 0 : ly.value.length);
    const cc = $("#char-count"); cc.textContent = `${n} / 4096`; cc.style.color = n > 4096 ? "var(--red)" : "";

    const d = Number($("#duration").value);
    $("#dur-val").textContent = mmss(d);
    $("#custom-dur").hidden = !S.customDur;
    seg("#dur-chips", "sec", S.customDur ? "custom" : String(d));
    seg("#var-chips", "var", S.variations);
    $("#gen-label").textContent = t("generate") + (S.variations > 1 ? ` ×${S.variations}` : "");
    store.set("rmb.patch", JSON.stringify(uiState()));
  }
  const outsideSync = (e) => !e.target.closest("#composer") && !e.target.closest("#preset-save");
  $("#builder").addEventListener("input", (e) => { if (e.target.id === "style" && S.preset !== -1) { S.preset = -1; renderPresets(); } if (outsideSync(e)) sync(); });
  $("#builder").addEventListener("change", (e) => { if (outsideSync(e)) sync(); });
  // Ctrl/⌘ + Enter = Generate, from anywhere in the Song Builder
  $("#builder").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.target.closest("#composer") && !e.target.closest("#preset-save")) { e.preventDefault(); submitGenerate(); }
  });

  // ================================================================== generate
  let genBusy = false;
  async function submitGenerate() {
    if (genBusy) return;
    const err = $("#form-error"); err.hidden = true;
    const caption = composeCaption();
    const inst = S.mode === "instrumental";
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
      format: fmt, quality: quality || "", fade_out: $("#fade-out").checked, fade_seconds: 1.5, loudnorm: $("#loudnorm").checked,
      natural_ending: $("#natural-ending").checked,
      ui: uiState(), client_id: clientId,
    };
    sync();
    ensureGraph(); // the click is a user gesture: unlock audio now so the "done" chime can play later
    genBusy = true;
    const btn = $("#gen-btn"); btn.disabled = true; $("#gen-label").textContent = t("queuing");
    try {
      const res = await api("/api/generate", { method: "POST", body: JSON.stringify(body) });
      (res.jobs || []).forEach(upsertJob);
      toast(`${t("sent")} · ${(res.jobs || []).length}×`);
      schedulePoll(500); renderStatus(); renderRender();
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false; toast(t("failed"), true);
    } finally {
      setTimeout(() => { genBusy = false; btn.disabled = false; sync(); }, 600);
    }
  }
  $("#builder").addEventListener("submit", (e) => { e.preventDefault(); submitGenerate(); });

  // ================================================================== Gemini AI composer (browser → Google only)
  const GM_BASE = "https://generativelanguage.googleapis.com/v1beta";
  const GM_DEFAULT = "gemini-2.5-flash";
  const GM_FALLBACK = "gemini-3.8-flash";
  const gmKey = $("#gm-key"), gmModel = $("#gm-model");
  let gmMode = "idea", gmUndo = null, gmPolished = "";
  gmKey.value = store.get("rmb.gemini.key", "");
  gmModel.value = store.get("rmb.gemini.model", GM_DEFAULT) || GM_DEFAULT;
  gmKey.addEventListener("change", () => { const k = gmKey.value.trim(); if (k) store.set("rmb.gemini.key", k); else store.del("rmb.gemini.key"); });
  gmModel.addEventListener("change", () => store.set("rmb.gemini.model", gmModel.value.trim() || GM_DEFAULT));
  if (store.get("rmb.composer.open") === "1") $("#composer").open = true;
  $("#composer").addEventListener("toggle", () => store.set("rmb.composer.open", $("#composer").open ? "1" : "0"));

  function gmStatus(msg, kind = "") { const el = $("#gm-status"); el.textContent = msg; el.className = "gm-status" + (kind ? " " + kind : ""); }
  function renderGmMode() {
    seg("#gm-mode", "gm", gmMode);
    $("#gm-idea-pane").hidden = gmMode !== "idea";
    $("#gm-polish-pane").hidden = gmMode !== "polish";
    $("#gm-run-label").textContent = t(gmMode === "idea" ? "gmCompose" : "gmPolish");
  }
  $("#gm-mode").addEventListener("click", (e) => {
    const b = e.target.closest("[data-gm]"); if (!b) return;
    gmMode = b.dataset.gm; renderGmMode(); $("#gm-result").hidden = true; gmStatus("");
  });
  // ---- Gemini status: the key is checked with GET /v1beta/models (a metadata call, no tokens used).
  //      The key goes in the x-goog-api-key header rather than ?key= so it never lands in URLs or logs.
  let gmState = "none", gmCheckSeq = 0, gmCheckTimer = null;
  function renderGmState() {
    const label = { none: "gmNoKey", checking: "gmChecking", online: "gmOnline", invalid: "gmInvalid", offline: "gmOffline" }[gmState];
    ["#gm-pill", "#gm-mini"].forEach((sel) => { $(sel).dataset.state = gmState; });
    $("#gm-pill-text").textContent = t(label);
    $("#gm-mini").dataset.tip = `${t("gmMiniTip")} · ${t(label)}`;
    document.dispatchEvent(new CustomEvent("rmb:gemini", { detail: { state: gmState, label: t(label) } }));
  }
  async function verifyGemini(showList = false) {
    const key = gmKey.value.trim();
    const seq = ++gmCheckSeq;
    if (!key) { gmState = "none"; renderGmState(); if (showList) { gmStatus(t("noKey"), "err"); gmKey.focus(); } return; }
    gmState = "checking"; renderGmState();
    try {
      const res = await fetch(`${GM_BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
      const data = await res.json().catch(() => ({}));
      if (seq !== gmCheckSeq) return;                // a newer check started
      if (!res.ok) {
        gmState = [400, 401, 403].includes(res.status) ? "invalid" : "offline"; renderGmState();
        if (showList) gmStatus((data.error && data.error.message) || res.statusText, "err");
        return;
      }
      gmState = "online"; renderGmState();
      store.set("rmb.gemini.key", key);
      const names = (data.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent") && /gemini/i.test(m.name))
        .map((m) => m.name.replace(/^models\//, ""));
      if (names.length) $("#gm-models").innerHTML = names.map((n) => `<option value="${esc(n)}"></option>`).join("");
      if (showList) gmStatus(`${t("models")}: ${names.length}`, "ok");
    } catch (ex) {
      if (seq !== gmCheckSeq) return;
      gmState = "offline"; renderGmState();
      if (showList) gmStatus(ex.message, "err");
    }
  }
  $("#gm-list").addEventListener("click", () => verifyGemini(true));
  gmKey.addEventListener("input", () => { clearTimeout(gmCheckTimer); gmCheckTimer = setTimeout(() => verifyGemini(false), 700); });
  $("#gm-mini").addEventListener("click", () => {
    if (window.RMB && window.RMB.setView) window.RMB.setView("studio");
    $("#composer").open = true;
    const c = $("#composer"); if (c.scrollIntoView) c.scrollIntoView({ behavior: "smooth", block: "center" });
    if (gmState === "none") setTimeout(() => gmKey.focus(), 300);
  });
  window.addEventListener("online", () => verifyGemini(false));

  const IDEA_SCHEMA = {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" }, caption: { type: "STRING" }, lyrics: { type: "STRING" },
      bpm: { type: "INTEGER" }, key: { type: "STRING" }, duration: { type: "INTEGER" },
      language: { type: "STRING" }, voice: { type: "STRING", enum: ["male", "female", "duet", "none"] },
      instrumental: { type: "BOOLEAN" }, structure: { type: "STRING" }, reference_summary: { type: "STRING" },
      reference_names: { type: "ARRAY", items: { type: "STRING" } },
    },
    required: ["caption", "lyrics", "bpm", "key", "duration"],
    propertyOrdering: ["reference_names", "reference_summary", "title", "caption", "lyrics", "bpm", "key", "duration", "language", "voice", "instrumental", "structure"],
  };
  const POLISH_SCHEMA = { type: "OBJECT", properties: { lyrics: { type: "STRING" }, notes: { type: "STRING" } }, required: ["lyrics"], propertyOrdering: ["lyrics", "notes"] };
  const SECTION_TAGS = "[Intro], [Verse], [Pre-Chorus], [Chorus], [Bridge], [Instrumental Break], [Outro]";

  // YouTube links are sent to Gemini as a video part (file_data.file_uri), so it listens to the
  // actual song. Artist / song names can only be matched from Gemini's own knowledge.
  const YT_RE = /(?:youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/i;
  function parseReference(raw) {
    const text = String(raw || "").trim();
    if (!text) return null;
    const m = text.match(YT_RE);
    if (m) return { youtube: `https://www.youtube.com/watch?v=${m[1]}`, text: text.replace(m[0], "").replace(/https?:\/\/\S*/g, "").trim() };
    return { youtube: "", text };
  }
  /** Keep names out of the caption: ACE Music works from descriptive tags, and names don't belong in it. */
  function scrubNames(caption, ref, extra = []) {
    const source = [ref && ref.text, ...(Array.isArray(extra) ? extra : [])].filter(Boolean).join(" | ");
    if (!source) return caption;
    let out = caption;
    source.split(/[-–—|,/]+|\bby\b/i).map((x) => x.trim()).filter((x) => x.length >= 3).forEach((name) => {
      out = out.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), "");
    });
    return out
      .replace(/\b(in the style of|inspired by|similar to|reminiscent of|à la|like)\s*(?=,|$)/gi, "")   // connector left before a removed name
      .replace(/(^|[\s,])-(like|style|esque|inspired)\b/gi, "$1")                                       // "-like" left after a removed name
      .replace(/\s*,\s*(,\s*)+/g, ", ").replace(/^[\s,]+|[\s,]+$/g, "").replace(/\s{2,}/g, " ").replace(/\s+,/g, ",");
  }
  function ideaPrompt(idea, langPref, ref) {
    const langRule = langPref === "instrumental"
      ? "This is an INSTRUMENTAL track: set lyrics to an empty string, instrumental to true, voice to \"none\" and language to \"\"."
      : langPref === "auto"
        ? "Write the lyrics in the same language as the concept (Thai concept → Thai lyrics), unless the concept asks for another language."
        : `Write the lyrics in ${LANG_NAME[langPref] || langPref}.`;
    const system = [
      "You are a hit songwriter and music producer preparing inputs for the ACE Music V1 Flash text-to-music model (it renders 48 kHz stereo songs from a caption and lyrics).",
      "Return ONLY one JSON object with these fields:",
      "- title: short song title in the lyric language.",
      "- caption: ENGLISH, 25–60 words, comma-separated descriptive phrases: genre and sub-genre, mood, era, instrumentation, drum and bass character, vocal timbre and delivery (e.g. \"clean powerful male vocal, no screaming\"), arrangement arc (intro, build, drop), production and mix. Do not put BPM, key or lyrics in the caption.",
      `- lyrics: section tags on their own lines, chosen from ${SECTION_TAGS}; a blank line between sections; short singable lines (Thai about 6–10 syllables, English about 5–9 syllables); keep matching lines the same length; a memorable chorus hook that repeats.`,
      "- bpm: integer tempo that fits the genre (50–200).",
      "- key: musical key written like \"C# minor\" or \"Eb major\".",
      "- duration: integer seconds that fits the song structure (60–300 for a normal song, at most 600).",
      "- language: ISO 639-1 code of the lyrics (th, en, ja, zh, ko …).",
      "- voice: male, female, duet or none.",
      "- instrumental: true only when there are no lyrics.",
      "Size the lyrics to the duration: roughly two sung lines per 8 seconds of vocals at a medium tempo.",
      "End the lyrics with an [Outro] section so the song can resolve naturally.",
      langRule,
    ];
    if (ref) {
      system.push(
        "",
        "REFERENCE MODE. The songwriter gives a reference song or artist. Act as a style and structure translator:",
        "- Analyse its musical DNA: genre and sub-genre, era, vocal timbre and delivery, signature instruments and sounds, drum feel, energy arc, tempo, key and section structure.",
        "- Put that DNA into the caption as descriptive tags. NEVER write any artist name, band name, song title or album name anywhere in the output.",
        "- bpm and key should match the reference as closely as you can tell; structure: one line listing the reference's section order (e.g. Intro - Verse - Pre-Chorus - Chorus - Verse - Chorus - Bridge - Chorus - Outro).",
        "- Lyrics: completely ORIGINAL words that follow the reference's section structure and phrasing density. Never quote, paraphrase or translate the reference's lyrics, and never reuse its title or hook words. Use the songwriter's theme if one is given, otherwise invent a fresh theme in the same mood.",
        "- reference_names: the artist and song names you identified, as a list. They are used only to make sure no name reaches the music model; never repeat them in any other field.",
        "- reference_summary: one or two sentences describing the reference's sound in neutral musical terms (no names), and say whether you listened to audio or relied on what you know.",
        ref.youtube
          ? "The reference is the attached YouTube video: listen to its audio track."
          : "You cannot hear the reference: rely on what you know about it. If you don't know it, infer from the words given and say so in reference_summary.",
      );
    }
    const user = [ref ? `Reference: ${ref.youtube ? "(attached YouTube video)" : ""} ${ref.text}`.trim() : "", idea ? `Song concept / theme: ${idea}` : "Song concept / theme: (none given; invent one in the reference's mood)"]
      .filter(Boolean).join("\n");
    return { system: system.join("\n"), user, video: ref && ref.youtube ? ref.youtube : "" };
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
  async function gemini(model, key, prompt, schema, useSchema = true, lowRes = true) {
    const generationConfig = { temperature: schema === POLISH_SCHEMA ? 0.6 : 0.95, responseMimeType: "application/json" };
    if (useSchema) generationConfig.responseSchema = schema;
    const parts = [{ text: prompt.user }];
    if (prompt.video) {
      parts.unshift({ file_data: { file_uri: prompt.video } });
      if (lowRes) generationConfig.mediaResolution = "MEDIA_RESOLUTION_LOW"; // fewer video tokens; the audio is what matters
    }
    const res = await fetch(`${GM_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: prompt.system }] }, contents: [{ role: "user", parts }], generationConfig }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error((data.error && data.error.message) || `${res.status} ${res.statusText}`); e.status = res.status; throw e; }
    const cand = (data.candidates || [])[0];
    const text = (((cand || {}).content || {}).parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
    if (!text) throw new Error(`Empty response${cand && cand.finishReason ? ` (${cand.finishReason})` : ""}`);
    return parseJson(text);
  }
  function parseJson(text) {
    const s = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    try { return JSON.parse(s); } catch { /* fall through */ }
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error("Gemini did not return JSON");
  }
  /** Chosen model; on a schema error retry without the schema; if the model is unavailable, fall back once. */
  async function callGemini(prompt, schema) {
    const key = gmKey.value.trim();
    let model = gmModel.value.trim() || GM_DEFAULT;
    const attempt = async (m) => {
      try { return await gemini(m, key, prompt, schema, true); }
      catch (ex) {
        if (ex.status === 400 && /media_?resolution/i.test(ex.message)) return gemini(m, key, prompt, schema, true, false);
        if (ex.status === 400 && /schema/i.test(ex.message)) return gemini(m, key, prompt, schema, false);
        throw ex;
      }
    };
    try { return { data: await attempt(model), model }; }
    catch (ex) {
      const unavailable = ex.status === 404 || (ex.status === 403 && /model/i.test(ex.message)) || /not found|no longer available|not supported for generateContent/i.test(ex.message);
      if (unavailable && model !== GM_FALLBACK) {
        gmStatus(`${model} ${t("gmFallback")} ${GM_FALLBACK}…`);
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
    return v.includes("ไทย") ? "th" : "";
  }
  function applyIdea(r) {
    gmUndo = uiState();
    const instrumental = !!r.instrumental || !String(r.lyrics || "").replace(/\[[^\]]*\]/g, "").trim();
    $("#style").value = String(r.caption || "").trim();
    $("#bpm").value = Number.isFinite(+r.bpm) && +r.bpm >= 30 && +r.bpm <= 300 ? Math.round(+r.bpm) : "";
    const key = normalizeKey(r.key);
    if (key) ensureOption($("#keyscale"), key); else $("#keyscale").value = "";
    $("#timesig").value = "";
    S.preset = -1;
    S.mode = instrumental ? "instrumental" : "vocal"; seg("#mode", "mode", S.mode);
    if (!instrumental) {
      $("#lyrics").value = String(r.lyrics || "").trim();
      $("#voice").value = ["male", "female", "duet"].includes(r.voice) ? r.voice : "";
      $("#language").value = normalizeLang(r.language);
    }
    if (r.title) $("#title").value = String(r.title).slice(0, 80);
    renderPresets();
    if (Number.isFinite(+r.duration) && +r.duration > 0) setDuration(+r.duration); else sync();
  }
  function showResult(meta, body, polish) {
    $("#gm-meta").innerHTML = meta.filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v, cls]) => `<span class="badge ${cls || ""}">${esc(k)} ${esc(v)}</span>`).join("");
    $("#gm-out").textContent = body;
    $("#gm-apply").hidden = !polish;
    $("#gm-result").hidden = false;
  }
  $("#gm-run").addEventListener("click", async () => {
    const key = gmKey.value.trim();
    if (!key) { gmStatus(t("noKey"), "err"); gmKey.focus(); return; }
    store.set("rmb.gemini.key", key);
    let prompt, schema;
    let ref = null;
    if (gmMode === "idea") {
      const idea = $("#gm-idea").value.trim();
      ref = parseReference($("#gm-ref").value);
      if (!idea && !ref) { gmStatus(t("gmNeedIdeaOrRef"), "err"); $("#gm-idea").focus(); return; }
      prompt = ideaPrompt(idea, $("#gm-lang").value, ref); schema = IDEA_SCHEMA;
    } else {
      const lyrics = $("#lyrics").value.trim();
      if (!lyrics || S.mode === "instrumental") { gmStatus(t("gmNeedLyrics"), "err"); return; }
      prompt = polishPrompt(lyrics, $("#gm-notes").value.trim()); schema = POLISH_SCHEMA;
    }
    const btn = $("#gm-run");
    btn.disabled = true; btn.classList.add("busy"); gmStatus(t("writing"));
    try {
      const { data, model } = await callGemini(prompt, schema);
      if (gmMode === "idea") {
        if (!data || typeof data.caption !== "string" || !data.caption.trim()) throw new Error("Gemini returned no caption");
        if (ref) {
          data.caption = scrubNames(data.caption, ref, data.reference_names);
          data.title = scrubNames(String(data.title || ""), ref, data.reference_names) || data.title;
        }
        applyIdea(data);
        showResult([["♪", data.title], ["BPM", data.bpm], ["KEY", normalizeKey(data.key) || data.key], ["⏱", data.duration ? mmss(data.duration) : ""],
          [data.instrumental ? "BGM" : "LANG", data.instrumental ? "" : data.language, "m"], ["AI", model, "a"],
          ...(ref ? [[ref.youtube ? "🎧" : "🧠", t(ref.youtube ? "gmListened" : "gmKnowledge"), "a"]] : [])],
        [data.reference_summary, data.structure ? `Structure: ${data.structure}` : "", data.caption, data.instrumental ? "(instrumental)" : String(data.lyrics || "")]
          .filter(Boolean).join("\n\n"), false);
        $("#gm-undo").hidden = false;
        gmStatus(t("gmApplied"), "ok"); toast(t("gmApplied"));
        if ($("#gm-autorender").checked) setTimeout(submitGenerate, 250);
      } else {
        gmPolished = String((data && data.lyrics) || "").trim();
        if (!gmPolished) throw new Error("Gemini returned no lyrics");
        showResult([["AI", model, "a"], ["✎", data.notes || ""]], gmPolished, true);
        gmStatus(t("gmPolished"), "ok");
      }
    } catch (ex) {
      gmStatus(ex.message, "err");
      if (ex.status === 400 && /api key/i.test(ex.message) || ex.status === 401 || ex.status === 403) { gmState = "invalid"; renderGmState(); }
    } finally { btn.disabled = false; btn.classList.remove("busy"); }
  });
  $("#gm-apply").addEventListener("click", () => {
    if (!gmPolished) return;
    gmUndo = uiState();
    $("#lyrics").value = gmPolished; sync();
    $("#gm-undo").hidden = false; $("#gm-apply").hidden = true; toast(t("gmApplied"));
  });
  $("#gm-undo").addEventListener("click", () => {
    if (!gmUndo) return;
    loadUi(gmUndo); gmUndo = null; $("#gm-undo").hidden = true; toast(t("gmUndone")); gmStatus(t("gmUndone"));
  });

  // ================================================================== jobs / queue / render progress
  const isActive = (j) => ["queued", "running", "saving"].includes(j.status);
  function upsertJob(job) {
    const i = S.jobs.findIndex((j) => j.prompt_id === job.prompt_id);
    if (i >= 0) S.jobs[i] = { ...S.jobs[i], ...job }; else S.jobs.unshift(job);
    renderQueue();
  }
  /** Where a job is in the 6-stage pipeline: stage index, progress inside the stage, overall %, label. */
  function jobInfo(j) {
    const skipScore = (j.settings || {}).score_mode && (j.settings || {}).score_mode !== "abc";
    const done = (idx) => STAGE_WEIGHT.slice(0, idx).reduce((a, w) => a + w, 0);
    if (j.status === "queued") return { idx: -1, frac: 0, pct: 0, indet: true, label: t("sQueue"), skipScore };
    if (j.status === "done") return { idx: 6, frac: 1, pct: 100, indet: false, label: t("st_done"), skipScore };
    if (j.status === "saving") return { idx: 5, frac: 0.5, pct: 97, indet: true, label: t("s6"), skipScore };
    if (j.status !== "running") return { idx: -1, frac: 0, pct: 0, indet: false, label: t("st_" + j.status), skipScore };
    const p = S.progress[j.prompt_id] || { idx: 0 };
    const idx = p.idx || 0;
    let frac = 0.3, indet = true, detail = "";
    if (idx === 1 && p.value) {
      // the score node allows up to 8192 tokens but stops when the score is complete, so the
      // token count is shown instead of a misleading "x / 8192" percentage
      frac = 1 - Math.exp(-p.value / 1500); detail = ` · ${p.value.toLocaleString()} ${t("sTokens")}`;
    } else if (idx === 2 && p.max) {
      frac = p.value / p.max; indet = false; detail = ` · ${p.value.toLocaleString()} / ${p.max.toLocaleString()} ${t("sTokens")}`;
    } else if (idx === 3 && p.max && String(p.node) === "10") {
      frac = p.value / p.max; indet = false; detail = ` · ${t("sStep")} ${p.value} / ${p.max}`;
    }
    frac = Math.max(0, Math.min(1, frac));
    const pct = Math.min(99, Math.round(done(idx) + STAGE_WEIGHT[idx] * frac));
    return { idx, frac, pct, indet, label: `${idx + 1}/6 ${t(STAGES[idx])}${detail}`, skipScore };
  }
  const jobPct = (j) => jobInfo(j).pct;

  // ---- UI updates from websocket bursts are coalesced: at most 4 repaints per second ----
  let uiTimer = null;
  function scheduleUi() { if (!uiTimer) uiTimer = setTimeout(() => { uiTimer = null; renderQueue(); }, 250); }

  // ---- elapsed / ETA ----
  const elapsedBase = {};   // prompt_id → { sec, at } from the server's /api/jobs
  function elapsedOf(j) {
    const p = S.progress[j.prompt_id];
    if (p && p.t0) return (performance.now() - p.t0) / 1000;
    const b = elapsedBase[j.prompt_id];
    return b ? b.sec + (performance.now() - b.at) / 1000 : 0;
  }
  let renderHist = [];
  try { renderHist = JSON.parse(store.get("rmb.renderStats", "[]")) || []; } catch { renderHist = []; }
  function rememberRender(j) {
    if (!j.elapsed || !(j.settings || {}).duration) return;
    renderHist.push({ r: j.elapsed / j.settings.duration, m: j.settings.score_mode || "abc" });
    renderHist = renderHist.slice(-10); store.set("rmb.renderStats", JSON.stringify(renderHist));
  }
  function etaOf(j, info, el) {
    if (info.pct >= 12) return el * (100 - info.pct) / info.pct;
    const same = renderHist.filter((h) => h.m === ((j.settings || {}).score_mode || "abc"));
    if (!same.length) return null;
    const r = same.reduce((a, h) => a + h.r, 0) / same.length;
    return Math.max(0, r * ((j.settings || {}).duration || 60) - el);
  }

  function renderQueue() {
    const ul = $("#queue"); if (!ul) return;
    const active = S.jobs.filter(isActive).length;
    $("#n-queue").textContent = active;
    const list = S.jobs.slice(0, 20);
    if (!list.length) { ul.innerHTML = `<li class="empty">${esc(t("queueEmpty"))}</li>`; renderRender(); return; }
    ul.innerHTML = list.map((j) => {
      const s = j.settings || {};
      const info = jobInfo(j), pct = info.pct;
      let sub = `≤${mmss(s.duration)} · ${s.instrumental ? t("inst") : t("vocal")} · seed ${j.seed}`;
      if (j.status === "running" || j.status === "saving") sub = `${info.label} · ${sub}`;
      const acts = [];
      if (isActive(j) && j.status !== "saving") acts.push(`<button type="button" class="ibtn del" data-cancel="${esc(j.prompt_id)}">✕ ${esc(t("cancel"))}</button>`);
      if (j.status === "done" && j.tracks && j.tracks[0]) acts.push(`<button type="button" class="ibtn" data-playname="${esc(j.tracks[0])}">▶ ${esc(t("play"))}</button>`);
      acts.push(`<button type="button" class="ibtn reuse" data-reusejob="${esc(j.prompt_id)}">↺ ${esc(t("reuse"))}</button>`);
      return `<li class="job"><div class="job-top"><span class="job-title" title="${esc(s.caption)}">${esc(j.title || (s.caption || "").slice(0, 60))}</span>
        <span class="job-state ${esc(j.status)}">${esc(t("st_" + j.status))}</span></div>
        <div class="job-sub">${esc(sub)}</div>
        ${isActive(j) ? `<div class="job-bar"><span style="width:${pct}%"></span></div>` : ""}
        ${j.error ? `<div class="job-err">${esc(j.error)}</div>` : ""}
        <div class="job-acts">${acts.join("")}</div></li>`;
    }).join("");
    renderRender();
  }
  /** Progress ring around the disc, the render panel (stage, elapsed, ETA, variation, RAM/VRAM) and the status pill. */
  let tick = null;
  function renderRender() {
    const running = S.jobs.find((j) => j.status === "running") || S.jobs.find((j) => j.status === "saving");
    const queued = S.jobs.filter((j) => j.status === "queued");
    const wrap = $("#disc-wrap"), badge = $("#render-badge"), panel = $("#render-panel");
    if (!running && !queued.length) {
      wrap.classList.remove("rendering", "indet"); badge.hidden = true; panel.hidden = true;
      $("#ring-fill").style.strokeDasharray = "0 100";
      if (tick) { clearInterval(tick); tick = null; }
      renderStatus(); kickLoop(); return;
    }
    if (!tick) tick = setInterval(renderRender, 1000);   // elapsed / ETA clock
    wrap.classList.add("rendering");
    badge.hidden = false; panel.hidden = false;
    const j = running || queued[queued.length - 1];
    const info = jobInfo(j);
    $("#ring-fill").style.strokeDasharray = `${info.pct} ${100 - info.pct}`;
    $("#render-pct").textContent = running ? `${info.pct}%` : `${queued.length}×`;
    $("#render-stage").textContent = running ? `${Math.max(1, info.idx + 1)}/6` : t("sQueue");
    $("#rp-stage").textContent = info.label;
    const group = S.jobs.filter((x) => x.settings && x.settings.batch && x.settings.batch === (j.settings || {}).batch);
    $("#rp-var").textContent = group.length > 1 ? `${t("varOf")} ${j.settings.variation || 1} ${t("of")} ${group.length}` : (queued.length && running ? `+${queued.length} ${t("queued").toLowerCase()}` : "");
    $$("#rp-steps i").forEach((el, i) => {
      el.className = info.skipScore && i === 1 ? "skip" : i < info.idx ? "done" : i === info.idx ? "now" : "";
    });
    const bar = $("#rp-fill");
    bar.parentElement.classList.toggle("indet", !running || info.indet);
    bar.style.width = `${Math.round((running ? info.frac : 0) * 100)}%`;
    const el = running ? elapsedOf(j) : 0;
    $("#rp-elapsed").textContent = running ? mmss(el) : "—";
    const eta = running ? etaOf(j, info, el) : null;
    $("#rp-eta").textContent = eta === null ? "—" : `~${mmss(eta)}`;
    const st = S.stats || {};
    $("#rp-ram").textContent = st.ram && st.ram.total ? `${gb(st.ram.total - st.ram.free)}/${gb(st.ram.total)} GB` : "—";
    const dev = st.devices && st.devices[0];
    $("#rp-vram").textContent = dev && dev.vram_total ? `${gb(dev.vram_total - (dev.vram_free || 0))}/${gb(dev.vram_total)} GB` : "—";
    renderStatus(); kickLoop();
  }
  $("#queue").addEventListener("click", async (e) => {
    const c = e.target.closest("[data-cancel]");
    if (c) { c.disabled = true; try { await api(`/api/jobs/${encodeURIComponent(c.dataset.cancel)}`, { method: "DELETE" }); schedulePoll(300); } catch (ex) { toast(ex.message, true); c.disabled = false; } return; }
    const r = e.target.closest("[data-reusejob]");
    if (r) { const j = S.jobs.find((x) => x.prompt_id === r.dataset.reusejob); if (j) reuse({ settings: { ...j.settings, seed: j.seed }, title: j.title }); return; }
    const p = e.target.closest("[data-playname]");
    if (p) { await loadLibrary(); const tr = S.library.find((x) => x.name === p.dataset.playname); if (tr) playTrack(tr); }
  });
  $("#interrupt").addEventListener("click", async () => {
    if (!S.jobs.some((j) => j.status === "running")) { toast(t("nothingRunning")); return; }
    try { await api("/api/interrupt", { method: "POST" }); toast(t("interrupted")); schedulePoll(400); } catch (ex) { toast(ex.message, true); }
  });

  let pollTimer = null;
  function schedulePoll(ms = 3000) { clearTimeout(pollTimer); pollTimer = setTimeout(pollJobs, ms); }
  async function pollJobs() {
    try {
      const before = new Map(S.jobs.map((j) => [j.prompt_id, j.status]));
      const list = await api("/api/jobs");
      S.jobs = Array.isArray(list) ? list : [];
      const fresh = [];
      for (const j of S.jobs) {
        const was = before.get(j.prompt_id);
        if (j.elapsed !== undefined && isActive(j)) elapsedBase[j.prompt_id] = { sec: j.elapsed, at: performance.now() };
        if (j.status === "done" && was && was !== "done") { fresh.push(j); rememberRender(j); }
        if (j.status === "error" && was && was !== "error") { toast(`${t("failed")}: ${j.error || ""}`, true); }
        if (!isActive(j)) delete S.progress[j.prompt_id];
      }
      renderQueue();
      if (fresh.length) {
        toast(t("saved"));
        if (document.hidden && !S.jobs.some(isActive)) { doneTitle = `✓ ${t("st_done")} — RMB`; chime(); }
        await loadLibrary();
        const first = fresh[fresh.length - 1];   // jobs are newest-first; v1 is the oldest of the batch
        if (audio.paused && first.tracks && first.tracks[0]) { const tr = S.library.find((x) => x.name === first.tracks[0]); if (tr) playTrack(tr); }
      }
      renderStatus();
      schedulePoll(S.jobs.some(isActive) ? 2000 : 15000);
    } catch { schedulePoll(8000); }
  }

  // ================================================================== websocket (live progress)
  let ws = null, wsRetry = 1000, wsFails = 0, wsUpDown = false, wsDownTold = false, wsLive = false;
  const d0 = (m) => m.data || {};
  function connectWs() {
    try {
      // wss:// on https pages (trycloudflare, Colab proxy), relative to the page so sub-path proxies work too
      const u = absUrl(`ws?clientId=${encodeURIComponent(clientId)}`);
      u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(u.href);
      // The backoff resets only once ComfyUI's own messages flow: when ComfyUI is down the relay accepts
      // and closes at once, and resetting on open made the page reconnect (and log) every second.
      ws.onopen = () => { S.wsOk = true; S.wsErr = ""; renderStatus(); pollJobs(); };  // resync after a tunnel blip
      ws.onclose = (ev) => {
        const was = wsLive; S.wsOk = false; wsUpDown = false; wsLive = false;
        if (was || ++wsFails === 3) {
          // progress still arrives: the job list is polled over plain HTTP while the socket is down
          S.wsErr = `${t("wsDown")} (code ${ev && ev.code != null ? ev.code : "?"})`;
          localLog("ws", "warning", `${S.wsErr} · ${t("wsFallback")}`);
        }
        renderStatus(); schedulePoll(1500); setTimeout(connectWs, wsRetry); wsRetry = Math.min(wsRetry * 2, 15000);
      };
      ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
      ws.onmessage = (ev) => {
        if (typeof ev.data !== "string") return;
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.type === "rmb_error") {           // ComfyUI unreachable behind the relay: say it once, back off
          wsUpDown = true; S.wsOk = false; S.wsErr = d0(m).message || "ComfyUI websocket unavailable";
          if (wsDownTold) { renderStatus(); return; }
          wsDownTold = true;
        } else { wsRetry = 1000; wsFails = 0; wsDownTold = false; wsLive = true; }
        onWs(m.type, m.data || {});
      };
    } catch { S.wsOk = false; setTimeout(connectWs, wsRetry); wsRetry = Math.min(wsRetry * 2, 15000); }
  }
  function markJob(pid, status, error) {
    const j = S.jobs.find((x) => x.prompt_id === pid);
    if (!j || j.status === "done") return;
    j.status = status; if (error) j.error = error;
  }
  function onWs(type, d) {
    const pid = d.prompt_id;
    wsToLog(type, d);
    const prog = (node, extra) => {
      const prev = S.progress[pid] || {};
      const idx = NODE_STAGE_IDX[String(node)] ?? prev.idx ?? 0;
      S.progress[pid] = { ...prev, idx, node: String(node), value: 0, max: 0, ...extra };
    };
    switch (type) {
      case "execution_start": S.progress[pid] = { idx: 0, t0: performance.now() }; markJob(pid, "running"); break;
      case "executing":
        if (d.node == null) { schedulePoll(300); break; }
        if (pid) { prog(d.node, {}); markJob(pid, "running"); }
        break;
      case "progress":
        if (pid) { prog(d.node, { value: d.value, max: d.max }); markJob(pid, "running"); }
        document.dispatchEvent(new CustomEvent("rmb:progress", { detail: { node: String(d.node), value: d.value, max: d.max } }));
        break;
      case "execution_success": markJob(pid, "saving"); schedulePoll(300); break;
      case "execution_error": markJob(pid, "error", d.exception_message || "ComfyUI error"); schedulePoll(300); break;
      case "execution_interrupted": markJob(pid, "cancelled"); schedulePoll(300); break;
      case "rmb_error": S.wsOk = false; break;
      default: return;
    }
    scheduleUi();
  }

  // ================================================================== status pill + telemetry
  function gpuShort() {
    const dev = S.stats && S.stats.devices && S.stats.devices[0];
    if (!dev || !dev.vram_total) return "";
    const name = (dev.name || "GPU").replace(/^cuda:\d+\s*/, "").replace(/\s*:\s*\w+$/, "").replace(/^NVIDIA\s+/i, "").replace(/-\w*GB.*$/i, "");
    return `${name} · ${gb(dev.vram_total - (dev.vram_free || 0))}/${gb(dev.vram_total)} GB`;
  }
  const BASE_TITLE = document.title;
  let doneTitle = "";
  function renderStatus() {
    const h = S.health;
    const online = !!(h && h.comfy) && !(S.stats && S.stats.comfy === false);
    const running = S.jobs.find((j) => j.status === "running" || j.status === "saving");
    const queued = S.jobs.filter((j) => j.status === "queued").length;
    let led = "ok", text = t("ready");
    if (conn.error) { led = "down"; text = t("noServer"); }
    else if (!h) { led = ""; text = t("connecting"); }
    else if (!online) { led = "down"; text = t("offline"); }
    else if (h.checkpoint_found === false) { led = "down"; text = t("noModel"); }
    if (online && running) { const info = jobInfo(running); led = "busy"; text = `${t("rendering")} ${Math.max(1, info.idx + 1)}/6 · ${info.pct}%`; }
    else if (online && queued) { led = "busy"; text = `${t("queued")} ${queued}`; }
    $("#status-led").className = "led " + led;
    $("#status-text").textContent = text;
    $("#status-gpu").textContent = gpuShort();
    $("#monitor-led").className = "led led-mini " + (S.wsOk && online ? "ok" : online ? "busy" : h ? "down" : "");
    $("#status-pill").title = `${t("statusTip")}${conn.error ? ` · ${conn.error}` : h && h.error ? ` · ${h.error}` : ""}${S.wsErr && !S.wsOk ? ` · ${S.wsErr}` : ""}`;
    renderConnBanner();
    // background tabs: progress in the tab title
    document.title = running ? `${jobInfo(running).pct}% · ${t("rendering")} — RMB` : queued ? `${t("queued")} — RMB` : doneTitle || BASE_TITLE;
  }
  /** One clear line in the Monitor drawer instead of a wall of "—" when the studio cannot be reached. */
  function renderConnBanner() {
    const el = $("#m-conn"); if (!el) return;
    const h = S.health;
    let msg = "";
    if (conn.error) msg = `${t("noServer")}: ${conn.error}. ${t("connHelp")}`;
    else if (h && !h.comfy) msg = `${t("comfyDown")}${h.error ? `: ${h.error}` : ""}`;
    else if (S.logMode === "poll") msg = t("logPolling");
    el.textContent = msg; el.hidden = !msg;
  }
  async function checkHealth() {
    try { S.health = await api("/api/health"); } catch (ex) { S.health = { comfy: false, error: ex.message }; }
    if (S.health && S.health.notebook_ok === false && !S.nbWarned) {
      S.nbWarned = true;
      const m = `${t("nbOld")} (${S.health.notebook_rev || "—"} < ${S.health.notebook_rev_min})`;
      localLog("studio", "error", m); toast(m, true);
    }
    if (S.health) {
      $("#ckpt-name").textContent = S.health.checkpoint ? `#1 ${S.health.checkpoint}` : "";
      if (S.health.output_dir) $("#lib-path").textContent = S.health.output_dir;
    }
    renderStatus();
    setTimeout(checkHealth, S.health && S.health.comfy ? 30000 : 5000);
  }
  function setBar(sel, frac) {
    const el = $(sel); if (!el) return;
    const f = Math.max(0, Math.min(1, Number(frac) || 0));
    el.style.width = `${(f * 100).toFixed(1)}%`;
    el.parentElement.classList.toggle("warn", f >= 0.75 && f < 0.9);
    el.parentElement.classList.toggle("crit", f >= 0.9);
  }
  function renderMonitor() {
    renderConnBanner();
    const st = S.stats; if (!st) return;
    if (st.unreachable) {
      ["#m-gpu", "#m-ram", "#m-drive", "#m-engine"].forEach((s) => { $(s).textContent = t("offline"); });
      ["#m-vram", "#m-load", "#m-disk", "#m-queue", "#m-torch"].forEach((s) => { $(s).textContent = "—"; });
      return;
    }
    const dev = st.devices && st.devices[0];
    if (dev && dev.vram_total) {
      const used = dev.vram_total - (dev.vram_free || 0);
      $("#m-gpu").textContent = (dev.name || "GPU").replace(/^cuda:\d+\s*/, "").replace(/\s*:\s*\w+$/, "");
      $("#m-vram").textContent = `VRAM ${gb(used)} / ${gb(dev.vram_total)} GB`;
      setBar("#m-vram-bar", used / dev.vram_total);
    } else {
      const g = st.gpu || {};  // ComfyUI down: nvidia-smi still tells the GPU
      $("#m-gpu").textContent = g.name ? String(g.name).replace(/^NVIDIA\s+/i, "") : st.comfy ? "CPU" : t("offline");
      $("#m-vram").textContent = g.mem_total ? `VRAM ${gb(g.mem_used)} / ${gb(g.mem_total)} GB` : "VRAM —";
      setBar("#m-vram-bar", g.mem_total ? g.mem_used / g.mem_total : 0);
    }
    if (st.ram && st.ram.total) {
      const used = st.ram.total - st.ram.free;
      $("#m-ram").textContent = `${gb(used)} / ${gb(st.ram.total)} GB`;
      setBar("#m-ram-bar", used / st.ram.total);
    }
    $("#m-load").textContent = st.load ? `${t("load")} ${st.load.map((x) => Number(x).toFixed(2)).join(" ")}` : "—";
    if (st.drive && st.drive.total) {
      $("#m-drive").textContent = `${gb(st.drive.free)} GB ${t("free")}`;
      $("#m-drive").title = st.drive.path || "";
      setBar("#m-drive-bar", st.drive.used / st.drive.total);
    } else { $("#m-drive").textContent = "—"; setBar("#m-drive-bar", 0); }
    $("#m-disk").textContent = st.disk ? `Colab disk ${gb(st.disk.free)} GB ${t("free")}` : "—";
    const sys = st.system || {};
    $("#m-engine").textContent = st.comfy ? `ComfyUI ${sys.comfyui_version || ""}`.trim() : `ComfyUI ${t("offline")}`;
    $("#m-engine").title = st.comfy ? "" : st.error || "";
    $("#m-torch").textContent = sys.pytorch_version ? `torch ${sys.pytorch_version}` : "—";
    const q = st.queue || {};
    $("#m-queue").textContent = `${q.running || 0} ${t("running")} · ${q.pending || 0} ${t("pending")}`;
  }
  async function pollStats() {
    try { S.stats = await api("/api/stats"); } catch (ex) { S.stats = { comfy: false, unreachable: true, error: ex.message }; }
    if ($("#monitor").classList.contains("open")) renderMonitor();
    renderStatus(); if (S.jobs.some(isActive)) renderRender();
    setTimeout(pollStats, S.jobs.some(isActive) || $("#monitor").classList.contains("open") ? 2500 : 8000);
  }
  async function loadOptions() {
    try {
      const o = await api("/api/options");
      const saved = JSON.parse(store.get("rmb.patch", "{}") || "{}");
      const fill = (sel, list, keep) => { sel.innerHTML = list.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join(""); ensureOption(sel, keep); };
      fill($("#sampler"), (o && o.samplers) || ["ab3"], saved.sampler || "ab3");
      fill($("#scheduler"), (o && o.schedulers) || ["simple"], saved.scheduler || "simple");
    } catch { /* keep defaults */ }
  }

  // ================================================================== monitor drawer
  function openMonitor(open) {
    const d = $("#monitor");
    d.classList.toggle("open", open); d.setAttribute("aria-hidden", String(!open));
    $("#scrim").hidden = !open;
    $("#monitor-btn").setAttribute("aria-expanded", String(open));
    if (open) { renderMonitor(); scrollLog(true); }
  }
  $("#monitor-btn").addEventListener("click", () => openMonitor(!$("#monitor").classList.contains("open")));
  $("#status-pill").addEventListener("click", () => openMonitor(true));
  $("#monitor-close").addEventListener("click", () => openMonitor(false));
  $("#scrim").addEventListener("click", () => openMonitor(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("#monitor").classList.contains("open")) openMonitor(false);
    const tag = (e.target && e.target.tagName) || "";
    if (e.code === "Space" && !/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(tag) && !e.target.isContentEditable) { e.preventDefault(); togglePlay(); }
  });

  $("#free-mem").addEventListener("click", async () => {
    try { await api("/api/free", { method: "POST", body: JSON.stringify({ unload: true }) }); toast(t("freed")); setTimeout(pollStats, 3000); }
    catch (ex) { toast(ex.message, true); }
  });

  // ================================================================== live log (SSE + websocket events)
  // Bounded log: 1000 lines in memory (Copy), 200 in the DOM. New lines are appended in one batch
  // at most every 250 ms; the screen is only rebuilt when the filter changes.
  const LOG_KEEP = 1000, LOG_DOM = 200;
  const logLines = [];
  let logFilter = "all", logES = null, pending = [], flushTimer = null;
  const screen = $("#log-screen");
  const hhmmss = (ts) => { const d = new Date(ts * 1000); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
  const lineVisible = (l) => logFilter === "all" || (logFilter === "error" ? l.level === "error" : l.src === logFilter);
  const lineHtml = (l) => `<span class="ln l-${esc(l.level)}"><span class="ts">${hhmmss(l.t)}</span> <span class="s-${esc(l.src)}">[${esc(String(l.src).toUpperCase())}]</span> ${esc(l.msg)}</span>`;
  function scrollLog(force) { if (force || $("#log-auto").checked) screen.scrollTop = screen.scrollHeight; }
  const raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : (f) => setTimeout(f, 16);
  function flushLog() {
    flushTimer = null;
    const vis = pending.filter(lineVisible).slice(-LOG_DOM); pending = [];
    if (!vis.length) return;
    screen.insertAdjacentHTML("beforeend", vis.map(lineHtml).join(""));
    let extra = screen.childElementCount - LOG_DOM;
    while (extra-- > 0) screen.firstElementChild.remove();
    if ($("#monitor").classList.contains("open")) scrollLog();
  }
  function addLog(l) {
    if (!l || l.msg === undefined) return;
    let msg = String(l.msg);
    if (msg.includes("\r")) msg = msg.split("\r").filter((x) => x.trim()).pop() || "";
    if (msg.length > 1200) msg = msg.slice(0, 1200) + " …";
    const line = { t: l.t || Date.now() / 1000, src: l.src || "studio", level: l.level || "info", msg };
    logLines.push(line);
    if (logLines.length > LOG_KEEP + 200) logLines.splice(0, logLines.length - LOG_KEEP);
    pending.push(line);
    if (pending.length > LOG_DOM * 2) pending = pending.slice(-LOG_DOM);
    if (!flushTimer) flushTimer = setTimeout(flushLog, 250);
  }
  function renderLog() { pending = []; screen.innerHTML = logLines.filter(lineVisible).slice(-LOG_DOM).map(lineHtml).join(""); scrollLog(true); }
  const localLog = (src, level, msg) => addLog({ t: Date.now() / 1000, src, level, msg });
  $("#log-filter").addEventListener("click", (e) => {
    const b = e.target.closest("[data-f]"); if (!b) return;
    logFilter = b.dataset.f; seg("#log-filter", "f", logFilter); renderLog();
  });
  $("#log-clear").addEventListener("click", () => { logLines.length = 0; pending = []; screen.innerHTML = ""; });
  $("#log-auto").addEventListener("change", () => scrollLog());
  $("#log-copy").addEventListener("click", async () => {
    const text = logLines.filter(lineVisible).map((l) => `${hhmmss(l.t)} [${String(l.src).toUpperCase()}] ${l.msg}`).join("\n");
    try { await navigator.clipboard.writeText(text); toast(t("copied")); }
    catch {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast(t("copied")); } catch { toast("Copy failed", true); }
      ta.remove();
    }
  });
  // Live log: Server-Sent Events first. Some proxies buffer or drop event streams, so when the
  // stream errors out (or stays silent) the log switches to polling /api/logs every 3 s instead.
  let logLastT = 0, logPollTimer = null, logSseErrors = 0, logGotData = false;
  const noteLogT = (item) => { if (item && item.t > logLastT) logLastT = item.t; };
  function startLogPolling(reason) {
    if (S.logMode === "poll") return;
    S.logMode = "poll";
    try { if (logES) logES.close(); } catch { /* ignore */ }
    logES = null;
    localLog("studio", "warning", `${t("logPolling")}${reason ? ` (${reason})` : ""}`);
    renderConnBanner();
    pollLog();
  }
  async function pollLog() {
    clearTimeout(logPollTimer);
    try {
      const items = await api(`/api/logs?limit=${logLastT ? 300 : 200}`, { timeout: 10000 });
      (items || []).filter((i) => i && i.t > logLastT).forEach((i) => { addLog(i); noteLogT(i); });
    } catch { /* connFail() already reported it */ }
    logPollTimer = setTimeout(pollLog, document.hidden ? 10000 : 3000);
  }
  function connectLog() {
    if (!window.EventSource) { startLogPolling("EventSource unsupported"); return; }
    try { if (logES) logES.close(); } catch { /* ignore */ }
    let first = true;
    S.logMode = "sse";
    logES = new EventSource(rel("/api/logs/stream?backlog=200"), { withCredentials: true });
    logES.onopen = () => { if (first) { localLog("studio", "info", t("logConnected")); first = false; } };
    logES.onmessage = (ev) => { try { const item = JSON.parse(ev.data); logGotData = true; logSseErrors = 0; addLog(item); noteLogT(item); } catch { /* ignore */ } };
    logES.onerror = () => {
      if (S.logMode !== "sse") return;
      logSseErrors++;
      if (logSseErrors === 1) localLog("studio", "warning", t("logSseErr"));
      // EventSource retries by itself; after 3 failures in a row stop retrying and poll instead
      if (logSseErrors >= 3) startLogPolling("SSE");
    };
    // The server sends a backlog straight away; nothing within 8 s means the stream is being buffered.
    setTimeout(() => { if (S.logMode === "sse" && !logGotData) startLogPolling(t("logBuffered")); }, 8000);
  }
  const lastPct = {};
  function wsToLog(type, d) {
    const id = d.prompt_id ? String(d.prompt_id).slice(0, 8) : "";
    const nn = (n) => `#${n} ${NODE_NAMES[String(n)] || ""}`.trim();
    switch (type) {
      case "execution_start": localLog("ws", "info", `▶ ${id} execution_start`); break;
      case "execution_cached": if (d.nodes && d.nodes.length) localLog("ws", "info", `${id} cached nodes: ${d.nodes.join(", ")}`); break;
      case "executing": if (d.node != null) localLog("ws", "info", `${id} executing ${nn(d.node)}`); break;
      case "progress": {
        if (!d.max) break;
        const key = `${d.prompt_id}:${d.node}`, pct = Math.floor((d.value / d.max) * 10);
        if (d.value === d.max || lastPct[key] === undefined || pct > lastPct[key] || d.max <= 50) {
          lastPct[key] = pct; localLog("ws", "info", `${id} ${nn(d.node)} step ${d.value}/${d.max}`);
        }
        break;
      }
      case "executed": if (d.node) localLog("ws", "info", `${id} executed ${nn(d.node)}`); break;
      case "execution_success": localLog("ws", "info", `✔ ${id} execution_success`); break;
      case "execution_interrupted": localLog("ws", "warning", `■ ${id} interrupted at node #${d.node_id ?? "?"}`); break;
      case "execution_error":
        localLog("ws", "error", `✖ ${id} ${d.node_type || ""} #${d.node_id ?? "?"}: ${d.exception_type || ""} ${d.exception_message || ""}`);
        if (Array.isArray(d.traceback)) d.traceback.join("").split("\n").filter(Boolean).forEach((ln) => localLog("ws", "error", ln));
        break;
      case "rmb_error": localLog("ws", "error", `websocket relay: ${d.message || "ComfyUI websocket unreachable"}`); break;
      default: break;
    }
  }

  // ================================================================== library (Generated Tracks)
  async function loadLibrary() {
    try { S.library = await api("/api/library") || []; } catch (ex) { toast(ex.message, true); }
    if (S.current) { const cur = S.library.find((x) => x.name === S.current.name); if (cur) S.current = cur; }
    renderTracks(); renderVariants();
  }
  function trackBadges(tr, compact) {
    const s = tr.settings || {}, u = s.ui || {};
    const b = [];
    if (u.bpm) b.push(`<span class="badge">${esc(u.bpm)} BPM</span>`);
    if (u.key) b.push(`<span class="badge">${esc(u.key)}</span>`);
    const len = tr.duration_sec ? mmss(tr.duration_sec) : s.duration ? `≤${mmss(s.duration)}` : "";
    if (len) b.push(`<span class="badge">${esc(len)}</span>`);
    b.push(`<span class="badge m">${esc(s.instrumental ? t("inst") : (u.lang ? `${u.lang.toUpperCase()} ${t("vocal")}` : t("vocal")))}</span>`);
    if (!compact) b.push(`<span class="badge a">seed ${esc(s.seed ?? "?")}</span>`);
    if (s.variation && s.batch) b.push(`<span class="badge a">v${esc(s.variation)}</span>`);
    return b.join("");
  }
  // Deterministic colorful gradient + emblem for tracks without a saved .cover.png yet
  const COVER_GRADS = [
    ["#ff2a85", "#4c1d95", "#0ea5e9", "♪"],
    ["#f97316", "#ec4899", "#312e81", "♫"],
    ["#06b6d4", "#3b82f6", "#6d28d9", "✦"],
    ["#10b981", "#0f766e", "#1e1b4b", "◈"],
    ["#f59e0b", "#db2777", "#1e293b", "◉"],
    ["#8b5cf6", "#ec4899", "#0f172a", "✺"],
  ];
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function trackThumbStyle(tr) {
    const g = COVER_GRADS[hashStr(tr.title || tr.name || "rmb") % COVER_GRADS.length];
    return { bg: `linear-gradient(135deg, ${g[0]}, ${g[1]} 55%, ${g[2]})`, icon: g[3] };
  }

  function renderTracks() {
    const ol = $("#tracks"); if (!ol) return;
    $("#n-tracks").textContent = S.library.length;
    $("#n-fav").textContent = S.library.filter((tr) => tr.favorite).length;
    seg("#fav-filter", "fav", S.favOnly ? "fav" : "all");
    const f = S.filter.toLowerCase();
    const rows = S.library.filter((tr) => (!S.favOnly || tr.favorite) && (!f || (tr.title || "").toLowerCase().includes(f)
      || tr.name.toLowerCase().includes(f) || ((tr.settings || {}).caption || "").toLowerCase().includes(f)));
    if (!rows.length) { ol.innerHTML = `<li class="empty">${esc(t(S.favOnly && !f ? "favEmpty" : "libEmpty"))}</li>`; return; }
    const playing = S.current && !audio.paused;
    ol.innerHTML = rows.map((tr) => {
      const cur = S.current && S.current.name === tr.name;
      const th = trackThumbStyle(tr);
      const artHtml = tr.cover_url
        ? `<img src="${esc(rel(tr.cover_url))}" alt="" loading="lazy">`
        : `<span class="trk-thumb-art" style="background:${th.bg}">${th.icon}</span>`;
      return `<li class="trk${cur ? " current" : ""}${tr.favorite ? " fav" : ""}" data-name="${esc(tr.name)}">
        <div class="trk-top">
          <button type="button" class="trk-thumb trk-play" data-act="play" title="${esc(t("play"))}" aria-label="${esc(t("play"))}">
            ${artHtml}
            <span class="trk-play-ov">${cur && playing ? "❚❚" : "▶"}</span>
          </button>
          <div class="trk-info">
            <div class="trk-title" title="${esc(tr.title || tr.name)}">${esc(tr.title || tr.name)}</div>
            <div class="trk-meta">${trackBadges(tr, true)}</div>
          </div>
        </div>
        <div class="trk-acts">
          <button type="button" class="ibtn star${tr.favorite ? " on" : ""}" data-act="star" title="${esc(t("star"))}" aria-label="${esc(t("star"))}" aria-pressed="${tr.favorite ? "true" : "false"}">${tr.favorite ? "★" : "☆"}</button>
          <a class="ibtn" href="${esc(rel(tr.url))}?download=true" download="${esc(tr.name)}" title="${esc(t("download"))}" aria-label="${esc(t("download"))}">⤓</a>
          <button type="button" class="ibtn cover-btn" data-act="cover" title="${esc(t("coverBtn"))}">🎨 <span>${esc(t("coverShort"))}</span></button>
          <button type="button" class="ibtn reuse" data-act="reuse" title="${esc(t("reuse"))}">↺ <span>${esc(t("reuseShort"))}</span></button>
          <button type="button" class="ibtn video${S.sentVideo.has(tr.name) ? " sent" : ""}" data-act="video" title="${esc(t("sendVideo"))}">🎬 <span>${esc(S.sentVideo.has(tr.name) ? "✓" : "Video")}</span></button>
          <button type="button" class="ibtn autoflow${tr.autoflow ? " sent" : ""}" data-act="autoflow" title="${esc(t("sendAf"))}">🎬 <span>${esc(tr.autoflow ? "✓ AutoFlow" : "AutoFlow")}</span></button>
          <button type="button" class="ibtn del" data-act="del" title="${esc(t("del"))}" aria-label="${esc(t("del"))}">✕</button>
        </div></li>`;
    }).join("");
  }
  const delArm = new Map();
  $("#tracks").addEventListener("click", async (e) => {
    const row = e.target.closest(".trk"); if (!row) return;
    const tr = S.library.find((x) => x.name === row.dataset.name); if (!tr) return;
    if (e.target.closest("a")) return;
    const btn = e.target.closest("[data-act]");
    const act = btn ? btn.dataset.act : (e.target.closest(".trk-info") ? "play" : "");
    if (act === "play") {
      if (S.current && S.current.name === tr.name) togglePlay(); else playTrack(tr);
    } else if (act === "cover") {
      openCoverStudio(tr);
    } else if (act === "reuse") {
      reuse(tr);
    } else if (act === "star") {
      const want = !tr.favorite;
      tr.favorite = want; renderTracks();                         // optimistic, rolled back on error
      try {
        await api("/api/tracks/favorite", { method: "POST", body: JSON.stringify({ filename: tr.name, favorite: want }) });
        toast(t(want ? "starred" : "unstarred"));
      } catch (ex) { tr.favorite = !want; renderTracks(); toast(ex.message, true); }
    } else if (act === "video") {
      btn.disabled = true;
      try {
        const r = await api(`/api/library/${encodeURIComponent(tr.name)}/send-to-video`, { method: "POST" });
        S.sentVideo.add(tr.name);
        toast(r.already_sent ? `${r.name || tr.name} · ${t("alreadySent")}`
          : `${t("sentVideo")} · ${r.name || tr.name}${r.bpm ? ` · ${r.bpm} BPM` : ""}${r.converted ? ` (${t("converted")})` : ""}`);
        localLog("studio", "info", `sent to video studio: ${r.path || r.name || tr.name}`);
        renderTracks(); if (S.mediaLoaded) loadMedia();
      } catch (ex) { toast(ex.message, true); btn.disabled = false; }
    } else if (act === "autoflow") {
      openAutoflow(tr);
    } else if (act === "del") {
      // two-tap delete (no blocking browser dialog): first tap arms, second tap within 3 s deletes
      if (!delArm.has(tr.name)) {
        btn.textContent = t("sureDel"); btn.classList.add("armed");
        delArm.set(tr.name, setTimeout(() => { delArm.delete(tr.name); renderTracks(); }, 3000));
        return;
      }
      clearTimeout(delArm.get(tr.name)); delArm.delete(tr.name);
      try {
        await api(`/api/library/${encodeURIComponent(tr.name)}`, { method: "DELETE" });
        if (S.current && S.current.name === tr.name) unload();
        S.peaks.delete(tr.name); toast(t("deleted")); await loadLibrary();
      } catch (ex) { toast(ex.message, true); }
    }
  });
  $("#refresh").addEventListener("click", loadLibrary);
  $("#fav-filter").addEventListener("click", (e) => {
    const b = e.target.closest("[data-fav]"); if (!b) return;
    S.favOnly = b.dataset.fav === "fav"; store.set("rmb.favOnly", S.favOnly ? "1" : "0"); renderTracks();
  });
  $("#search").addEventListener("input", (e) => { S.filter = e.target.value; renderTracks(); });

  // ================================================================== Album Cover Art Studio (1024x1024)
  let covTrack = null, covMode = "song", covTheme = "auto", covSeed = 1, covAiImg = null;
  function covPrng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let z = Math.imul(a ^ (a >>> 15), 1 | a); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
  }
  function inferCoverTheme(tr) {
    const cap = `${tr.title || ""} ${(tr.settings || {}).caption || ""}`.toLowerCase();
    if (/synth|city pop|80s|retro|vapor|sunset|drive/.test(cap)) return "sunset";
    if (/lofi|lo-fi|chill|rain|jazz|study|ambient|ballad|piano/.test(cap)) return "lofi";
    if (/rock|metal|punk|edm|cyber|pop-rock|anthem|anime|energetic/.test(cap)) return "neon";
    if (/folk|acoustic|vintage|classic|soul|luk thung/.test(cap)) return "vinyl";
    if (/dream|ethereal|orchestra|cinematic|star|sky/.test(cap)) return "aurora";
    return ["neon", "sunset", "aurora", "vinyl", "lofi", "prism"][hashStr(tr.name || "rmb") % 6];
  }
  const COVER_PALETTES = {
    neon:   [["#090914", "#3b0764", "#ff2a85", "#00f0ff"], ["#0a0618", "#1e1b4b", "#f43f5e", "#38bdf8"]],
    sunset: [["#1b0b2e", "#9d174d", "#f97316", "#fde047"], ["#130a2a", "#7c2d12", "#ec4899", "#fbbf24"]],
    aurora: [["#061420", "#0f766e", "#38bdf8", "#c084fc"], ["#0b1026", "#1d4ed8", "#2dd4bf", "#f472b6"]],
    vinyl:  [["#18110c", "#78350f", "#d97706", "#fef3c7"], ["#14141c", "#3f3f46", "#e11d48", "#fde68a"]],
    lofi:   [["#0f172a", "#312e81", "#818cf8", "#fb923c"], ["#141824", "#1e3a5f", "#38bdf8", "#fca5a5"]],
    prism:  [["#0c0a1d", "#4f46e5", "#ec4899", "#22d3ee"], ["#111827", "#7c3aed", "#10b981", "#f59e0b"]],
  };
  function drawCoverCanvas() {
    const cv = $("#cover-canvas"); if (!cv || !covTrack) return;
    const g = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    const showText = $("#cover-text").checked;
    const cleanTitle = (covTrack.title || covTrack.name || "RMB Track").replace(/\s*\(v\d\)$/, "");
    const u = ((covTrack.settings || {}).ui) || {};
    const subLine = [u.bpm ? `${u.bpm} BPM` : "", u.key || "", covTrack.duration_sec ? mmss(covTrack.duration_sec) : ""].filter(Boolean).join("  ·  ");

    if (covAiImg) {
      g.clearRect(0, 0, W, H);
      const ir = covAiImg.width / Math.max(1, covAiImg.height);
      const sx = ir > 1 ? (covAiImg.width - covAiImg.height) / 2 : 0;
      const sy = ir < 1 ? (covAiImg.height - covAiImg.width) / 2 : 0;
      const side = Math.min(covAiImg.width, covAiImg.height);
      g.drawImage(covAiImg, sx, sy, side, side, 0, 0, W, H);
    } else {
      const activeTheme = covTheme === "auto"
        ? (covMode === "song" ? inferCoverTheme(covTrack) : ["neon", "sunset", "aurora", "vinyl", "lofi", "prism"][covSeed % 6])
        : covTheme;
      const rand = covPrng(covSeed ^ hashStr(covTrack.name || ""));
      const palList = COVER_PALETTES[activeTheme] || COVER_PALETTES.neon;
      const pal = palList[Math.floor(rand() * palList.length)];

      // Base gradient
      const bg = g.createLinearGradient(0, 0, W * (0.4 + rand() * 0.6), H);
      bg.addColorStop(0, pal[0]); bg.addColorStop(0.55, pal[1]); bg.addColorStop(1, pal[0]);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);

      // Ambient glowing orbs
      for (let i = 0; i < 4; i++) {
        const cx = W * (0.15 + rand() * 0.7), cy = H * (0.15 + rand() * 0.65), r = W * (0.25 + rand() * 0.35);
        const og = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        og.addColorStop(0, (i % 2 === 0 ? pal[2] : pal[3]) + "99");
        og.addColorStop(1, "transparent");
        g.fillStyle = og; g.fillRect(0, 0, W, H);
      }

      // Theme-specific artwork motif
      g.save();
      if (activeTheme === "sunset") {
        // Retro sun + horizon grid
        const sunY = H * 0.42, sunR = W * 0.24;
        const sg = g.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
        sg.addColorStop(0, pal[3]); sg.addColorStop(1, pal[2]);
        g.fillStyle = sg; g.beginPath(); g.arc(W / 2, sunY, sunR, 0, Math.PI * 2); g.fill();
        g.fillStyle = pal[0];
        for (let k = 0; k < 6; k++) g.fillRect(W / 2 - sunR - 10, sunY + k * 24 + 14, sunR * 2 + 20, 4 + k * 2.4);
        g.strokeStyle = pal[3] + "55"; g.lineWidth = 2;
        for (let y = H * 0.58; y < H; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        for (let x = -W; x <= W * 2; x += 110) { g.beginPath(); g.moveTo(W / 2, H * 0.56); g.lineTo(x, H); g.stroke(); }
      } else if (activeTheme === "vinyl") {
        // Warm studio vinyl silhouette + concentric grooves
        const cy = H * 0.44;
        g.fillStyle = "#0b0b10"; g.beginPath(); g.arc(W / 2, cy, 310, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "rgba(255,255,255,0.09)"; g.lineWidth = 2;
        for (let r = 135; r <= 295; r += 12) { g.beginPath(); g.arc(W / 2, cy, r, 0, Math.PI * 2); g.stroke(); }
        const lg = g.createLinearGradient(W / 2 - 110, cy - 110, W / 2 + 110, cy + 110);
        lg.addColorStop(0, pal[2]); lg.addColorStop(1, pal[3]);
        g.fillStyle = lg; g.beginPath(); g.arc(W / 2, cy, 112, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#0b0b10"; g.beginPath(); g.arc(W / 2, cy, 22, 0, Math.PI * 2); g.fill();
      } else if (activeTheme === "prism") {
        // Geometric glowing prism & rings
        g.strokeStyle = pal[3] + "cc"; g.lineWidth = 5;
        for (let k = 0; k < 5; k++) {
          const sz = 140 + k * 62;
          g.save(); g.translate(W / 2, H * 0.44); g.rotate((rand() - 0.5) * 0.9 + k * 0.22);
          g.strokeStyle = (k % 2 ? pal[2] : pal[3]) + "aa";
          g.strokeRect(-sz / 2, -sz / 2, sz, sz);
          g.restore();
        }
      } else {
        // Neon / Aurora / Lo-Fi: layered fluid soundwaves + starlight particles
        for (let wv = 0; wv < 5; wv++) {
          g.beginPath();
          const baseY = H * (0.34 + wv * 0.08), amp = 34 + rand() * 55, freq = 0.004 + rand() * 0.007, ph = rand() * Math.PI * 2;
          g.moveTo(0, baseY);
          for (let x = 0; x <= W; x += 12) g.lineTo(x, baseY + Math.sin(x * freq + ph) * amp * Math.sin((x / W) * Math.PI));
          g.strokeStyle = (wv % 2 === 0 ? pal[2] : pal[3]) + (wv === 2 ? "ee" : "77");
          g.lineWidth = wv === 2 ? 7 : 3;
          g.stroke();
        }
        // Starlight / bokeh dots
        for (let s = 0; s < 55; s++) {
          g.fillStyle = (s % 3 === 0 ? pal[3] : "#ffffff") + (s % 2 ? "aa" : "55");
          g.beginPath(); g.arc(rand() * W, rand() * H * 0.85, 1.5 + rand() * 5.5, 0, Math.PI * 2); g.fill();
        }
      }
      g.restore();

      // Subtle music equalizer bars in song-themed mode
      if (covMode === "song") {
        const bars = 36, bw = (W - 180) / bars;
        for (let i = 0; i < bars; i++) {
          const bh = 22 + Math.pow(rand(), 1.3) * 115;
          g.fillStyle = i % 2 === 0 ? pal[2] + "99" : pal[3] + "99";
          g.fillRect(90 + i * bw, H * 0.67 - bh / 2, bw * 0.56, bh);
        }
      }
    }

    // Bottom readability scrim + clean typography if enabled
    if (showText) {
      const sc = g.createLinearGradient(0, H * 0.58, 0, H);
      sc.addColorStop(0, "rgba(6,8,16,0)");
      sc.addColorStop(1, "rgba(6,8,16,0.88)");
      g.fillStyle = sc; g.fillRect(0, H * 0.58, W, H * 0.42);

      // Corner brand tag
      g.fillStyle = "rgba(255,255,255,0.72)";
      g.font = '700 26px "JetBrains Mono", monospace';
      g.fillText("RMB // ACE MUSIC", 64, 86);

      // Track title (auto-wrap up to 2 lines)
      g.fillStyle = "#ffffff";
      g.font = '700 66px "IBM Plex Sans Thai", "Space Grotesk", sans-serif';
      const maxW = W - 128;
      let line1 = cleanTitle, line2 = "";
      if (g.measureText(cleanTitle).width > maxW) {
        const words = cleanTitle.split(/(\s+|-)/);
        line1 = "";
        for (const w of words) {
          if (g.measureText(line1 + w).width <= maxW) line1 += w;
          else line2 += w;
        }
        line1 = line1.trim(); line2 = line2.trim();
        while (line2 && g.measureText(line2 + "…").width > maxW) line2 = line2.slice(0, -1);
        if (line2 && line2.length < cleanTitle.length) line2 = line2.trim();
      }
      if (line2) {
        g.fillText(line1, 64, H - 178, maxW);
        g.fillText(line2, 64, H - 104, maxW);
      } else {
        g.fillText(line1, 64, H - 118, maxW);
      }
      if (subLine && covMode === "song") {
        g.fillStyle = "rgba(226,232,240,0.82)";
        g.font = '600 30px "JetBrains Mono", monospace';
        g.fillText(subLine, 64, H - 56, maxW);
      }
    }
  }
  function setCoverStatus(msg, cls = "") {
    const el = $("#cover-status"); if (!el) return;
    el.textContent = msg || "";
    el.className = "cover-status" + (cls ? " " + cls : "");
  }
  function openCoverStudio(tr) {
    covTrack = tr;
    covAiImg = null;
    covSeed = hashStr((tr.name || "") + String(Date.now() & 0xff));
    covMode = "song";
    covTheme = "auto";
    seg("#cover-mode", "cmode", covMode);
    $$("#cover-themes button").forEach((b) => b.classList.toggle("on", b.dataset.ctheme === covTheme));
    $("#cover-text").checked = true;
    $("#cover-song").textContent = `${tr.title || tr.name}${tr.duration_sec ? " · " + mmss(tr.duration_sec) : ""}`;
    setCoverStatus("");
    if (tr.cover_url) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => { covAiImg = img; drawCoverCanvas(); };
      img.onerror = () => { covAiImg = null; drawCoverCanvas(); };
      img.src = rel(tr.cover_url);
    } else {
      drawCoverCanvas();
    }
    const d = $("#cover-dlg");
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }
  $("#cover-close").addEventListener("click", () => $("#cover-dlg").close());
  $("#cover-mode").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cmode]"); if (!b) return;
    covMode = b.dataset.cmode;
    seg("#cover-mode", "cmode", covMode);
    if (covMode === "general") $("#cover-text").checked = false;
    else $("#cover-text").checked = true;
    covAiImg = null;
    drawCoverCanvas();
  });
  $("#cover-themes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ctheme]"); if (!b) return;
    covTheme = b.dataset.ctheme;
    $$("#cover-themes button").forEach((x) => x.classList.toggle("on", x.dataset.ctheme === covTheme));
    covAiImg = null;
    drawCoverCanvas();
  });
  $("#cover-text").addEventListener("change", drawCoverCanvas);
  $("#cover-rand").addEventListener("click", () => {
    covAiImg = null;
    covSeed = (Math.random() * 0xffffffff) >>> 0;
    setCoverStatus("");
    drawCoverCanvas();
  });
  $("#cover-dl").addEventListener("click", () => {
    if (!covTrack) return;
    const a = document.createElement("a");
    a.href = $("#cover-canvas").toDataURL("image/png");
    a.download = `${(covTrack.title || covTrack.name).replace(/[^\w\u0E00-\u0E7F-]+/g, "_")}_cover.png`;
    a.click();
  });
  $("#cover-save").addEventListener("click", async () => {
    if (!covTrack) return;
    const btn = $("#cover-save"); btn.disabled = true;
    try {
      const dataUrl = $("#cover-canvas").toDataURL("image/png");
      const r = await api(`/api/library/${encodeURIComponent(covTrack.name)}/cover`, {
        method: "POST",
        body: JSON.stringify({ data_url: dataUrl }),
      });
      covTrack.cover_url = r.cover_url;
      if (S.current && S.current.name === covTrack.name) S.current.cover_url = r.cover_url;
      renderTracks(); renderNow();
      setCoverStatus(`✓ ${t("coverSaved")}`, "ok");
      toast(t("coverSaved"));
    } catch (ex) {
      setCoverStatus(ex.message, "err");
    } finally {
      btn.disabled = false;
    }
  });
  $("#cover-ai").addEventListener("click", async () => {
    if (!covTrack) return;
    const key = gmKey ? gmKey.value.trim() : "";
    if (!key) { setCoverStatus(t("noKey"), "err"); return; }
    const btn = $("#cover-ai"); btn.disabled = true;
    setCoverStatus(t("coverGenAi"));
    try {
      const s = covTrack.settings || {};
      const titleClean = (covTrack.title || covTrack.name).replace(/\s*\(v\d\)$/, "");
      const promptText = covMode === "song"
        ? `Square 1:1 album cover art inspired by the song "${titleClean}". Musical style: ${s.caption || "modern pop rock"}. High-end editorial photography / cinematic digital illustration, rich lighting, no text, no watermark.`
        : `Square 1:1 aesthetic modern music album cover artwork, ${covTheme === "auto" ? "cinematic neon aurora and dreamy atmosphere" : covTheme + " artistic aesthetic"}, clean composition, high detail, no text, no watermark.`;
      let dataUrl = "";
      // Try Gemini native image generation model first
      const r1 = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { responseModalities: ["IMAGE"] },
        }),
      });
      if (r1.ok) {
        const j = await r1.json();
        const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
        const imgPart = parts.find((p) => p.inlineData && p.inlineData.data);
        if (imgPart) dataUrl = `data:${imgPart.inlineData.mimeType || "image/png"};base64,${imgPart.inlineData.data}`;
      }
      if (!dataUrl) {
        // Fallback to Imagen 3
        const r2 = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(key)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ instances: [{ prompt: promptText }], parameters: { sampleCount: 1, aspectRatio: "1:1" } }),
        });
        if (r2.ok) {
          const j2 = await r2.json();
          const b64 = ((j2.predictions || [])[0] || {}).bytesBase64Encoded;
          if (b64) dataUrl = `data:image/png;base64,${b64}`;
        }
      }
      if (!dataUrl) throw new Error(t("coverAiFallback"));
      await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => { covAiImg = im; drawCoverCanvas(); resolve(); };
        im.onerror = reject;
        im.src = dataUrl;
      });
      setCoverStatus(`✓ ${t("coverAiOk")}`, "ok");
    } catch (ex) {
      covAiImg = null;
      covSeed = (Math.random() * 0xffffffff) >>> 0;
      drawCoverCanvas();
      setCoverStatus(ex.message || t("coverAiFallback"), "err");
    } finally {
      btn.disabled = false;
    }
  });
  $("#now-cover").addEventListener("click", () => { if (S.current) openCoverStudio(S.current); });

  /** [🎬 ส่งเพลงเข้า AutoFlow]: master audio + song info → /RMB_AutoFlow/00_Inbox/ and an inbox_ticket via the State Broker. */
  let afTrack = null, afForce = false;
  function openAutoflow(tr) {
    afTrack = tr; afForce = false;
    const s = tr.settings || {};
    $("#af-song").textContent = `${tr.title || tr.name}${tr.duration_sec ? " · " + mmss(tr.duration_sec) : ""}${(s.ui || {}).bpm ? " · " + s.ui.bpm + " BPM" : ""}`;
    $("#af-note").textContent = tr.autoflow ? t("afAgain").replace("{id}", tr.autoflow.ticket_id) : "";
    afForce = !!tr.autoflow;
    $("#af-go").disabled = false;
    const d = $("#af-dlg");
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }
  $("#af-cancel").addEventListener("click", () => $("#af-dlg").close());
  $("#af-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!afTrack) return;
    const go = $("#af-go"); go.disabled = true;
    try {
      const r = await api(`/api/library/${encodeURIComponent(afTrack.name)}/send-to-autoflow`, { method: "POST", body: JSON.stringify({
        aspect: $("#af-aspect").value, storyboard_by: $("#af-by").value, upscale_recipe: $("#af-up").value,
        brief: $("#af-brief").value, subtitles: $("#af-subs").checked, force: afForce }) });
      $("#af-dlg").close();
      toast(r.via === "broker" ? `${t("afSent")} · ${r.ticket_id}` : t("afQueued"));
      localLog("studio", "info", `sent to AutoFlow: ${afTrack.name} → ${r.ticket_id} (${r.via})`);
      await loadLibrary();
    } catch (ex) { $("#af-note").textContent = ex.message; go.disabled = false; }
  });
  $("#now-autoflow").addEventListener("click", () => { if (S.current) openAutoflow(S.current); });

  /** "Reuse prompt & seed": put a track's exact settings back into the Song Builder with the seed kept. */
  function reuse(track) {
    const s = track.settings || {};
    if (s.ui && Object.keys(s.ui).length) {
      loadUi({ ...s.ui, seed: s.seed, seedLock: true, variations: 1, title: (track.title || "").replace(/\s*\(v\d\)$/, "") });
    } else {
      loadUi({ style: s.caption || "", bpm: "", key: "", meter: "", voice: "", lang: "", lockPlan: false,
        vocal: s.instrumental || !s.lyrics ? "instrumental" : "vocal", lyrics: s.lyrics || "", duration: s.duration || 60,
        seed: s.seed, seedLock: true, steps: s.steps, cfg: s.cfg, scoreMode: s.score_mode, title: track.title, variations: 1, preset: -1,
        format: s.format ? `${s.format}|${s.quality && s.format !== "flac" && s.format !== "wav" ? s.quality : ""}` : undefined });
    }
    if (s.seed !== undefined) $("#advanced").open = true;
    toast(t("reused"));
    const b = $("#builder"); if (b.scrollIntoView) b.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // tabs
  function setTab(tab) {
    S.tab = tab; seg("#lib-tabs", "tab", tab);
    $("#pane-tracks").hidden = tab !== "tracks"; $("#pane-queue").hidden = tab !== "queue"; $("#pane-media").hidden = tab !== "media";
    if (tab === "media" && !S.mediaLoaded) loadMedia();
    if (tab === "queue") pollJobs();
  }
  $("#lib-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); });

  // ================================================================== Shared Drive Media
  async function loadMedia() {
    try { const r = await api("/api/media"); S.media = (r && r.items) || []; S.mediaRoots = (r && r.roots) || {}; S.mediaLoaded = true; }
    catch (ex) { toast(ex.message, true); }
    renderMedia();
  }
  const fmtSize = (b) => (b >= 2 ** 30 ? `${(b / 2 ** 30).toFixed(2)} GB` : b >= 2 ** 20 ? `${(b / 2 ** 20).toFixed(1)} MB` : `${Math.max(1, Math.round((b || 0) / 1024))} KB`);
  const KIND_ICO = { audio: "♫", video: "🎞", image: "🖼" };
  function renderMedia() {
    const ul = $("#media"); if (!ul) return;
    const items = S.media.filter((m) => S.mediaKind === "all" || m.kind === S.mediaKind);
    if (!S.mediaLoaded) { ul.innerHTML = ""; return; }
    ul.innerHTML = items.length ? items.map((m) => `<li class="media-row${S.mediaSel === m.url ? " on" : ""}" data-url="${esc(m.url)}">
        <span class="media-ico">${KIND_ICO[m.kind] || "•"}</span>
        <span class="media-name" title="${esc(m.path)}">${esc(m.name)}<small>${esc(m.root === "music" ? "RMB_Music_Output" : "RMB_Video_Source")}/${esc(m.folder || "")}</small></span>
        <span class="media-side"><span class="badge ${m.root === "music" ? "m" : ""}">${m.root === "music" ? "MUSIC" : "VIDEO"}</span><span class="mono small">${fmtSize(m.size)}</span></span></li>`).join("")
      : `<li class="empty">${esc(t("mediaEmpty"))}</li>`;
  }
  $("#media-filter").addEventListener("click", (e) => {
    const b = e.target.closest("[data-kind]"); if (!b) return;
    S.mediaKind = b.dataset.kind; seg("#media-filter", "kind", S.mediaKind); renderMedia();
  });
  $("#media-refresh").addEventListener("click", loadMedia);
  $("#media").addEventListener("click", (e) => {
    const row = e.target.closest(".media-row"); if (!row) return;
    const m = S.media.find((x) => x.url === row.dataset.url); if (!m) return;
    S.mediaSel = m.url;
    const view = $("#media-view");
    const mu = rel(m.url);
    const player = m.kind === "video" ? `<video src="${esc(mu)}" controls playsinline preload="metadata"></video>`
      : m.kind === "image" ? `<img src="${esc(mu)}" alt="${esc(m.name)}">`
        : `<audio src="${esc(mu)}" controls preload="metadata"></audio>`;
    view.innerHTML = `${player}<div class="inline"><span>${esc(m.root === "music" ? "RMB_Music_Output" : "RMB_Video_Source")}/${esc(m.path)}</span>
      <a class="btn btn-ghost btn-sm" href="${esc(mu)}&download=true" download="${esc(m.name)}">⤓ ${esc(t("download"))}</a></div>`;
    view.hidden = false;
    renderMedia();
  });

  // ================================================================== player: audio graph, turntable, EQ, waveform
  const audio = $("#audio");
  const disc = $("#disc");
  let actx = null, analyser = null, freq = null;
  /** The audio is served by this same server (same origin), so the analyser can read it without CORS. */
  function ensureGraph() {
    if (actx) { if (actx.state === "suspended") actx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      actx = new AC();
      analyser = actx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.78;
      const src = actx.createMediaElementSource(audio); src.connect(analyser); analyser.connect(actx.destination);
      freq = new Uint8Array(analyser.frequencyBinCount);
    } catch (ex) { localLog("studio", "warning", `Web Audio unavailable: ${ex.message}`); analyser = null; }
  }
  function playTrack(tr, keepTime) {
    if (!tr) return;
    ensureGraph();
    const sameBatch = keepTime && S.current;
    const t0 = sameBatch ? audio.currentTime : 0;
    const wasPlaying = sameBatch ? !audio.paused : true;
    S.current = tr;
    audio.src = rel(tr.url); audio.playbackRate = Number($("#speed").value);
    if (t0) audio.addEventListener("loadedmetadata", () => { try { audio.currentTime = Math.min(t0, (audio.duration || t0) - 0.25); } catch { /* ignore */ } }, { once: true });
    if (!sameBatch) resetDisc();
    if (wasPlaying) audio.play().catch(() => { /* autoplay policy: the user can press play */ });
    renderNow(); renderTracks(); renderVariants(); loadPeaks(tr);
    if ("mediaSession" in navigator && window.MediaMetadata) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: tr.title, artist: "RMB · ACE Music Flash" }); } catch { /* ignore */ }
    }
  }
  function togglePlay() {
    ensureGraph();
    if (!S.current) { if (S.library.length) playTrack(S.library[0]); else toast(t("nothingLoaded")); return; }
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }
  function stop() {
    audio.pause(); try { audio.currentTime = 0; } catch { /* ignore */ }
    resetDisc(); renderPlayState(); drawWave();
  }
  function unload() {
    audio.pause(); audio.removeAttribute("src"); try { audio.load(); } catch { /* ignore */ }
    S.current = null; resetDisc(); renderNow(); renderVariants(); renderPlayState();
  }
  /** Stop → the platter returns to 0°. Pause keeps its angle (animation-play-state: paused). */
  function resetDisc() {
    disc.classList.remove("playing"); disc.classList.add("reset");
    void disc.offsetWidth;
    disc.classList.remove("reset");
  }
  function step(dir) {
    const list = S.library; if (!list.length) return;
    let i = S.current ? list.findIndex((x) => x.name === S.current.name) : -1;
    i += dir;
    if (i < 0) i = S.loop === "all" ? list.length - 1 : 0;
    if (i >= list.length) { if (S.loop === "all") i = 0; else { stop(); return; } }
    playTrack(list[i]);
  }
  function renderPlayState() {
    const playing = !!S.current && !audio.paused;
    $("#b-play").textContent = playing ? "❚❚" : "▶";
    disc.classList.toggle("playing", playing);
    const cur = $("#tracks .trk.current .trk-play-ov"); if (cur) cur.textContent = playing ? "❚❚" : "▶";
  }
  function setDiscCover(url) {
    const lbl = $(".disc-label"); if (!lbl) return;
    let img = lbl.querySelector(".disc-cover-img");
    if (url) {
      if (!img) { img = document.createElement("img"); img.className = "disc-cover-img"; img.alt = ""; lbl.prepend(img); }
      img.src = rel(url);
      lbl.classList.add("has-cover");
    } else {
      if (img) img.remove();
      lbl.classList.remove("has-cover");
    }
  }
  function renderNow() {
    const tr = S.current;
    if (!tr) {
      $("#now-title").textContent = t("nothingLoaded");
      $("#now-badges").innerHTML = "";
      if ($("#now-acts")) $("#now-acts").hidden = true;
      $("#now-autoflow").hidden = true;
      setDiscCover(null);
      $("#disc-title").textContent = "ACE"; $("#disc-bpm").textContent = "FLASH";
      $("#t-cur").textContent = "0:00"; $("#t-dur").textContent = "0:00";
      drawWave(); return;
    }
    const u = (tr.settings || {}).ui || {};
    $("#now-title").textContent = tr.title || tr.name;
    $("#now-title").title = (tr.settings || {}).caption || "";
    $("#now-badges").innerHTML = trackBadges(tr, false);
    if ($("#now-acts")) $("#now-acts").hidden = false;
    $("#now-autoflow").hidden = false;
    setDiscCover(tr.cover_url || null);
    $("#disc-title").textContent = (tr.title || tr.name).replace(/\s*\(v\d\)$/, "").slice(0, 34);
    $("#disc-bpm").textContent = u.bpm ? `${u.bpm} BPM` : (tr.name.split(".").pop() || "").toUpperCase();
  }
  /** Quick A/B between the variations of one Generate press; keeps the playhead position. */
  function batchOf(tr) {
    const b = tr && tr.settings && tr.settings.batch;
    if (!b) return [];
    return S.library.filter((x) => x.settings && x.settings.batch === b).sort((a, c) => (a.settings.variation || 0) - (c.settings.variation || 0));
  }
  function renderVariants() {
    const el = $("#variants");
    const group = batchOf(S.current);
    if (group.length < 2) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    el.innerHTML = `<span>${esc(t("variantsLbl"))}</span>` + group.map((x) =>
      `<button type="button" data-name="${esc(x.name)}" class="${x.name === S.current.name ? "on" : ""}" title="${esc(x.title)} · seed ${esc(x.settings.seed)}">v${esc(x.settings.variation || "?")}</button>`).join("");
  }
  $("#variants").addEventListener("click", (e) => {
    const b = e.target.closest("[data-name]"); if (!b || (S.current && b.dataset.name === S.current.name)) return;
    const tr = S.library.find((x) => x.name === b.dataset.name); if (tr) playTrack(tr, true);
  });

  $("#b-play").addEventListener("click", togglePlay);
  $("#b-stop").addEventListener("click", stop);
  $("#b-prev").addEventListener("click", () => { if (audio.currentTime > 3) audio.currentTime = 0; else step(-1); });
  $("#b-next").addEventListener("click", () => step(1));
  const LOOPS = ["off", "all", "one"];
  if (!LOOPS.includes(S.loop)) S.loop = "off";
  $("#b-loop").addEventListener("click", () => { S.loop = LOOPS[(LOOPS.indexOf(S.loop) + 1) % LOOPS.length]; store.set("rmb.loop", S.loop); renderLoop(); });
  function renderLoop() {
    $("#loop-tag").textContent = S.loop === "off" ? "OFF" : S.loop === "all" ? "ALL" : "1";
    $("#b-loop").classList.toggle("lit", S.loop !== "off");
    audio.loop = S.loop === "one";
  }
  const vol = $("#volume"), speed = $("#speed");
  vol.value = store.get("rmb.vol", "0.85");
  audio.volume = Number(vol.value);
  vol.addEventListener("input", () => { audio.volume = Number(vol.value); store.set("rmb.vol", vol.value); });
  speed.addEventListener("input", () => { audio.playbackRate = Number(speed.value); $("#speed-val").textContent = `${Number(speed.value).toFixed(2)}×`; });
  speed.addEventListener("dblclick", () => { speed.value = 1; speed.dispatchEvent(new Event("input")); });

  audio.addEventListener("play", () => { renderPlayState(); kickLoop(); });
  audio.addEventListener("pause", renderPlayState);
  audio.addEventListener("loadedmetadata", () => {
    $("#t-dur").textContent = mmss(audio.duration);
    if (S.current && !S.current.duration_sec && isFinite(audio.duration)) { S.current.duration_sec = audio.duration; renderNow(); renderTracks(); }
  });
  audio.addEventListener("timeupdate", () => { $("#t-cur").textContent = mmss(audio.currentTime); if (!loopOn) drawWave(false); });
  audio.addEventListener("ended", () => { if (S.loop !== "one") step(1); });
  audio.addEventListener("error", () => { if (audio.getAttribute("src")) { toast(t("audioErr"), true); renderPlayState(); } });

  // ---------- waveform (seek bar) ----------
  const wave = $("#wave");
  /** Waveform overview comes from the server (computed once with ffmpeg and cached in the .json),
   *  so the browser never downloads and decodes a whole song just to draw the seek bar. */
  async function loadPeaks(tr) {
    if (S.peaks.has(tr.name)) { drawWave(); return; }
    S.peaks.set(tr.name, null); drawWave();
    try {
      const r = await api(`/api/library/${encodeURIComponent(tr.name)}/peaks`);
      if (r && Array.isArray(r.peaks) && r.peaks.length) S.peaks.set(tr.name, Float32Array.from(r.peaks));
      else S.peaks.delete(tr.name);
    } catch { S.peaks.delete(tr.name); }
    if (S.peaks.size > 30) S.peaks.delete(S.peaks.keys().next().value);
    drawWave();
  }
  let waveKey = "";
  function drawWave(force = true) {
    const peaks = S.current ? S.peaks.get(S.current.name) : null;
    const dur = audio.duration || (S.current && S.current.duration_sec) || 0;
    const frac = dur ? Math.min(1, audio.currentTime / dur) : 0;
    const key = `${S.current ? S.current.name : ""}|${peaks ? 1 : 0}|${Math.round(frac * 1000)}|${wave.clientWidth}|${document.documentElement.dataset.theme}`;
    if (!force && key === waveKey) return;
    waveKey = key;
    const [g, w, h] = fitCanvas(wave); if (!g) return;
    g.clearRect(0, 0, w, h);
    const cyan = C.cyan, mag = C.mag, dim = C.dim;
    const bars = Math.max(40, Math.floor(w / 3)), bw = w / bars, mid = h / 2;
    const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, cyan); grad.addColorStop(1, mag);
    for (let i = 0; i < bars; i++) {
      let v;
      if (peaks) v = peaks[Math.floor((i / bars) * peaks.length)];
      else v = S.current ? 0.12 + 0.08 * Math.abs(Math.sin(i * 0.37)) : 0.05;
      const bh = Math.max(2, v * (h - 6));
      const played = (i + 0.5) / bars <= frac;
      g.fillStyle = played ? grad : dim;
      g.globalAlpha = played ? 1 : 0.75;
      g.fillRect(i * bw + 0.5, mid - bh / 2, Math.max(1, bw - 1), bh);
    }
    g.globalAlpha = 1;
    if (S.current && dur) {
      const x = frac * w;
      g.shadowColor = mag; g.shadowBlur = 10; g.fillStyle = mag; g.fillRect(x - 1, 0, 2, h); g.shadowBlur = 0;
    }
  }
  let seeking = false;
  function seekFromEvent(e) {
    const dur = audio.duration; if (!S.current || !isFinite(dur) || !dur) return;
    const r = wave.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1)));
    audio.currentTime = f * dur; $("#t-cur").textContent = mmss(audio.currentTime); drawWave();
  }
  wave.addEventListener("pointerdown", (e) => { seeking = true; try { wave.setPointerCapture(e.pointerId); } catch { /* ignore */ } seekFromEvent(e); });
  wave.addEventListener("pointermove", (e) => { if (seeking) seekFromEvent(e); });
  wave.addEventListener("pointerup", () => { seeking = false; });
  wave.addEventListener("pointercancel", () => { seeking = false; });
  wave.addEventListener("click", (e) => { if (!seeking) seekFromEvent(e); });

  // ---------- EQ bars (real AnalyserNode data, 60 fps) + bass pulse on the disc ----------
  // The loop only runs while audio plays (60 fps) or a render is in progress (~20 fps pulse),
  // and stops completely when the tab is hidden. Idle = one static frame, zero CPU.
  const eq = $("#eq");
  let eqLevels = [], bassSmooth = 0, loopOn = false, lastFrame = 0;
  const isPlaying = () => !!(S.current && !audio.paused);
  const isRendering = () => $("#disc-wrap").classList.contains("rendering");
  function kickLoop() {
    if (loopOn || document.hidden || !(isPlaying() || isRendering())) return;
    loopOn = true; raf(frame);
  }
  function drawEq(live, rendering, now) {
    const [g, w, h] = fitCanvas(eq);
    const bars = Math.max(24, Math.min(72, Math.floor(w / 9)));
    if (eqLevels.length !== bars) eqLevels = new Array(bars).fill(0);
    const nyq = actx ? actx.sampleRate / 2 : 24000;
    for (let i = 0; i < bars; i++) {
      let v;
      if (live) {
        const f0 = 30 * Math.pow(16000 / 30, i / bars), f1 = 30 * Math.pow(16000 / 30, (i + 1) / bars);
        const a = Math.floor((f0 / nyq) * freq.length), b = Math.max(a + 1, Math.ceil((f1 / nyq) * freq.length));
        let m = 0; for (let k = a; k < Math.min(b, freq.length); k++) m = Math.max(m, freq[k]);
        v = m / 255;
      } else if (rendering) v = 0.18 + 0.16 * (1 + Math.sin(now * 5 - i * 0.35)) / 2;
      else v = 0.04 + 0.02 * (1 + Math.sin(i * 0.45));
      eqLevels[i] = v > eqLevels[i] || !live ? v : eqLevels[i] * 0.9 + v * 0.1;
    }
    if (!g) return;
    g.clearRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, rendering && !live ? C.amber : C.cyan); grad.addColorStop(1, C.mag);
    const bw = w / bars;
    g.fillStyle = grad; g.globalAlpha = live ? 1 : 0.55;
    for (let i = 0; i < bars; i++) { const bh = Math.max(2, eqLevels[i] * (h - 2)); g.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2.5), bh); }
    g.globalAlpha = 1;
  }
  function drawEqIdle() { if (!loopOn) drawEq(false, false, 0); }
  function frame(ts) {
    const live = !!(analyser && isPlaying()), rendering = isRendering();
    if (document.hidden || !(isPlaying() || rendering)) {
      loopOn = false; disc.style.setProperty("--bass", "0"); drawEq(false, false, 0); drawWave(); return;
    }
    if (!live && ts - lastFrame < 50) { raf(frame); return; }   // render pulse: ~20 fps is plenty
    lastFrame = ts;
    if (live) analyser.getByteFrequencyData(freq);
    drawEq(live, rendering, (ts || 0) / 1000);
    let bass = 0;
    if (live) {
      const nyq = actx.sampleRate / 2;
      const lo = Math.max(1, Math.floor((30 / nyq) * freq.length)), hi = Math.max(lo + 1, Math.ceil((150 / nyq) * freq.length));
      let sum = 0; for (let k = lo; k < hi; k++) sum += freq[k];
      bass = Math.max(0, (sum / (hi - lo) / 255 - 0.45) / 0.55);
    }
    bassSmooth = bass > bassSmooth ? bass : bassSmooth * 0.85;
    disc.style.setProperty("--bass", bassSmooth.toFixed(3));
    if (live) drawWave(false);
    raf(frame);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { doneTitle = ""; renderStatus(); pollJobs(); kickLoop(); }
  });
  /** Soft two-note chime when a render finishes while the tab is in the background. */
  function chime() {
    try {
      ensureGraph(); if (!actx) return;
      const t0 = actx.currentTime;
      [880, 1318.5].forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + i * 0.16); g.gain.linearRampToValueAtTime(0.12, t0 + i * 0.16 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.16 + 0.5);
        o.connect(g); g.connect(actx.destination); o.start(t0 + i * 0.16); o.stop(t0 + i * 0.16 + 0.55);
      });
    } catch { /* audio unavailable */ }
  }

  // ================================================================== bridge for hud.js (top HUD + Dashboard)
  window.RMB = { S, t, api, esc, toast, gb, store, gemini: () => gmState, lang: () => lang, conn: () => conn.error };

  // ================================================================== boot
  try { loadUi(JSON.parse(store.get("rmb.patch", "null"))); } catch { /* fresh start */ }
  if (!$("#style").value && S.preset < 0) { S.preset = 0; const p = PRESETS[0]; loadUi({ style: p.style, bpm: p.bpm, key: p.key, meter: p.meter, voice: p.voice, lang: p.lang, vocal: p.mode, preset: 0, duration: 120 }); }
  setTheme(store.get("rmb.theme3", "glass"));
  applyI18n();
  setTab("tracks");
  if (window.ResizeObserver) new ResizeObserver(() => drawWave()).observe(wave);
  window.addEventListener("resize", () => drawWave());
  readColors(); drawEqIdle();
  verifyGemini(false);
  checkHealth(); pollStats(); loadOptions(); loadLibrary(); pollJobs(); connectLog();
  connectWs();
})();
