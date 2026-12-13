/* OpenTube v10 tools: a smarter upload form (drop zone, file check, thumbnail frame picker, progress bar with cancel,
   premiere presets, counters, remembered choices, draft) plus site-wide helpers (drop a video anywhere to upload,
   recent searches, page titles, skip link). Everything here is optional: remove the script tag to turn it off. */
(() => {
  const $$ = (s, r = document) => r.querySelector(s);
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const mb = (n) => (n / 1048576 >= 10 ? Math.round(n / 1048576) : (n / 1048576).toFixed(1)) + " MB";
  const clock = (s) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const maxMb = () => (typeof cfg !== "undefined" && cfg && cfg.maxMb) || 50;
  const rootEl = document.documentElement;

  /* ================= upload with real progress (XHR) ================= */
  let xhrNow = null, uploading = false;
  const beforeUnload = (e) => { if (uploading) { e.preventDefault(); e.returnValue = ""; } };
  addEventListener("beforeunload", beforeUnload);

  function progUI() {
    let p = $$("#otup");
    if (p) return p;
    const host = $$("#msg"); if (!host) return null;
    host.insertAdjacentHTML("beforebegin", '<div id="otup"><div class="top"><b id="otupP">0%</b><span id="otupI">Starting…</span><button type="button" id="otupX">Cancel</button></div><div class="bar"><i id="otupB"></i></div></div>');
    $$("#otupX").onclick = () => { if (xhrNow) xhrNow.abort(); };
    return $$("#otup");
  }
  function xhrUpload(url, init) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(), t0 = Date.now();
      xhrNow = x; uploading = true; progUI();
      x.open("POST", url);
      const h = init.headers || {};
      Object.keys(h).forEach((k) => x.setRequestHeader(k, h[k]));
      x.upload.onprogress = (e) => {
        if (!e.lengthComputable) return;
        const pct = Math.round((e.loaded / e.total) * 100), sec = Math.max(0.5, (Date.now() - t0) / 1000), rate = e.loaded / sec, left = (e.total - e.loaded) / Math.max(1, rate);
        const P = $$("#otupP"), B = $$("#otupB"), I = $$("#otupI");
        if (P) P.textContent = pct + "%"; if (B) B.style.width = pct + "%";
        if (I) I.textContent = mb(e.loaded) + " of " + mb(e.total) + " · " + mb(rate) + "/s" + (pct < 100 ? " · about " + clock(left) + " left" : " · saving…");
      };
      const done = () => { uploading = false; xhrNow = null; const p = $$("#otup"); if (p) p.remove(); };
      x.onload = () => { done(); resolve(new Response(x.responseText, { status: x.status || 500, headers: { "Content-Type": x.getResponseHeader("Content-Type") || "application/json" } })); };
      x.onerror = () => { done(); reject(new TypeError("Network error")); };
      x.onabort = () => { done(); reject(new DOMException("Upload cancelled", "AbortError")); };
      x.send(init.body);
    });
  }
  const of = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = String((input && input.url) || input || "");
    if (init && init.method === "POST" && init.body instanceof FormData && /\/api\/videos(\?|$)/.test(url)) return xhrUpload(url, init);
    return of(input, init);
  };

  /* ================= thumbnail frame: reuse the page's own probe() ================= */
  const st = { t: null, vid: null, short: false };
  const origProbe = window.probe;
  if (typeof origProbe === "function") window.probe = async (file) => {
    const p = await origProbe(file);
    try {
      if (st.t != null && st.vid && st.vid.readyState >= 2) {
        const v = st.vid, short = v.videoHeight / v.videoWidth >= 1.25 && v.duration <= 180;
        const c = document.createElement("canvas"); c.width = short ? 270 : 480; c.height = short ? 480 : 270;
        c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
        p.thumb = c.toDataURL("image/jpeg", 0.7);
      }
    } catch (e) {}
    return p;
  };

  /* ================= upload form enhancer ================= */
  const stamp = (d) => { const z = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "T" + z(d.getHours()) + ":" + z(d.getMinutes()); };

  function enhance() {
    const f = $$("#f"), go = $$("#go");
    if (!f || !go || f.dataset.ot) return;
    f.dataset.ot = "1"; st.t = null; st.vid = null;
    const lab = f.closest("label");

    /* drop zone */
    const dz = document.createElement("div");
    dz.className = "otdz"; dz.tabIndex = 0;
    dz.innerHTML = `<div class="big">🎬</div><b>Drop a video here</b><div class="meta">or click to choose · MP4, WebM or MOV · up to ${maxMb()} MB</div><div id="otinfo" hidden></div>`;
    if (lab) { lab.style.display = "none"; lab.insertAdjacentElement("beforebegin", dz); }
    const pick = () => f.click();
    dz.onclick = (e) => { if (!e.target.closest("#otinfo")) pick(); };
    dz.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } };
    ["dragenter", "dragover"].forEach((n) => dz.addEventListener(n, (e) => { e.preventDefault(); dz.classList.add("over"); }));
    ["dragleave", "drop"].forEach((n) => dz.addEventListener(n, () => dz.classList.remove("over")));
    dz.addEventListener("drop", (e) => { e.preventDefault(); const fl = e.dataTransfer && e.dataTransfer.files; if (fl && fl[0]) { f.files = fl; f.dispatchEvent(new Event("change", { bubbles: true })); } });

    /* file check + preview + frame picker */
    f.addEventListener("change", () => {
      const file = f.files[0], box = $$("#otinfo"); if (!box) return;
      if (st.vid && st.vid.src) URL.revokeObjectURL(st.vid.src);
      st.t = null; st.vid = null;
      setTimeout(() => { try { upT && upT(); } catch (e) {} }, 0);
      if (!file) { box.hidden = true; return; }
      const url = URL.createObjectURL(file), limit = maxMb() * 1048576, pct = Math.min(100, Math.round((file.size / limit) * 100)), over = file.size > limit;
      const info = window.otDbInfo || {}, near = typeof info.pct === "number" && info.pct >= 90 && !info.full;
      box.hidden = false;
      box.innerHTML = `<div class="nm"></div><video muted playsinline preload="metadata" controls></video><div class="row2"><span id="otdet">Reading file…</span></div><div class="lim ${over ? "bad" : pct > 80 ? "warn" : ""}"><i style="width:${pct}%"></i></div><div class="meta">${mb(file.size)} of the ${maxMb()} MB limit${over ? ' · <b class="danger">too big, choose a smaller file</b>' : ""}</div>${near ? `<div class="otwarn">Storage is ${info.pct}% full. Only a little space is left.</div>` : ""}<label class="otfr" hidden>Thumbnail frame <b id="otft">0:00</b><input type="range" id="otfr" min="0" max="1" step="0.1" value="0"></label>`;
      $$(".nm", box).textContent = file.name;
      const v = $$("video", box); st.vid = v; v.src = url;
      v.onloadedmetadata = () => {
        const d = v.duration || 0, short = v.videoHeight / v.videoWidth >= 1.25 && d <= 180;
        $$("#otdet").innerHTML = `${clock(d)} · ${v.videoWidth}×${v.videoHeight} · <b>${short ? "Will be listed as a Short" : "Regular video"}</b>`;
        const r = $$("#otfr"), fr = $$(".otfr", box);
        if (r && d > 1) { r.max = d.toFixed(1); r.value = Math.min(1, d / 2).toFixed(1); fr.hidden = false; v.currentTime = +r.value; r.oninput = () => { st.t = +r.value; $$("#otft").textContent = clock(+r.value); v.currentTime = +r.value; }; $$("#otft").textContent = clock(+r.value); }
      };
      v.onerror = () => { const x = $$("#otdet"); if (x) x.textContent = "This browser can’t preview this file, but it may still upload."; };
    });

    /* counters */
    const counter = (id, max) => { const i = $$(id); if (!i) return; const c = document.createElement("div"); c.className = "otcnt"; i.insertAdjacentElement("afterend", c); const up = () => { c.textContent = i.value.length + " / " + max; c.classList.toggle("warn", i.value.length > max * 0.9); }; i.addEventListener("input", up); up(); return up; };
    const upT = counter("#t", 100), upD = counter("#d", 5000);

    /* remembered choices + draft */
    const prefs = get("ot_up_prefs", {}), draft = get("ot_up_draft", null);
    ["vis", "aud", "cat"].forEach((k) => {
      const s = $$("#" + k); if (!s) return;
      if (prefs[k] && !(k === "cat" && typeof uploadCategory !== "undefined" && uploadCategory) && [...s.options].some((o) => o.value === prefs[k])) s.value = prefs[k];
      s.addEventListener("change", () => { prefs[k] = s.value; put("ot_up_prefs", prefs); });
    });
    const t = $$("#t"), d = $$("#d");
    if (draft && !t.value && !d.value && (draft.t || draft.d)) {
      t.value = draft.t || ""; d.value = draft.d || ""; upT && upT(); upD && upD();
      const n = document.createElement("div"); n.className = "meta otdraft"; n.innerHTML = 'Draft restored. <a>Clear</a>';
      dz.insertAdjacentElement("beforebegin", n); $$("a", n).onclick = () => { t.value = d.value = ""; put("ot_up_draft", null); n.remove(); upT && upT(); upD && upD(); };
    }
    const save = () => put("ot_up_draft", t.value || d.value ? { t: t.value, d: d.value } : null);
    t.addEventListener("input", save); d.addEventListener("input", save);
    go.addEventListener("click", () => setTimeout(() => { if (!$$("#msg") || !/error|wrong|over|choose|failed|full|cancel/i.test($$("#msg").textContent)) put("ot_up_draft", null); }, 50));

    /* premiere presets */
    const pr = $$("#premiereAt");
    if (pr) {
      const row = document.createElement("div"); row.className = "otpre";
      row.innerHTML = '<button type="button" data-h="1">In 1 hour</button><button type="button" data-d="0">Tonight 8 pm</button><button type="button" data-d="1">Tomorrow 8 pm</button><button type="button" data-clr>Clear</button>';
      pr.closest("label").insertAdjacentElement("afterend", row);
      row.onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        const n = new Date();
        if (b.dataset.clr !== undefined) pr.value = "";
        else if (b.dataset.h) pr.value = stamp(new Date(n.getTime() + 3600e3));
        else { const x = new Date(n.getFullYear(), n.getMonth(), n.getDate() + +b.dataset.d, 20, 0); if (x <= n) x.setDate(x.getDate() + 1); pr.value = stamp(x); }
      };
    }

    /* Ctrl/Cmd + Enter publishes */
    const m = $$("#m"); if (m) m.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !go.disabled) go.click(); });
  }

  const M_ = $$("#m");
  if (M_) {
    new MutationObserver(() => { if ($$("#f") && $$("#go")) enhance(); else if (st.vid) { try { if (st.vid.src) URL.revokeObjectURL(st.vid.src); } catch (e) {} st.vid = null; st.t = null; } }).observe(M_, { childList: true, subtree: true });
  }

  /* ================= site-wide: drop a video anywhere ================= */
  let dragN = 0;
  const ov = document.createElement("div");
  ov.id = "otdrop"; ov.innerHTML = '<div><div class="big">⬆️</div><h2>Drop to upload</h2><p>Release the video to start a new upload</p></div>';
  document.body.appendChild(ov);
  const hasFile = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files");
  addEventListener("dragenter", (e) => { if (!hasFile(e) || $$("#otdz, .otdz.over")) return; dragN++; ov.classList.add("on"); });
  addEventListener("dragover", (e) => { if (hasFile(e)) e.preventDefault(); });
  addEventListener("dragleave", () => { dragN = Math.max(0, dragN - 1); if (!dragN) ov.classList.remove("on"); });
  addEventListener("drop", (e) => {
    dragN = 0; ov.classList.remove("on");
    if (!hasFile(e) || e.target.closest && e.target.closest(".otdz")) return;
    e.preventDefault();
    const file = [...e.dataTransfer.files].find((x) => x.type.startsWith("video/"));
    if (!file) return typeof toast === "function" && toast("That isn’t a video file.");
    if (rootEl.dataset.kids) return typeof toast === "function" && toast("Uploads are off in Kids mode.");
    if (rootEl.dataset.dbfull === "1") { const b = $$("#upb"); if (b) b.click(); return; }
    if (typeof me !== "undefined" && !me) { typeof toast === "function" && toast("Create a channel first to upload."); return typeof accountModal === "function" && accountModal(); }
    const open = typeof uploadModal === "function" ? uploadModal : null; if (!open) return;
    open();
    setTimeout(() => { const f = $$("#f"); if (f) { const dt = new DataTransfer(); dt.items.add(file); f.files = dt.files; f.dispatchEvent(new Event("change", { bubbles: true })); } }, 60);
  });

  /* ================= site-wide: recent searches ================= */
  const q = $$("#q");
  if (q) {
    const dl = document.createElement("datalist"); dl.id = "otrecent"; document.body.appendChild(dl); q.setAttribute("list", "otrecent");
    const paint = () => { dl.innerHTML = ""; get("ot_recent", []).forEach((s) => { const o = document.createElement("option"); o.value = s; dl.appendChild(o); }); };
    const add = () => { const v = q.value.trim(); if (v.length < 2) return; const l = [v, ...get("ot_recent", []).filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 8); put("ot_recent", l); paint(); };
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") add(); });
    const sb = $$("#sb"); if (sb) sb.addEventListener("click", add); paint();
  }

  /* ================= site-wide: page titles + skip link ================= */
  const NAMES = { home: "", shorts: "Shorts", trending: "Trending", gaming: "Gaming", studio: "Studio", premieres: "Premieres", subs: "Subscriptions", channels: "Channels", playlists: "Playlists", saved: "Watch later", live: "Live", liked: "Liked videos", history: "History", admin: "Admin panel", settings: "Settings", help: "Help", search: "Search" };
  const BASE = "OpenTube";
  function title() {
    const r = (location.hash.slice(1) || "home").split("-")[0], h1 = $$("#view h1");
    let t = NAMES[r];
    if ((r === "watch" || r === "channel" || r === "playlist") && h1 && h1.textContent.trim()) t = h1.textContent.trim().slice(0, 70);
    document.title = t ? t + " · " + BASE : BASE + " — free video, made by everyone";
  }
  addEventListener("hashchange", () => { setTimeout(title, 150); setTimeout(title, 900); });
  const view = $$("#view"); if (view) new MutationObserver(() => { clearTimeout(title.t); title.t = setTimeout(title, 200); }).observe(view, { childList: true });
  title();

  const main = $$("main"); if (main && !main.id) main.id = "otmain";
  if (main) { document.body.insertAdjacentHTML("afterbegin", `<a class="otskip" href="#${main.id}" onclick="event.preventDefault();document.getElementById('${main.id}').scrollIntoView();document.getElementById('${main.id}').tabIndex=-1;document.getElementById('${main.id}').focus()">Skip to content</a>`); }
})();
