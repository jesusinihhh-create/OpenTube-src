/* OpenTube v10 server guard: shows a crash screen when the server stops answering and removes it by itself
   as soon as the site is back. Polls /api/health (the service worker never caches /api/). */
(() => {
  const URL_ = "/api/health", UP_MS = 15000, DOWN_MS = 3000, TIMEOUT = 5000;
  let down = false, fails = 0, tries = 0, since = 0, timer = 0, tick = 0, nextAt = 0, checking = false;
  const $$ = (s) => document.querySelector(s);
  const el = document.createElement("div");
  el.id = "otcrash"; el.setAttribute("popover", "manual"); el.setAttribute("role", "alertdialog"); el.setAttribute("aria-live", "assertive");
  el.innerHTML = `<div class="bx"><div class="ic"><img src="icon-512.png" alt=""></div><span class="code" id="ocCode">ERROR 503</span><h2 id="ocT">OpenTube is down</h2><p id="ocP">We lost the connection to the server. Don’t worry, this page will come back by itself as soon as it’s up again.</p><div class="st"><div><span><span class="dot"></span><span id="ocS">Reconnecting…</span></span><b id="ocN">attempt 0</b></div><div><span>Down for</span><b id="ocD">0s</b></div><div><span>Next try in</span><b id="ocR">–</b></div></div><div class="bar"><i id="ocB"></i></div><button id="ocBtn">Retry now</button><div class="hint" id="ocH">Tip: you can keep this tab open.</div></div>`;
  document.body.appendChild(el);
  const set = (id, t) => { const n = $$(id); if (n) n.textContent = t; };
  const fmt = (s) => (s < 60 ? s + "s" : Math.floor(s / 60) + "m " + (s % 60) + "s");

  async function ping() {
    const c = new AbortController(), t = setTimeout(() => c.abort(), TIMEOUT);
    try {
      const r = await fetch(URL_ + "?t=" + Date.now(), { cache: "no-store", signal: c.signal });
      let j = {}; try { j = await r.json(); } catch (e) {}
      if (r.ok && window.otDb) window.otDb(!!j.dbFull, j.dbPct);
      return { ok: r.ok, code: r.status };
    } catch (e) { return { ok: false, code: 0 }; } finally { clearTimeout(t); }
  }

  function srvDot(ok) {
    const s = $$("#otsrv"); if (!s) return;
    s.classList.toggle("bad", !ok); s.lastChild.textContent = ok ? " Server online" : " Server offline";
  }

  function showDown(code) {
    if (!down) { down = true; since = Date.now(); tries = 0; el.classList.remove("ok"); }
    try { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); } catch (e) {}
    const off = !navigator.onLine;
    set("#ocCode", off ? "NO INTERNET" : "ERROR " + (code >= 500 ? code : 503));
    set("#ocT", off ? "You’re offline" : "OpenTube is down");
    set("#ocP", off ? "Your device lost its internet connection. We’ll reconnect the moment it’s back." : "We lost the connection to the server. Don’t worry, this page will come back by itself as soon as it’s up again.");
    set("#ocS", "Reconnecting…");
    el.classList.add("on"); try { el.hidePopover(); el.showPopover(); } catch (e) {} srvDot(false);
    clearInterval(tick); tick = setInterval(paint, 250); paint();
  }

  function paint() {
    set("#ocN", "attempt " + tries);
    set("#ocD", fmt(Math.floor((Date.now() - since) / 1000)));
    const left = Math.max(0, nextAt - Date.now());
    set("#ocR", checking ? "now…" : Math.ceil(left / 1000) + "s");
    const b = $$("#ocB"); if (b) b.style.width = (checking ? 100 : Math.max(0, 100 - (left / DOWN_MS) * 100)) + "%";
  }

  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cols = ["#ff4b52", "#ffb84d", "#2dd4bf", "#7f77dd", "#fff"];
    for (let i = 0; i < 36; i++) {
      const c = document.createElement("i"); c.className = "otconf";
      c.style.left = Math.random() * 100 + "vw"; c.style.background = cols[i % cols.length];
      c.style.animationDelay = Math.random() * 0.5 + "s"; c.style.animationDuration = 1.4 + Math.random() * 1.2 + "s";
      document.body.appendChild(c); setTimeout(() => c.remove(), 3400);
    }
  }

  function showUp() {
    if (!down) return;
    down = false; clearInterval(tick); srvDot(true);
    el.classList.add("ok");
    set("#ocCode", "BACK ONLINE"); set("#ocT", "We’re back!"); set("#ocP", "The server is answering again. Loading fresh data…");
    set("#ocS", "Connected"); set("#ocR", "–"); const b = $$("#ocB"); if (b) b.style.width = "100%";
    confetti();
    setTimeout(() => {
      el.classList.remove("on");
      try { if (typeof route === "function") route(); } catch (e) {}
      try { if (typeof toast === "function") toast("Back online ✓"); } catch (e) {}
    }, 1500);
  }

  async function check(now) {
    if (checking) return;
    checking = true; clearTimeout(timer);
    if (down) { tries++; paint(); }
    const r = await ping();
    checking = false;
    if (r.ok) { fails = 0; showUp(); srvDot(true); }
    else { fails++; if (fails >= 2 || down || now === "force") showDown(r.code); }
    const wait = down ? DOWN_MS : fails ? 1500 : UP_MS;
    nextAt = Date.now() + wait; timer = setTimeout(check, wait);
  }

  /* any failed /api call makes us check right away instead of waiting for the next poll */
  const of = window.fetch.bind(window);
  window.fetch = (...a) => {
    const u = String((a[0] && a[0].url) || a[0] || "");
    const watch = u.includes("/api/") && !u.includes("/api/health");
    return of(...a).then((r) => { if (watch && r.status >= 502 && r.status <= 504 && !down) setTimeout(() => check(), 200); return r; },
      (e) => { if (watch && e && e.name !== "AbortError" && !down) setTimeout(() => check(), 200); throw e; });
  };

  $$("#ocBtn").onclick = () => check("force");
  addEventListener("offline", () => showDown(0));
  addEventListener("online", () => check());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  window.otGuard = { check, simulate: () => showDown(503) };
  nextAt = Date.now() + 2000; timer = setTimeout(check, 2000);
})();
