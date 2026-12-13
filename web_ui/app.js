/* ACE Music Flash Studio – browser client
 * Talks to server.py:  REST (/api/*)  +  ComfyUI websocket relay (/ws)
 */
(() => {
  "use strict";

  // ------------------------------------------------------------------ i18n
  const I18N = {
    en: {
      subtitle: "ComfyUI · Colab · Google Drive", connecting: "Connecting…", online: "Ready",
      offline: "ComfyUI offline", busy: "Generating", noCkpt: "Checkpoint missing",
      tabCreate: "Create", tabLibrary: "Library", title: "Song title",
      titlePh: "Optional – used for the file name", caption: "Style & sound",
      captionPh: "Genre, mood, tempo, key, instruments, voice, production. Name the language if lyrics are not English.",
      lyrics: "Lyrics", instrumental: "Instrumental / BGM",
      lyricsPh: "[Verse]\nWrite your lyrics here…\n\n[Chorus]\nLeave empty (or switch on Instrumental) for BGM",
      duration: "Max duration", seed: "Seed", seedHint: "-1 = random every time", advanced: "Advanced settings",
      scoreMode: "Song structure", scoreAbc: "Score first (best structure)", scoreAuto: "Auto score (balanced)",
      scoreFast: "No score (fastest)", format: "Format", steps: "Steps", generate: "Generate song",
      queue: "Queue", stop: "Stop current", queueEmpty: "Nothing queued yet. Your songs will appear here.",
      recent: "Latest tracks", library: "Google Drive library", search: "Search…", refresh: "Refresh",
      libEmpty: "No tracks yet. Generate your first song!", queued: "Queued", running: "Generating",
      saving: "Saving to Drive", done: "Done", error: "Error", cancelled: "Cancelled",
      play: "Play", reuse: "Reuse", rename: "Rename", del: "Delete", dl: "Download", cancel: "Cancel",
      confirmDelete: "Move this track to the .trash folder on Drive?", renamePrompt: "New title",
      sent: "Sent to ComfyUI ✦", saved: "Saved to Google Drive", failed: "Generation failed",
      captionRequired: "Please describe the style first.", stage_abc: "Writing the score",
      stage_encode: "Composing music tokens", stage_sample: "Rendering audio", stage_decode: "Decoding",
      stage_save: "Saving", stage_load: "Loading model", inst: "Instrumental", vocal: "Vocal",
      pos: "Position", libPath: "Folder: ", interrupted: "Stopped",
    },
    th: {
      subtitle: "ComfyUI · Colab · Google Drive", connecting: "กำลังเชื่อมต่อ…", online: "พร้อมใช้งาน",
      offline: "ComfyUI ออฟไลน์", busy: "กำลังสร้างเพลง", noCkpt: "ไม่พบไฟล์โมเดล",
      tabCreate: "สร้างเพลง", tabLibrary: "คลังเพลง", title: "ชื่อเพลง",
      titlePh: "ไม่บังคับ – ใช้เป็นชื่อไฟล์", caption: "สไตล์และเสียง",
      captionPh: "แนวเพลง อารมณ์ จังหวะ (BPM) คีย์ เครื่องดนตรี เสียงร้อง การมิกซ์ ถ้าเนื้อร้องเป็นภาษาไทยให้ระบุว่า Thai-language vocals",
      lyrics: "เนื้อเพลง", instrumental: "บรรเลง / BGM",
      lyricsPh: "[Verse]\nพิมพ์เนื้อเพลงที่นี่…\n\n[Chorus]\nเว้นว่าง (หรือเปิด บรรเลง) เพื่อทำเพลงบรรเลง",
      duration: "ความยาวสูงสุด", seed: "Seed", seedHint: "-1 = สุ่มใหม่ทุกครั้ง", advanced: "ตั้งค่าขั้นสูง",
      scoreMode: "โครงสร้างเพลง", scoreAbc: "เขียนโน้ตก่อน (โครงสร้างดีที่สุด)", scoreAuto: "โน้ตอัตโนมัติ (สมดุล)",
      scoreFast: "ไม่ใช้โน้ต (เร็วที่สุด)", format: "ไฟล์", steps: "Steps", generate: "สร้างเพลง",
      queue: "คิว", stop: "หยุดงานปัจจุบัน", queueEmpty: "ยังไม่มีงานในคิว เพลงของคุณจะแสดงที่นี่",
      recent: "เพลงล่าสุด", library: "คลังเพลงบน Google Drive", search: "ค้นหา…", refresh: "รีเฟรช",
      libEmpty: "ยังไม่มีเพลง ลองสร้างเพลงแรกกันเลย!", queued: "รอคิว", running: "กำลังสร้าง",
      saving: "กำลังบันทึกลง Drive", done: "เสร็จแล้ว", error: "ผิดพลาด", cancelled: "ยกเลิกแล้ว",
      play: "เล่น", reuse: "ใช้ค่านี้", rename: "เปลี่ยนชื่อ", del: "ลบ", dl: "ดาวน์โหลด", cancel: "ยกเลิก",
      confirmDelete: "ย้ายเพลงนี้ไปโฟลเดอร์ .trash บน Drive?", renamePrompt: "ชื่อใหม่",
      sent: "ส่งงานไป ComfyUI แล้ว ✦", saved: "บันทึกลง Google Drive แล้ว", failed: "สร้างเพลงไม่สำเร็จ",
      captionRequired: "กรุณาใส่สไตล์เพลงก่อน", stage_abc: "กำลังเขียนโน้ต",
      stage_encode: "กำลังแต่งทำนอง", stage_sample: "กำลังเรนเดอร์เสียง", stage_decode: "กำลังถอดรหัสเสียง",
      stage_save: "กำลังบันทึก", stage_load: "กำลังโหลดโมเดล", inst: "บรรเลง", vocal: "มีเสียงร้อง",
      pos: "ลำดับ", libPath: "โฟลเดอร์: ", interrupted: "หยุดแล้ว",
    },
  };
  let lang = localStorage.getItem("rmb.lang") || ((navigator.language || "").toLowerCase().startsWith("th") ? "th" : "en");
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;

  function applyI18n() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $("#lang-btn").textContent = lang === "th" ? "EN" : "TH";
    renderJobs(); renderLibrary(); updateStatusPill();
  }

  // ------------------------------------------------------------------ utils
  const $ = (s, root = document) => root.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtTime = (sec) => {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };
  const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " KB");
  const hue = (str) => { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

  let toastTimer;
  function toast(msg, isErr = false) {
    const el = $("#toast");
    el.textContent = msg; el.className = "toast" + (isErr ? " err" : ""); el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, isErr ? 6000 : 3000);
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
    const text = await res.text();
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      let msg = data && data.detail ? data.detail : data;
      if (Array.isArray(msg)) msg = msg.map((d) => d.msg || JSON.stringify(d)).join("; ");
      if (msg && typeof msg === "object") msg = msg.error ? (msg.error.message || JSON.stringify(msg.error)) : JSON.stringify(msg);
      throw new Error(msg || res.statusText);
    }
    return data;
  }

  // ------------------------------------------------------------------ state
  const clientId = sessionStorage.getItem("rmb.client") || (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
  sessionStorage.setItem("rmb.client", clientId);
  const state = {
    health: null, wsOk: false, jobs: [], library: [], progress: {}, queueRemaining: 0,
    currentPrompt: null, playing: null, filter: "",
  };
  const NODE_STAGE = { "1": "stage_load", "6": "stage_abc", "7": "stage_encode", "8": "stage_encode",
    "10": "stage_sample", "11": "stage_decode", "13": "stage_save" };

  const STYLE_PRESETS = [
    ["Thai Pop", "Modern Thai pop ballad, 78 BPM, warm piano, soft strings, gentle drums, emotional female vocal, Thai-language vocals, polished radio mix"],
    ["Luk Thung", "Luk thung Thai country song, 110 BPM, phin and khaen melodies, brass section, groovy bass, expressive male vocal with vibrato, Thai-language vocals"],
    ["Mor Lam EDM", "Mor lam meets EDM, 128 BPM, khaen riffs over four-on-the-floor kick, big synth drops, energetic Thai-language female vocal, festival mix"],
    ["Lo-fi BGM", "Lo-fi hip hop instrumental, 82 BPM, dusty drums, mellow Rhodes chords, vinyl crackle, warm bass, relaxing study background"],
    ["Cinematic", "Epic cinematic orchestral score, 90 BPM, D minor, soaring strings, brass fanfares, taiko drums, choir swells, trailer-style build"],
    ["J-Rock", "Energetic anime opening, J-pop meets J-rock, 172 BPM, A major, twin electric guitars, punchy drums, bright piano, youthful female vocal, Japanese-language vocals"],
    ["R&B", "Smooth contemporary R&B, 92 BPM, lush pads, sub bass, crisp trap hats, silky male vocal with harmonies, late-night vibe"],
    ["Acoustic", "Intimate acoustic folk song, 100 BPM, fingerpicked guitar, light percussion, cello, warm breathy vocal, natural room sound"],
  ];

  // ------------------------------------------------------------------ form
  const form = $("#gen-form");
  const fields = ["title", "caption", "lyrics", "instrumental", "duration", "seed", "score-mode", "format", "steps", "cfg"];

  function readForm() {
    const [fmt, quality] = $("#format").value.split("|");
    return {
      title: $("#title").value.trim(),
      caption: $("#caption").value.trim(),
      lyrics: $("#lyrics").value,
      instrumental: $("#instrumental").checked,
      duration: Number($("#duration").value),
      seed: Number.isFinite(parseInt($("#seed").value, 10)) ? parseInt($("#seed").value, 10) : -1,
      steps: parseInt($("#steps").value, 10) || 15,
      cfg: parseFloat($("#cfg").value) || 1,
      score_mode: $("#score-mode").value,
      format: fmt, quality: quality || "",
      client_id: clientId,
    };
  }

  function fillForm(s) {
    if (!s) return;
    if (s.title !== undefined) $("#title").value = s.title || "";
    if (s.caption !== undefined) $("#caption").value = s.caption;
    if (s.lyrics !== undefined) $("#lyrics").value = s.lyrics;
    $("#instrumental").checked = !!s.instrumental;
    if (s.duration) $("#duration").value = s.duration;
    if (s.seed !== undefined) $("#seed").value = s.seed;
    if (s.steps) $("#steps").value = s.steps;
    if (s.cfg !== undefined) $("#cfg").value = s.cfg;
    if (s.score_mode) $("#score-mode").value = s.score_mode;
    if (s.format) {
      const want = `${s.format}|${s.quality || ""}`;
      const opt = [...$("#format").options].find((o) => o.value === want) || [...$("#format").options].find((o) => o.value.startsWith(s.format + "|"));
      if (opt) $("#format").value = opt.value;
    }
    syncForm();
  }

  function syncForm() {
    $("#duration-val").textContent = fmtTime(Number($("#duration").value));
    const inst = $("#instrumental").checked;
    $("#lyrics").disabled = inst;
    $("#tag-chips").style.opacity = inst ? ".35" : "1";
    const n = $("#caption").value.length + (inst ? 0 : $("#lyrics").value.length);
    const cc = $("#char-count"); cc.textContent = `${n} / 4096`; cc.style.color = n > 4096 ? "var(--err)" : "";
    const f = readForm(); delete f.client_id;
    localStorage.setItem("rmb.draft", JSON.stringify(f));
  }

  function insertTag(tag) {
    const ta = $("#lyrics");
    if (ta.disabled) return;
    const { selectionStart: s, selectionEnd: e, value: v } = ta;
    const before = v.slice(0, s);
    const prefix = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const ins = `${prefix}${tag}\n`;
    ta.value = before + ins + v.slice(e);
    ta.selectionStart = ta.selectionEnd = s + ins.length;
    ta.focus(); syncForm();
  }

  form.addEventListener("input", syncForm);
  form.addEventListener("change", syncForm);
  $("#tag-chips").addEventListener("click", (e) => { const b = e.target.closest("[data-tag]"); if (b) insertTag(b.dataset.tag); });
  $("#seed-dice").addEventListener("click", () => { $("#seed").value = Math.floor(Math.random() * 2 ** 31); syncForm(); });
  $("#style-chips").innerHTML = STYLE_PRESETS.map(([n], i) => `<button type="button" class="chip" data-preset="${i}">${esc(n)}</button>`).join("");
  $("#style-chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-preset]"); if (!b) return;
    $("#caption").value = STYLE_PRESETS[Number(b.dataset.preset)][1]; syncForm();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#form-error"); err.hidden = true;
    const body = readForm();
    if (!body.caption) { err.textContent = t("captionRequired"); err.hidden = false; $("#caption").focus(); return; }
    const btn = $("#gen-btn"); btn.disabled = true;
    try {
      const job = await api("/api/generate", { method: "POST", body: JSON.stringify(body) });
      upsertJob(job); toast(t("sent")); schedulePoll(500);
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false;
    } finally {
      setTimeout(() => { btn.disabled = false; }, 600);
    }
  });

  // ------------------------------------------------------------------ jobs
  function upsertJob(job) {
    const i = state.jobs.findIndex((j) => j.prompt_id === job.prompt_id);
    if (i >= 0) state.jobs[i] = { ...state.jobs[i], ...job }; else state.jobs.unshift(job);
    renderJobs();
  }

  function renderJobs() {
    const ul = $("#queue-list");
    if (!ul) return;
    const visible = state.jobs.slice(0, 12);
    if (!visible.length) { ul.innerHTML = `<li class="empty">${esc(t("queueEmpty"))}</li>`; return; }
    ul.innerHTML = visible.map((j) => {
      const p = state.progress[j.prompt_id];
      const active = ["queued", "running", "saving"].includes(j.status);
      const s = j.settings || {};
      const name = j.title || (s.caption || "").slice(0, 60);
      let sub = `${fmtTime(s.duration)} · ${s.instrumental || !s.lyrics ? t("inst") : t("vocal")} · seed ${j.seed}`;
      if (p && p.stage && j.status === "running") sub = `${t(p.stage)}${p.max ? ` · ${p.value}/${p.max}` : ""} · ${sub}`;
      const pct = p && p.max ? Math.round((p.value / p.max) * 100) : null;
      const bar = active ? `<div class="bar ${pct === null ? "indet" : ""}"><span style="width:${pct ?? 0}%"></span></div>` : "";
      const actions = [];
      if (active && j.status !== "saving") actions.push(`<button class="btn btn-ghost btn-sm" data-cancel="${esc(j.prompt_id)}">${esc(t("cancel"))}</button>`);
      if (j.status === "done" && j.tracks && j.tracks[0]) actions.push(`<button class="btn btn-ghost btn-sm" data-play-name="${esc(j.tracks[0])}">▶ ${esc(t("play"))}</button>`);
      actions.push(`<button class="btn btn-ghost btn-sm" data-reuse-job="${esc(j.prompt_id)}">${esc(t("reuse"))}</button>`);
      return `<li class="job">
        <div class="job-top"><span class="job-title" title="${esc(s.caption)}">${esc(name)}</span>
        <span class="job-state ${esc(j.status)}">${esc(t(j.status))}</span></div>
        <div class="job-sub">${esc(sub)}</div>
        ${j.error ? `<div class="job-err">${esc(j.error)}</div>` : ""}${bar}
        <div class="track-actions" style="margin-top:8px">${actions.join("")}</div></li>`;
    }).join("");
  }

  $("#queue-list").addEventListener("click", async (e) => {
    const c = e.target.closest("[data-cancel]");
    if (c) { try { await api(`/api/jobs/${c.dataset.cancel}`, { method: "DELETE" }); schedulePoll(300); } catch (ex) { toast(ex.message, true); } return; }
    const r = e.target.closest("[data-reuse-job]");
    if (r) { const j = state.jobs.find((x) => x.prompt_id === r.dataset.reuseJob); if (j) { fillForm({ ...j.settings, seed: j.seed }); window.scrollTo({ top: 0, behavior: "smooth" }); } return; }
    const p = e.target.closest("[data-play-name]");
    if (p) { await loadLibrary(); const tr = state.library.find((x) => x.name === p.dataset.playName); if (tr) playTrack(tr); }
  });

  $("#interrupt-btn").addEventListener("click", async () => {
    try { await api("/api/interrupt", { method: "POST" }); toast(t("interrupted")); schedulePoll(500); } catch (ex) { toast(ex.message, true); }
  });

  let pollTimer = null;
  function schedulePoll(ms = 3000) { clearTimeout(pollTimer); pollTimer = setTimeout(pollJobs, ms); }
  async function pollJobs() {
    try {
      const before = new Map(state.jobs.map((j) => [j.prompt_id, j.status]));
      const list = await api("/api/jobs");
      state.jobs = list;
      let newDone = false;
      for (const j of list) {
        const was = before.get(j.prompt_id);
        if (j.status === "done" && was && was !== "done") { newDone = true; toast(t("saved")); }
        if (j.status === "error" && was && was !== "error") toast(`${t("failed")}: ${j.error}`, true);
      }
      renderJobs();
      if (newDone) {
        await loadLibrary();
        const j = list.find((x) => x.status === "done" && x.tracks && x.tracks.length && before.get(x.prompt_id) !== "done");
        const tr = j && state.library.find((x) => x.name === j.tracks[0]);
        if (tr && $("#audio").paused) playTrack(tr);
      }
      const active = list.some((j) => ["queued", "running", "saving"].includes(j.status));
      schedulePoll(active ? 2500 : 15000);
    } catch {
      schedulePoll(8000);
    }
    updateStatusPill();
  }

  // ------------------------------------------------------------------ websocket
  let ws, wsRetry = 1000;
  function connectWs() {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    try {
      ws = new WebSocket(`${proto}://${location.host}/ws?clientId=${encodeURIComponent(clientId)}`);
    ws.onopen = () => { state.wsOk = true; wsRetry = 1000; updateStatusPill(); };
    ws.onclose = () => { state.wsOk = false; updateStatusPill(); setTimeout(connectWs, wsRetry); wsRetry = Math.min(wsRetry * 2, 15000); };
    ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
    ws.onmessage = (ev) => {
      if (typeof ev.data !== "string") return;
      let msg; try { msg = JSON.parse(ev.data); } catch { return; }
      handleWs(msg.type, msg.data || {});
    };
    } catch (ex) {
      state.wsOk = false; setTimeout(connectWs, wsRetry); wsRetry = Math.min(wsRetry * 2, 15000);
    }
  }

  function handleWs(type, d) {
    const pid = d.prompt_id;
    switch (type) {
      case "status": {
        const q = d.status && d.status.exec_info ? d.status.exec_info.queue_remaining : 0;
        state.queueRemaining = q; updateStatusPill(); break;
      }
      case "execution_start":
        state.currentPrompt = pid;
        state.progress[pid] = { stage: "stage_load" };
        markJob(pid, "running"); break;
      case "executing":
        if (d.node == null) { // prompt finished
          state.currentPrompt = null; schedulePoll(400);
        } else if (pid) {
          state.currentPrompt = pid;
          state.progress[pid] = { stage: NODE_STAGE[String(d.node)] || (state.progress[pid] || {}).stage || "running" };
          markJob(pid, "running");
        }
        break;
      case "progress":
        if (pid) {
          const stage = NODE_STAGE[String(d.node)] || (state.progress[pid] || {}).stage;
          state.progress[pid] = { stage, value: d.value, max: d.max };
          renderJobs();
        }
        break;
      case "execution_success":
        markJob(pid, "saving"); schedulePoll(400); break;
      case "execution_error":
        markJob(pid, "error", d.exception_message || "ComfyUI error"); schedulePoll(400); break;
      case "execution_interrupted":
        markJob(pid, "cancelled"); schedulePoll(400); break;
      case "rmb_error":
        state.wsOk = false; updateStatusPill(); break;
      default: break;
    }
    updateStatusPill();
  }

  function markJob(pid, status, error) {
    const j = state.jobs.find((x) => x.prompt_id === pid);
    if (!j) return;
    if (j.status === "done") return;
    j.status = status; if (error) j.error = error;
    renderJobs();
  }

  // ------------------------------------------------------------------ health
  async function checkHealth() {
    try { state.health = await api("/api/health"); } catch { state.health = { comfy: false }; }
    if (state.health && state.health.output_dir) $("#lib-path").textContent = t("libPath") + state.health.output_dir;
    updateStatusPill();
    setTimeout(checkHealth, state.health && state.health.comfy ? 30000 : 5000);
  }

  function updateStatusPill() {
    const pill = $("#status-pill"), txt = $("#status-text");
    if (!pill) return;
    const h = state.health;
    let cls = "pill-wait", label = t("connecting"), title = "";
    if (h) {
      if (!h.comfy) { cls = "pill-err"; label = t("offline"); title = h.error || ""; }
      else if (h.checkpoint_found === false) { cls = "pill-err"; label = t("noCkpt"); title = h.checkpoint; }
      else if (state.currentPrompt || state.jobs.some((j) => j.status === "running")) {
        cls = "pill-busy"; label = t("busy") + (state.queueRemaining > 1 ? ` · ${state.queueRemaining}` : "");
      } else { cls = "pill-ok"; label = t("online"); }
      if (h.devices && h.devices[0]) title = `${h.devices[0].name} · VRAM ${(h.devices[0].vram_total / 1073741824).toFixed(1)} GB`;
    }
    pill.className = `pill ${cls}`; pill.title = title; txt.textContent = label;
  }

  // ------------------------------------------------------------------ library
  async function loadLibrary() {
    try { state.library = await api("/api/library"); } catch (ex) { toast(ex.message, true); }
    renderLibrary();
  }

  function trackItem(tr, compact) {
    const s = tr.settings || {};
    const h = hue(tr.name);
    const playing = state.playing && state.playing.name === tr.name;
    const sub = [fmtTime(s.duration || 0) !== "0:00" ? `≤${fmtTime(s.duration)}` : null,
      s.instrumental || s.lyrics === "" ? t("inst") : (s.lyrics ? t("vocal") : null),
      s.seed !== undefined ? `seed ${s.seed}` : null, fmtSize(tr.size), tr.created ? tr.created.replace("T", " ").slice(0, 16) : null]
      .filter(Boolean).join(" · ");
    return `<li class="track ${playing ? "playing" : ""}" data-name="${esc(tr.name)}">
      <button class="track-cover" style="background:linear-gradient(135deg,hsl(${h} 80% 55%),hsl(${(h + 60) % 360} 70% 45%))" data-play="${esc(tr.name)}" aria-label="${esc(t("play"))}">${playing && !$("#audio").paused ? "❚❚" : "▶"}</button>
      <div class="track-info"><div class="track-title" title="${esc(s.caption || "")}">${esc(tr.title)}</div><div class="track-sub">${esc(sub)}</div></div>
      <div class="track-actions">
        <a class="btn btn-ghost btn-sm" href="${esc(tr.url)}?download=true" download="${esc(tr.name)}" title="${esc(t("dl"))}">⤓</a>
        ${compact ? "" : `<button class="btn btn-ghost btn-sm opt" data-reuse="${esc(tr.name)}">${esc(t("reuse"))}</button>
        <button class="btn btn-ghost btn-sm opt" data-rename="${esc(tr.name)}">${esc(t("rename"))}</button>
        <button class="btn btn-ghost btn-sm btn-danger opt" data-delete="${esc(tr.name)}">${esc(t("del"))}</button>`}
      </div></li>`;
  }

  function renderLibrary() {
    const lib = $("#library-list"), recent = $("#recent-list");
    if (!lib) return;
    $("#lib-count").textContent = state.library.length;
    const f = state.filter.toLowerCase();
    const items = state.library.filter((tr) => !f || tr.title.toLowerCase().includes(f) ||
      (tr.settings.caption || "").toLowerCase().includes(f) || (tr.settings.lyrics || "").toLowerCase().includes(f));
    lib.innerHTML = items.length ? items.map((x) => trackItem(x, false)).join("") : `<li class="empty">${esc(t("libEmpty"))}</li>`;
    recent.innerHTML = state.library.length ? state.library.slice(0, 5).map((x) => trackItem(x, true)).join("") : `<li class="empty">${esc(t("libEmpty"))}</li>`;
  }

  async function onTrackClick(e) {
    const play = e.target.closest("[data-play]");
    if (play) {
      const tr = state.library.find((x) => x.name === play.dataset.play);
      if (!tr) return;
      if (state.playing && state.playing.name === tr.name) togglePlay(); else playTrack(tr);
      return;
    }
    const reuse = e.target.closest("[data-reuse]");
    if (reuse) {
      const tr = state.library.find((x) => x.name === reuse.dataset.reuse);
      if (tr) { fillForm({ ...tr.settings, title: tr.title }); switchTab("create"); window.scrollTo({ top: 0, behavior: "smooth" }); }
      return;
    }
    const ren = e.target.closest("[data-rename]");
    if (ren) {
      const tr = state.library.find((x) => x.name === ren.dataset.rename);
      const title = window.prompt(t("renamePrompt"), tr ? tr.title : "");
      if (title && title.trim()) {
        try { await api(`/api/library/${encodeURIComponent(ren.dataset.rename)}`, { method: "PATCH", body: JSON.stringify({ title }) }); await loadLibrary(); }
        catch (ex) { toast(ex.message, true); }
      }
      return;
    }
    const del = e.target.closest("[data-delete]");
    if (del && window.confirm(t("confirmDelete"))) {
      try {
        await api(`/api/library/${encodeURIComponent(del.dataset.delete)}`, { method: "DELETE" });
        if (state.playing && state.playing.name === del.dataset.delete) { $("#audio").pause(); }
        await loadLibrary();
      } catch (ex) { toast(ex.message, true); }
    }
  }
  $("#library-list").addEventListener("click", onTrackClick);
  $("#recent-list").addEventListener("click", onTrackClick);
  $("#lib-refresh").addEventListener("click", loadLibrary);
  $("#lib-search").addEventListener("input", (e) => { state.filter = e.target.value; renderLibrary(); });

  // ------------------------------------------------------------------ tabs
  function switchTab(name) {
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    $("#panel-create").hidden = name !== "create";
    $("#panel-library").hidden = name !== "library";
    if (name === "library") loadLibrary();
  }
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

  // ------------------------------------------------------------------ player + visualizer
  const audio = $("#audio");
  let actx, analyser, srcNode, vizData;

  function ensureAudioGraph() {
    if (actx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    analyser = actx.createAnalyser();
    analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.8;
    srcNode = actx.createMediaElementSource(audio);
    srcNode.connect(analyser); analyser.connect(actx.destination);
    vizData = new Uint8Array(analyser.frequencyBinCount);
    drawViz();
  }

  function drawViz() {
    const c = $("#viz"), g = c.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (analyser) analyser.getByteFrequencyData(vizData);
    const bars = Math.max(24, Math.floor(w / 7));
    const bw = w / bars;
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "#ff5c8a"); grad.addColorStop(1, "#8a5cff");
    g.fillStyle = grad;
    const now = performance.now() / 1000;
    for (let i = 0; i < bars; i++) {
      let v;
      if (analyser && !audio.paused) {
        const idx = Math.floor(Math.pow(i / bars, 1.6) * (vizData.length * 0.85));
        v = vizData[idx] / 255;
      } else {
        v = 0.06 + 0.04 * Math.sin(now * 1.5 + i * 0.35);
      }
      const bh = Math.max(2, v * (h - 4));
      g.globalAlpha = 0.35 + v * 0.65;
      g.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh);
    }
    g.globalAlpha = 1;
    requestAnimationFrame(drawViz);
  }

  function playTrack(tr) {
    $("#player").hidden = false;
    ensureAudioGraph();
    if (actx && actx.state === "suspended") actx.resume();
    state.playing = tr;
    audio.src = tr.url;
    $("#player-title").textContent = tr.title;
    $("#player-dl").href = `${tr.url}?download=true`;
    $("#player-dl").setAttribute("download", tr.name);
    audio.play().catch(() => { /* autoplay blocked: user can press play */ });
    renderLibrary();
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: tr.title, artist: "ACE Music Flash Studio" });
    }
  }

  function togglePlay() {
    if (!audio.src) return;
    ensureAudioGraph();
    if (actx && actx.state === "suspended") actx.resume();
    if (audio.paused) audio.play(); else audio.pause();
  }
  $("#play-btn").addEventListener("click", togglePlay);
  audio.addEventListener("play", () => { $("#play-btn").textContent = "❚❚"; renderLibrary(); });
  audio.addEventListener("pause", () => { $("#play-btn").textContent = "▶"; renderLibrary(); });
  audio.addEventListener("loadedmetadata", () => { $("#dur-time").textContent = fmtTime(audio.duration); });
  audio.addEventListener("timeupdate", () => {
    $("#cur-time").textContent = fmtTime(audio.currentTime);
    if (audio.duration) $("#seek").value = Math.round((audio.currentTime / audio.duration) * 1000);
  });
  $("#seek").addEventListener("input", (e) => { if (audio.duration) audio.currentTime = (e.target.value / 1000) * audio.duration; });
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(document.activeElement.tagName)) { e.preventDefault(); togglePlay(); }
  });

  // ------------------------------------------------------------------ boot
  $("#lang-btn").addEventListener("click", () => { lang = lang === "th" ? "en" : "th"; localStorage.setItem("rmb.lang", lang); applyI18n(); });
  try { fillForm(JSON.parse(localStorage.getItem("rmb.draft") || "null")); } catch { /* ignore */ }
  if (!$("#caption").value) $("#caption").value = STYLE_PRESETS[0][1];
  syncForm();
  applyI18n();
  checkHealth();
  pollJobs();
  loadLibrary();
  connectWs();
})();
