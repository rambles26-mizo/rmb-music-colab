/* RMB // ACE MUSIC FLASH: top HUD (status lights, live ticker, CU badge) and the full-page Dashboard.
   Everything shown is real data from /api/hud, /api/cu and /api/stats; nothing is simulated.
   The CU ledger is the same Drive file rmb-video-colab ("ComfyUI") writes, so both studios show one balance. */
(function () {
  "use strict";
  const R = window.RMB;
  if (!R) return;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const t = (k) => R.t(k);
  const esc = R.esc;
  const MUSIC = "Ace Music Flash", COMFY = "ComfyUI";
  const setText = (el, v) => { if (typeof el === "string") el = $(el); if (el && el.textContent !== v) el.textContent = v; };
  const setState = (el, st) => { if (typeof el === "string") el = $(el); if (el && el.dataset.state !== st) el.dataset.state = st; };
  const fmtBytes = (b) => {
    const u = ["B/s", "KB/s", "MB/s", "GB/s"]; let i = 0; b = Math.max(0, b);
    while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
    if (i === 0) { b /= 1024; i = 1; }
    return [b, u[i]];
  };
  const fmtClock = (s) => {
    s = Math.max(0, s); const m = Math.floor(s / 60), x = s - m * 60;
    return `${String(m).padStart(2, "0")}:${x.toFixed(1).padStart(4, "0")}`;
  };
  const fmtHours = (h) => {
    if (h == null || !isFinite(h)) return "–";
    if (h >= 48) return `${(h / 24).toFixed(1)} ${t("daysShort")}`;
    if (h >= 1) return `${Math.floor(h)} ${t("hoursShort")} ${String(Math.round((h % 1) * 60)).padStart(2, "0")} ${t("minShort")}`;
    return `${Math.round(h * 60)} ${t("minShort")}`;
  };
  const pct = (a, b) => (b ? Math.max(0, Math.min(100, (100 * a) / b)) : 0);
  const shortGpu = (name) => String(name || "").replace(/^(NVIDIA|Tesla)\s+/i, "").replace(/-\w*GB.*$/i, "").split(" ")[0];

  // ------------------------------------------------------------------ tooltip for [data-tip]
  const tip = $("#tip");
  let tipFor = null;
  function showTip(el) {
    const text = el.getAttribute("data-tip"); if (!text) return;
    tipFor = el; tip.textContent = text; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    tip.style.top = `${r.bottom + 8}px`;
  }
  function hideTip() { tipFor = null; tip.hidden = true; }
  document.addEventListener("mouseover", (e) => { const el = e.target.closest && e.target.closest("[data-tip]"); if (el && el !== tipFor) showTip(el); else if (!el && tipFor) hideTip(); });
  document.addEventListener("focusin", (e) => { const el = e.target.closest && e.target.closest("[data-tip]"); if (el) showTip(el); });
  document.addEventListener("focusout", hideTip);
  window.addEventListener("scroll", () => { if (tipFor) hideTip(); }, { passive: true });

  // ------------------------------------------------------------------ data
  const H = { hud: null, hudAt: 0, ok: 0, cu: null, cuAt: 0, gm: R.gemini(), stats: null };
  let failCount = 0;

  async function pollHud() {
    let next = 3000;
    try {
      H.hud = await R.api("/api/hud"); H.hudAt = performance.now(); H.ok = Date.now(); failCount = 0;
      if (H.hud.cu && H.hud.cu.enabled) { if (!H.cu) H.cu = {}; Object.assign(H.cu, { balance: H.hud.cu.balance, rate: H.hud.cu.rate, gpu_key: H.hud.cu.gpu_key, enabled: true }); H.cuAt = performance.now(); }
      if (busy()) next = 1000;
    } catch { failCount++; }
    renderDots();
    if (!document.hidden) setTimeout(pollHud, next); else hudPaused = true;
  }
  let hudPaused = false;
  document.addEventListener("visibilitychange", () => { if (!document.hidden && hudPaused) { hudPaused = false; pollHud(); } });

  async function loadCu() {
    try {
      const c = await R.api("/api/cu");
      H.cu = c; H.cuAt = performance.now();
      renderCuPop(); if (dashOn()) renderDash();
    } catch { /* keep the last value */ }
  }

  const busy = () => R.S.jobs.some((j) => j.status === "running" || j.status === "saving");
  const runningJob = () => R.S.jobs.find((j) => j.status === "running") || null;
  const savingJob = () => R.S.jobs.find((j) => j.status === "saving") || (H.hud && H.hud.job && H.hud.job.status === "saving" ? H.hud.job : null);

  /** Live balance: the saved balance minus what the current rate has used since the last sample. */
  function liveBalance() {
    const c = H.cu; if (!c || c.balance == null) return null;
    return Math.max(0, c.balance - (c.rate || 0) * ((performance.now() - H.cuAt) / 1000) / 3600);
  }

  // ------------------------------------------------------------------ status dots
  function renderDots() {
    const h = H.hud, dead = !h || Date.now() - H.ok > 6000;
    if (dead) {
      const why = R.conn && R.conn();
      const tipTxt = `${t("connLost")}${why ? `: ${why}` : ""}`;
      ["#sd-drive", "#sd-comfy", "#sd-gpu"].forEach((s) => { setState(s, failCount || why ? "bad" : "off"); $(s).dataset.tip = tipTxt; });
      return;
    }
    const d = h.drive || {};
    setState("#sd-drive", d.ok ? "ok" : d.mounted ? "warn" : "bad");
    $("#sd-drive").dataset.tip = d.ok ? `${t("tipDriveOk")} ${d.latency_ms} ms${d.free != null ? ` · ${R.gb(d.free)} GB free` : ""}` : d.mounted ? t("tipDriveSlow") : t("tipDriveOff");
    const c = h.comfy || {};
    setState("#sd-comfy", c.online ? (busy() ? "run" : "ok") : "bad");
    $("#sd-comfy").dataset.tip = c.online ? `${t("tipComfyOk")}${busy() ? ` · ${t("hudRender")}` : ""}` : t("tipComfyOff");
    const g = h.gpu || {};
    const dev = R.S.stats && R.S.stats.devices && R.S.stats.devices[0];
    const vram = dev && dev.vram_total ? pct(dev.vram_total - (dev.vram_free || 0), dev.vram_total) : 0;
    const gname = g.name || (dev && dev.type === "cuda" ? dev.name : "");
    const gvram = g.mem_total ? pct(g.mem_used, g.mem_total) : vram;
    setState("#sd-gpu", gname ? (gvram >= 92 ? "warn" : busy() ? "run" : "ok") : "bad");
    setText("#sd-gpu-name", gname ? (g.key && !["default", "CPU"].includes(g.key) ? g.key : shortGpu(gname) || "GPU") : "GPU");
    const vramTxt = g.mem_total ? ` · VRAM ${R.gb(g.mem_used)}/${R.gb(g.mem_total)} GB` : dev && dev.vram_total ? ` · VRAM ${R.gb(dev.vram_total - (dev.vram_free || 0))}/${R.gb(dev.vram_total)} GB` : "";
    $("#sd-gpu").dataset.tip = gname ? `${gname}${g.util != null ? ` · ${t("gpuLoadTip")} ${Math.round(g.util)}%` : ""}${vramTxt}${g.temp_c != null ? ` · ${Math.round(g.temp_c)}°C` : ""}${H.cu && H.cu.rate ? ` · ${H.cu.rate} CU/h` : ""}` : t("tipGpuNone");
    // RAM pressure: tell once per episode (the server already cleared ComfyUI's cache between jobs)
    if (h.pressure && h.pressure.ram && !H.pressureTold) { H.pressureTold = true; R.toast(t("memPressure"), true); }
    if (h.pressure && !h.pressure.ram) H.pressureTold = false;
  }
  document.addEventListener("rmb:conn", () => renderDots());
  document.addEventListener("rmb:gemini", (e) => { H.gm = e.detail.state; if (dashOn()) renderMatrix(); });

  // ------------------------------------------------------------------ live ticker (every 150 ms)
  const tk = { shown: 0, ips: 0, node: null, lastV: 0, lastT: 0, mode: "idle", jobT0: 0, jobId: null };
  document.addEventListener("rmb:progress", (e) => {
    const d = e.detail, now = performance.now();
    if (d.node !== tk.node || d.value < tk.lastV) { tk.node = d.node; tk.lastV = d.value; tk.lastT = now; return; }
    const dv = d.value - tk.lastV, dt = (now - tk.lastT) / 1000;
    if (dv > 0 && dt > 0.05) {
      const inst = dv / dt;
      tk.ips = tk.ips ? tk.ips * 0.6 + inst * 0.4 : inst;
      tk.lastV = d.value; tk.lastT = now;
    }
  });
  const tkEl = $("#ticker");
  function tickerFrame() {
    if (document.hidden) return;
    const now = performance.now();
    const run = runningJob(), save = savingJob();
    const io = (H.hud && H.hud.io) || {};
    const ioTotal = (io.read_bps || 0) + (io.write_bps || 0) + (io.net_rx_bps || 0) + (io.net_tx_bps || 0);
    let mode = "idle", icon = "⇅", val = "0.0", unit = "KB/s", extra = "";
    if (run && tk.ips > 0 && now - tk.lastT < 4000) {
      mode = "render";
      if (tk.jobId !== run.prompt_id) { tk.jobId = run.prompt_id; tk.jobT0 = (R.S.progress[run.prompt_id] || {}).t0 || now; }
      if (!tk.ipsShown) { tk.shown = tk.ips; tk.ipsShown = true; }   // until now "shown" held bytes/s
      tk.shown += (tk.ips - tk.shown) * 0.35;
      icon = "⚡"; val = tk.shown.toFixed(2); unit = "it/s"; extra = `· ${fmtClock((now - tk.jobT0) / 1000)}`;
    } else {
      if (!run) { tk.ips = 0; tk.jobId = null; }
      const target = ioTotal >= 8 * 1024 ? ioTotal : 0;
      if (tk.ipsShown) { tk.shown = target; tk.ipsShown = false; }   // until now "shown" held it/s
      tk.shown += (target - tk.shown) * 0.35;
      if (Math.abs(target - tk.shown) < 1) tk.shown = target;
      const [v, u] = fmtBytes(tk.shown); val = v.toFixed(1); unit = u;
      mode = save ? "save" : run ? "render" : target >= 50 * 1024 ? "io" : "idle";
      if (run && mode === "render") { extra = `· ${fmtClock((now - ((R.S.progress[run.prompt_id] || {}).t0 || now)) / 1000)}`; }
    }
    tk.mode = mode;
    setText("#tk-icon", icon); setText("#tk-val", val); setText("#tk-unit", unit); setText("#tk-extra", extra);
    const cls = `ticker ${mode === "idle" ? "idle" : "live"} m-${mode}${ioTotal >= 50 * 1024 ? " up-down" : ""}`;
    if (tkEl.className !== cls) tkEl.className = cls;
    tkEl.dataset.tip = mode === "render" ? `${t("hudRender")} · ${t("hudIo")}: ${fmtBytes(ioTotal).map((x, i) => (i ? x : x.toFixed(1))).join(" ")}`
      : mode === "save" ? `${t("hudSaving")} · ${t("hudIo")}` : `${mode === "idle" ? t("hudIdle") + " · " : ""}${t("hudIo")}`;
    // small dot on the tab you are not looking at while a song renders
    const rendering = !!(run || save);
    $$("#view-tabs [data-view]").forEach((b) => {
      const dot = rendering && !b.classList.contains("on");
      if (b.classList.contains("busy") !== dot) { b.classList.toggle("busy", dot); b.title = dot ? t("tabRendering") : ""; }
    });
    // CU badge ticks down with the live balance
    renderCuBadge();
  }
  setInterval(tickerFrame, 150);

  // ------------------------------------------------------------------ CU badge + popover
  const badge = $("#cu-badge"), pop = $("#cu-pop");
  let lastBadge = "";
  function renderCuBadge() {
    const c = H.cu;
    if (!c) return;
    if (c.enabled === false) { setText("#cu-val", "off"); badge.dataset.tip = t("cuOff"); return; }
    const b = liveBalance(); if (b == null) return;
    const txt = b.toFixed(2);
    if (txt !== lastBadge) { lastBadge = txt; setText("#cu-val", txt); }
    const lvl = b < 15 ? "crit" : b < 50 ? "low" : "ok";
    setText("#cu-rate", c.rate != null ? `~${c.rate}/hr` : "");
    if (b < 20 && !H.lowTold && c.rates) { H.lowTold = true; R.toast(`${t("cuLowToast")} ${txt} CU · ~${fmtHours(b / (c.rates.T4 || 1.2))} ${t("cuLeftT4")}`, true); }
    if (badge.dataset.level !== lvl) badge.dataset.level = lvl;
    badge.dataset.tip = `${t("cuLedger")} · ${c.rate != null ? `~${c.rate} CU/h ${t("cuRateTip")}${c.gpu_key ? ` (${c.gpu_key})` : ""}` : ""}${c.error ? ` · ${t("cuNoDrive")}` : ""}`;
    if (dashOn()) { setText("#d-cu", txt); }
  }
  function renderCuPop() {
    const c = H.cu; if (!c) return;
    setText("#cp-rate", c.rate != null ? `${c.rate} CU/h · ${c.gpu_key || "–"}` : "–");
    setText("#cp-session", c.session ? `${c.session.cu.toFixed(3)} CU` : "–");
    setText("#cp-path", c.path ? `${c.path}${c.error ? ` · ${c.error}` : ""}` : "");
  }
  function openPop(open) {
    pop.hidden = !open; badge.setAttribute("aria-expanded", String(open));
    if (open) { const b = liveBalance(); if (b != null) $("#cp-set").value = b.toFixed(2); loadCu(); setTimeout(() => $("#cp-set").focus(), 30); }
  }
  badge.addEventListener("click", (e) => { e.stopPropagation(); openPop(pop.hidden); });
  $("#cu-close").addEventListener("click", () => openPop(false));
  document.addEventListener("click", (e) => { if (!pop.hidden && !e.target.closest(".cu-wrap")) openPop(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pop.hidden) openPop(false); });
  async function cuPost(body, msg) {
    try {
      const r = await R.api("/api/cu", { method: "POST", body: JSON.stringify(body) });
      H.cu = r; H.cuAt = performance.now(); lastBadge = "";
      renderCuPop(); renderCuBadge(); if (dashOn()) renderDash();
      R.toast(`${msg} ${r.balance_saved.toFixed(2)} CU`);
    } catch (ex) { R.toast(ex.message, true); }
  }
  $("#cp-set-btn").addEventListener("click", () => {
    const v = parseFloat($("#cp-set").value);
    if (!isFinite(v) || v < 0) { $("#cp-set").focus(); return; }
    cuPost({ action: "set", balance: v }, t("cuSaved"));
  });
  $("#cp-set").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#cp-set-btn").click(); } });
  $("#cp-add").addEventListener("click", () => cuPost({ action: "add", amount: 200 }, t("cuAdded")));

  // ------------------------------------------------------------------ views
  const dashOn = () => !$("#dashboard").hidden;
  let dashTimer = null;
  function setView(v) {
    v = v === "dashboard" ? "dashboard" : "studio";
    $("#studio").hidden = v !== "studio"; $("#dashboard").hidden = v !== "dashboard";
    $$("#view-tabs [data-view]").forEach((b) => { const on = b.dataset.view === v; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    if (location.hash !== (v === "dashboard" ? "#dashboard" : "") && history.replaceState) history.replaceState(null, "", v === "dashboard" ? "#dashboard" : location.pathname + location.search);
    clearInterval(dashTimer); dashTimer = null;
    if (v === "dashboard") {
      window.scrollTo(0, 0);
      loadCu(); loadStats(); renderDash();
      let n = 0;
      dashTimer = setInterval(() => { if (document.hidden) return; loadStats(); if (++n % 4 === 0) loadCu(); }, 3000);
    }
  }
  R.setView = setView;
  $("#view-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) setView(b.dataset.view); });
  document.addEventListener("keydown", (e) => { if (e.altKey && e.key.toLowerCase() === "d") { e.preventDefault(); setView(dashOn() ? "studio" : "dashboard"); } });
  $("#db-adjust").addEventListener("click", (e) => { e.stopPropagation(); window.scrollTo(0, 0); openPop(true); });
  $("#db-topup").addEventListener("click", () => cuPost({ action: "add", amount: 200 }, t("cuAdded")));
  $("#dm-free").addEventListener("click", async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { await R.api("/api/free", { method: "POST", body: JSON.stringify({ unload: true }) }); R.toast(t("freed")); setTimeout(loadStats, 3000); }
    catch (ex) { R.toast(ex.message, true); }
    finally { setTimeout(() => { b.disabled = false; }, 3000); }
  });
  async function loadStats() {
    try { H.stats = await R.api("/api/stats"); R.S.stats = H.stats; } catch { /* keep */ }
    if (dashOn()) renderMatrix();
  }

  // ------------------------------------------------------------------ dashboard rendering
  function projectsSplit(c) {
    const p = (c && c.projects) || {};
    const music = (p[MUSIC] || {}).total_cu || 0, comfy = (p[COMFY] || {}).total_cu || 0;
    const other = Object.entries(p).filter(([k]) => k !== MUSIC && k !== COMFY).reduce((a, [, v]) => a + (v.total_cu || 0), 0);
    return { music, comfy, other };
  }
  function renderDash() {
    const c = H.cu;
    if (!c) return;
    if (c.enabled === false) { setText("#d-cu", "off"); setText("#d-cu-sub", t("cuOff")); return; }
    const b = liveBalance() ?? 0;
    setText("#d-cu", b.toFixed(2));
    const rates = c.rates || { T4: 1.2, L4: 1.8 };
    setText("#d-cu-sub", `${c.rate != null ? `${c.rate} CU/h · ${c.gpu_key || "–"}` : ""}${c.error ? ` · ${t("cuNoDrive")}` : ""}`);
    setText("#d-rw-t4", fmtHours(b / rates.T4)); setText("#d-rw-l4", fmtHours(b / rates.L4));
    setText("#d-rw-t4-rate", `${rates.T4} CU/h`); setText("#d-rw-l4-rate", `${rates.L4} CU/h`);
    const s = c.session || {};
    setText("#db-rate", c.rate != null ? `${c.rate} CU/h` : "–");
    setText("#db-session", s.cu != null ? `${s.cu.toFixed(3)} CU` : "–");
    setText("#db-min", c.rate != null ? `${(c.rate / 60).toFixed(3)} CU` : "–");
    setText("#db-gpu", c.gpu ? (shortGpu(c.gpu) === c.gpu_key ? c.gpu : `${c.gpu_key} · ${c.gpu}`) : c.gpu_key || "");
    setText("#db-hours", s.hours != null ? fmtHours(s.hours) : "–");
    setText("#db-left", c.rate ? fmtHours(b / c.rate) : "–");
    setText("#d-updated", c.updated_at ? `${t("updated")} ${new Date(c.updated_at * 1000).toLocaleTimeString()}` : "");
    drawPool(c, b); drawDonut(c); drawBars(c); renderMatrix();
  }

  function renderMatrix() {
    const h = H.hud || {}, st = H.stats || R.S.stats || {};
    const d = h.drive || {};
    setState("#dm-drive", d.ok ? "ok" : d.mounted ? "warn" : "bad");
    setText("#dm-drive-t", d.ok ? `${d.latency_ms} ms · ${d.free != null ? `${R.gb(d.free)} GB free` : ""}` : d.mounted ? t("tipDriveSlow") : t("tipDriveOff"));
    const c = h.comfy || {}, sys = st.system || {};
    setState("#dm-comfy", c.online ? (busy() ? "run" : "ok") : "bad");
    setText("#dm-comfy-t", c.online ? `${sys.comfyui_version ? `v${sys.comfyui_version}` : "online"}${busy() ? ` · ${t("hudRender")}` : ""}` : t("tipComfyOff"));
    const gmLabel = { none: "gmNoKey", checking: "gmChecking", online: "gmOnline", invalid: "gmInvalid", offline: "gmOffline" }[H.gm] || "gmNoKey";
    setState("#dm-gemini", H.gm); setText("#dm-gemini-t", t(gmLabel));
    const dev = st.devices && st.devices[0];
    const gname = (h.gpu && h.gpu.name) || (dev && dev.type === "cuda" ? dev.name : "");
    const g = st.gpu || (h.gpu || {});
    setState("#dm-gpu", gname ? (busy() ? "run" : "ok") : "bad");
    setText("#dm-gpu-t", gname ? `${shortGpu(gname)}${g.util != null ? ` · ${Math.round(g.util)}%` : ""}${g.temp_c != null ? ` · ${Math.round(g.temp_c)}°C` : ""}${H.cu && H.cu.rate ? ` · ${H.cu.rate} CU/h` : ""}` : t("tipGpuNone"));
    const bar = (id, frac, label) => {
      const el = $(id + "-bar"), w = `${(Math.max(0, Math.min(1, frac || 0)) * 100).toFixed(1)}%`;
      if (el.style.width !== w) el.style.width = w;
      el.parentElement.classList.toggle("warn", frac >= 0.75 && frac < 0.9); el.parentElement.classList.toggle("crit", frac >= 0.9);
      setText(id, label);
    };
    if (g.util != null) bar("#dm-gload", g.util / 100, `${Math.round(g.util)}%`); else bar("#dm-gload", 0, "–");
    if (g.mem_total) bar("#dm-vram", g.mem_used / g.mem_total, `${R.gb(g.mem_used)} / ${R.gb(g.mem_total)} GB`);
    else if (dev && dev.vram_total) { const u = dev.vram_total - (dev.vram_free || 0); bar("#dm-vram", u / dev.vram_total, `${R.gb(u)} / ${R.gb(dev.vram_total)} GB`); } else bar("#dm-vram", 0, "–");
    const hist = st.history || [];
    spark("#sp-gload", hist.map((x) => x[1])); spark("#sp-vram", hist.map((x) => x[2]));
    spark("#sp-ram", hist.map((x) => x[3])); spark("#sp-disk", hist.map((x) => x[4]));
    if (st.ram && st.ram.total) { const u = st.ram.total - st.ram.free; bar("#dm-ram", u / st.ram.total, `${R.gb(u)} / ${R.gb(st.ram.total)} GB`); } else bar("#dm-ram", 0, "–");
    if (st.disk && st.disk.total) bar("#dm-disk", st.disk.used / st.disk.total, `${R.gb(st.disk.free)} GB free`); else bar("#dm-disk", 0, "–");
    if (st.drive && st.drive.total) bar("#dm-gdrive", st.drive.used / st.drive.total, `${R.gb(st.drive.free)} GB free`); else bar("#dm-gdrive", 0, "–");
  }

  /** Tiny 0-100 % line (12 minutes of 5 s samples); gaps where a value is missing. */
  function spark(sel, data) {
    const svg = $(sel); if (!svg) return;
    const W = 120, Hh = 26, n = Math.max(2, data.length);
    let d = "", pen = false, last = null;
    data.forEach((v, i) => {
      if (v == null) { pen = false; return; }
      const x = (i * W) / (n - 1), y = Hh - 2 - (Math.max(0, Math.min(100, v)) / 100) * (Hh - 4);
      d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; pen = true; last = [x, y];
    });
    const html = d ? `<path d="${d}" class="sp-line" vector-effect="non-scaling-stroke"/>${last ? `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2" class="sp-dot"/>` : ""}`
      : `<line x1="0" x2="${W}" y1="${Hh - 2}" y2="${Hh - 2}" class="sp-empty" vector-effect="non-scaling-stroke"/>`;
    if (svg.innerHTML !== html) svg.innerHTML = html;
  }

  /** Two studios feeding one pool: lines pulse for the project that is running now. */
  function drawPool(c, bal) {
    const p = c.projects || {};
    const node = (name, x, cls) => {
      const info = p[name] || {}, active = !!info.active;
      const sub = info.total_cu != null ? `${info.total_cu.toFixed(2)} CU` : "–";
      const state = active ? t("cuActive") : info.last_seen ? t("cuIdle") : "–";
      return `<path class="pool-link ${cls}${active ? " live" : ""}" d="M${x < 210 ? x + 64 : x - 64} 110 C ${x < 210 ? 150 : 270} 110, ${x < 210 ? 160 : 260} 110, ${x < 210 ? 168 : 252} 110"/>
        <g class="pool-node ${cls}${active ? " live" : ""}" data-tip="${esc(name)} · ${esc(sub)} · ${esc(state)}">
          <rect x="${x - 64}" y="78" width="128" height="64" rx="16"/>
          <text x="${x}" y="102" class="pn-name">${esc(name)}</text>
          <text x="${x}" y="120" class="pn-cu">${esc(sub)}</text>
          <text x="${x}" y="135" class="pn-state">${active ? "● " : ""}${esc(state)}</text>
        </g>`;
    };
    $("#pool-svg").innerHTML = `${node(MUSIC, 70, "s-music")}${node(COMFY, 350, "s-comfy")}
      <g class="pool-core" data-tip="${esc(t("cuPool"))} · ${bal.toFixed(2)} CU">
        <circle cx="210" cy="110" r="44"/><circle cx="210" cy="110" r="52" class="pc-ring"/>
        <text x="210" y="112" class="pc-num">${bal >= 1000 ? bal.toFixed(0) : bal.toFixed(1)}</text>
        <text x="210" y="128" class="pc-lbl">CU</text>
        <text x="210" y="184" class="pc-lbl">${esc(t("cuPool"))}</text>
      </g>`;
  }

  function arc(cx, cy, r, a0, a1) {
    const p = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  }
  function drawDonut(c) {
    const { music, comfy, other } = projectsSplit(c);
    const parts = [[MUSIC, music, "s-music"], [COMFY, comfy, "s-comfy"]];
    if (other > 0) parts.push([t("other"), other, "s-other"]);
    const total = music + comfy + other;
    setText("#donut-total", total >= 100 ? total.toFixed(0) : total.toFixed(2));
    const R0 = 78, sw = 18;
    let html = `<circle cx="100" cy="100" r="${R0}" class="donut-track" style="stroke-width:${sw}"/>`;
    if (total > 0) {
      const live = parts.filter((x) => x[1] > 0);
      // round caps eat (sw/2) of arc at each end; leave a visible gap between segments
      const capA = (sw / 2 + 3) / R0;
      let a = -Math.PI / 2;
      live.forEach(([name, v, cls]) => {
        const span = (v / total) * Math.PI * 2;
        const pctTxt = `${((100 * v) / total).toFixed(1)}%`;
        const a0 = a + (live.length > 1 ? capA : 0), a1 = a + span - (live.length > 1 ? capA : 0);
        if (live.length === 1) html += `<circle cx="100" cy="100" r="${R0}" class="donut-seg ${cls}" style="stroke-width:${sw}" data-tip="${esc(name)} · ${v.toFixed(2)} CU · 100%"/>`;
        else if (a1 > a0) html += `<path d="${arc(100, 100, R0, a0, a1)}" class="donut-seg ${cls}" style="stroke-width:${sw}" data-tip="${esc(name)} · ${v.toFixed(2)} CU · ${pctTxt}"/>`;
        else html += `<path d="${arc(100, 100, R0, a + span / 2 - 0.001, a + span / 2)}" class="donut-seg ${cls}" style="stroke-width:${sw}" data-tip="${esc(name)} · ${v.toFixed(2)} CU · ${pctTxt}"/>`;
        a += span;
      });
    }
    $("#donut").innerHTML = html;
    $("#donut-legend").innerHTML = total > 0 ? parts.map(([name, v, cls]) =>
      `<li><i class="sw ${cls}"></i><span>${esc(name)}</span><b class="mono">${v.toFixed(2)} CU</b><small class="mono">${((100 * v) / total).toFixed(0)}%</small></li>`).join("")
      : `<li class="muted">${esc(t("cuNoData"))}</li>`;
  }

  function drawBars(c) {
    const days = c.daily || [];
    const W = 640, Hh = 240, padL = 40, padR = 8, padT = 22, padB = 34;
    const rows = days.map((d) => {
      const m = d[MUSIC] || 0, k = d[COMFY] || 0;
      const o = Object.entries(d).filter(([n]) => n !== "date" && n !== MUSIC && n !== COMFY).reduce((a, [, v]) => a + v, 0);
      return { date: d.date, m, k: k + o, total: m + k + o };
    });
    const max = Math.max(0.1, ...rows.map((r) => Math.max(r.m, r.k)));
    const step = niceStep(max), top = Math.ceil(max / step) * step;
    const y = (v) => padT + (Hh - padT - padB) * (1 - v / top);
    const gw = (W - padL - padR) / Math.max(1, rows.length), bw = Math.min(22, gw * 0.28), gap = 2;
    let html = "";
    for (let v = 0; v <= top + 1e-9; v += step) {
      html += `<line x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="grid${v === 0 ? " base" : ""}"/>
        <text x="${padL - 8}" y="${(y(v) + 4).toFixed(1)}" class="ax" text-anchor="end">${fmtNum(v)}</text>`;
    }
    const bar = (x, v, cls, label) => {
      if (v <= 0) return "";
      const y0 = y(0), y1 = Math.min(y(v), y0 - 2), r = Math.min(4, bw / 2, y0 - y1);
      return `<path class="bar-m ${cls}" aria-label="${esc(label)}" d="M${x} ${y0} V${(y1 + r).toFixed(1)} Q${x} ${y1.toFixed(1)} ${x + r} ${y1.toFixed(1)} H${x + bw - r} Q${x + bw} ${y1.toFixed(1)} ${x + bw} ${(y1 + r).toFixed(1)} V${y0} Z"/>`;
    };
    const lang = R.lang();
    const fmtDay = (iso) => { const d = new Date(iso + "T12:00:00"); return [d.toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { weekday: "short" }), `${d.getDate()}/${d.getMonth() + 1}`]; };
    let hits = "";
    rows.forEach((r, i) => {
      const cx = padL + gw * i + gw / 2;
      const [wd, dm] = fmtDay(r.date);
      const today = i === rows.length - 1;
      hits += `<rect class="hit" x="${(cx - gw / 2).toFixed(1)}" y="${padT}" width="${gw.toFixed(1)}" height="${Hh - padT - padB}" data-tip="${esc(`${wd} ${dm} · ${MUSIC} ${r.m.toFixed(2)} · ${COMFY} ${r.k.toFixed(2)} · ${t("total")} ${r.total.toFixed(2)} CU`)}"/>`;
      html += bar(cx - bw - gap / 2, r.m, "s-music", `${MUSIC} ${r.m.toFixed(2)} CU`);
      html += bar(cx + gap / 2, r.k, "s-comfy", `${COMFY} ${r.k.toFixed(2)} CU`);
      if (r.total > 0) html += `<text x="${cx}" y="${(y(Math.max(r.m, r.k)) - 7).toFixed(1)}" class="val" text-anchor="middle">${fmtNum(r.total)}</text>`;
      html += `<text x="${cx}" y="${Hh - padB + 15}" class="ax${today ? " today" : ""}" text-anchor="middle">${esc(wd)}</text>
        <text x="${cx}" y="${Hh - padB + 29}" class="ax sub" text-anchor="middle">${esc(dm)}</text>`;
    });
    $("#bars").innerHTML = html + hits;     // hover targets on top: a whole day column, bigger than the bars
    $("#bars-legend").innerHTML = `<li><i class="sw s-music"></i>${esc(MUSIC)}</li><li><i class="sw s-comfy"></i>${esc(COMFY)}</li>`;
    $("#bars-table").innerHTML = `<thead><tr><th>${esc(t("date"))}</th><th>${esc(MUSIC)}</th><th>${esc(COMFY)}</th><th>${esc(t("total"))}</th></tr></thead><tbody>` +
      rows.map((r) => `<tr><td>${esc(r.date)}</td><td class="mono">${r.m.toFixed(3)}</td><td class="mono">${r.k.toFixed(3)}</td><td class="mono">${r.total.toFixed(3)}</td></tr>`).join("") + "</tbody>";
  }
  function niceStep(max) {
    const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  const fmtNum = (v) => (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v === 0 ? "0" : v.toFixed(2));

  document.addEventListener("rmb:lang", () => { renderDots(); if (dashOn()) renderDash(); });
  setInterval(() => { if (dashOn() && !document.hidden && H.cu) { const b = liveBalance(); if (b != null) { const c = H.cu.rates || { T4: 1.2, L4: 1.8 }; setText("#d-rw-t4", fmtHours(b / c.T4)); setText("#d-rw-l4", fmtHours(b / c.L4)); } } }, 1000);

  // ------------------------------------------------------------------ boot
  pollHud(); loadCu();
  setInterval(() => { if (!document.hidden) loadCu(); }, 60000);
  setView(location.hash === "#dashboard" ? "dashboard" : "studio");
})();
