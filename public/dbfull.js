/* OpenTube v10 storage guard: when the database is full (or too busy) uploads are blocked and an error screen says so.
   It reads dbFull from /api/health and /api/config, and from a 507 / DB_FULL answer to an upload. */
(() => {
  const MSG = "You can't upload any more videos. The databases are full and no more can be added.";
  let full = false, pct = null, shown = false;
  const $$ = (s) => document.querySelector(s);
  const el = document.createElement("div");
  el.id = "otfull"; el.setAttribute("role", "alertdialog"); el.setAttribute("popover", "manual");
  el.innerHTML = `<div class="bx"><div class="dbic" aria-hidden="true"><i></i><i></i><i></i><b>!</b></div><span class="code">ERROR 507 · STORAGE FULL</span><h2>Error!</h2><p>${MSG}</p><div class="meter"><i id="ofM"></i></div><div class="mt" id="ofT">Storage 100% full</div><div class="row end" style="justify-content:center"><button id="ofRetry">Try again</button><button class="up" id="ofOk">Got it</button></div><div class="hint">Videos can still be watched. Uploads will open again as soon as there is free space.</div></div>`;
  document.body.appendChild(el);

  const top = (n) => { try { n.hidePopover(); n.showPopover(); } catch (e) {} };
  function banner() {
    let b = $$("#otfullbar");
    if (!full) { if (b) b.remove(); return; }
    if (b) return;
    const h = $$("header"); if (!h) return;
    h.insertAdjacentHTML("afterend", '<div id="otfullbar" role="status"><b>⚠ Uploads are paused.</b> The databases are full and no more videos can be added. <a id="otfullmore">Details</a></div>');
    $$("#otfullmore").onclick = open;
  }
  function open() {
    try { const m = $$("#m"); if (m && m.open) m.close(); } catch (e) {}
    shown = true; el.classList.add("on"); top(el);
    const p = pct == null ? 100 : pct;
    $$("#ofM").style.width = p + "%"; $$("#ofT").textContent = "Storage " + p + "% full";
  }
  function close() { shown = false; el.classList.remove("on"); }

  /* called by guard.js on every health check, and by the fetch watcher below */
  window.otDb = (isFull, p) => {
    pct = typeof p === "number" ? p : pct;
    window.otDbInfo = { full: !!isFull, pct };
    if (isFull === full) { if (full) banner(); return; }
    full = !!isFull; banner();
    document.documentElement.dataset.dbfull = full ? "1" : "";
    if (!full) { close(); try { if (typeof toast === "function") toast("Uploads are open again ✓"); } catch (e) {} }
  };

  /* any 507 / DB_FULL answer (an upload that just failed) opens the error screen */
  const of = window.fetch.bind(window);
  window.fetch = (...a) => of(...a).then((r) => {
    try {
      if (r.status === 507) r.clone().json().then((j) => { if (j && j.code === "DB_FULL") { window.otDb(true); open(); } }).catch(() => {});
      else if (/\/api\/config(\?|$)/.test(String((a[0] && a[0].url) || a[0] || ""))) r.clone().json().then((j) => { if (j && j.dbFull) window.otDb(true, j.dbPct); }).catch(() => {});
    } catch (e) {}
    return r;
  });

  /* block every way of opening the upload form while storage is full */
  document.addEventListener("click", (e) => {
    if (!full) return;
    if (e.target.closest("#upb,[data-up],[data-gm-upload],#cu")) { e.preventDefault(); e.stopImmediatePropagation(); open(); }
  }, true);
  const orig = window.uploadModal;
  if (typeof orig === "function") window.uploadModal = function () { if (full) return open(); return orig.apply(this, arguments); };

  $$("#ofOk").onclick = close;
  el.addEventListener("click", (e) => { if (e.target === el) close(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && shown) close(); });
  $$("#ofRetry").onclick = async () => {
    const b = $$("#ofRetry"); b.disabled = true; b.textContent = "Checking…";
    try { const r = await fetch("/api/health?t=" + Date.now(), { cache: "no-store" }), j = await r.json(); window.otDb(!!j.dbFull, j.dbPct); if (j.dbFull) toast("Still full. No more videos can be added."); }
    catch (e) {} finally { b.disabled = false; b.textContent = "Try again"; }
  };
})();
