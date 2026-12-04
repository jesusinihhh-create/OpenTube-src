/* OpenTube v10 brand layer: splash screen, welcome banner on Home, sidebar card, footer, scroll progress bar
   and back-to-top button. Uses globals from the earlier scripts (go, $). Safe to remove: nothing depends on it. */
(() => {
  const root = document.documentElement, store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
  const nav2 = (h) => { if (typeof go === "function") go(h); else location.hash = h; };
  const route = () => (location.hash.slice(1) || "home").split("-")[0];

  /* ---------- splash (once per browser session) ---------- */
  let seen = null; try { seen = sessionStorage.getItem("ot_splash"); } catch (e) {}
  if (!seen && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const s = document.createElement("div");
    s.id = "otsplash";
    s.innerHTML = '<div class="box"><img src="icon-512.png" alt=""><h1>Open<b>Tube</b></h1><p>Free video, made by everyone</p><div class="ld"></div></div>';
    document.body.appendChild(s);
    const done = () => { s.classList.add("out"); setTimeout(() => s.remove(), 700); try { sessionStorage.setItem("ot_splash", "1"); } catch (e) {} };
    const t0 = Date.now(), fin = () => setTimeout(done, Math.max(0, 1400 - (Date.now() - t0)));
    document.readyState === "complete" ? fin() : addEventListener("load", fin, { once: true });
    setTimeout(done, 4000);
    s.onclick = done;
  }

  /* ---------- scroll progress bar + back to top ---------- */
  const bar = document.createElement("div"); bar.id = "otbar"; document.body.appendChild(bar);
  const top = document.createElement("button"); top.id = "ottop"; top.setAttribute("aria-label", "Back to top"); top.textContent = "↑";
  top.onclick = () => scrollTo({ top: 0, behavior: "smooth" }); document.body.appendChild(top);
  const onScroll = () => {
    const h = root.scrollHeight - innerHeight, y = scrollY;
    bar.style.width = (h > 0 ? Math.min(100, (y / h) * 100) : 0) + "%";
    top.classList.toggle("on", y > 600);
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ---------- welcome banner on Home ---------- */
  const hello = () => { const h = new Date().getHours(); return h < 5 ? "Hey, night owl" : h < 12 ? "Good morning" : h < 19 ? "Good afternoon" : "Good evening"; };
  function banner() {
    const main = $("main"), chips = $("#chips"), has = $("#otwel");
    const want = route() === "home" && !store("ot_wel_off") && !root.dataset.kids;
    if (!want) { if (has) has.remove(); return; }
    if (has || !main || !chips) return;
    chips.insertAdjacentHTML("beforebegin", `<section class="otwel" id="otwel"><button class="x" aria-label="Hide" title="Hide">✕</button><img src="icon-512.png" alt=""><div class="tx"><h2>${hello()}, welcome to OpenTube</h2><p>Ad-free videos, Shorts, premieres and live streams. Pick up where you left off or find something new.</p><div class="cta"><button class="first" data-w="trending">🔥 Trending</button><button data-w="shorts">⚡ Shorts</button><button data-w="live">🔴 Live now</button><button data-w="premieres">🎬 Premieres</button></div><div class="otperks"><span>🚫 No ads</span><span>🔒 No tracking</span><span>🎮 Gaming</span><span>📚 Playlists</span></div><div class="ottip" id="ottip"></div></div></section>`);
    tips();
    $("#otwel").onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("x")) { store("ot_wel_off", "1"); $("#otwel").remove(); } else if (b.dataset.w) nav2(b.dataset.w);
    };
  }

  const TIPS = ["Tip: press / to jump to the search box.", "Tip: press Ctrl + K to open the command palette.", "Tip: press ? to see every keyboard shortcut.", "Tip: turn on Kids mode in Settings for family-safe viewing.", "Tip: Shorts are portrait videos up to 3 minutes.", "Tip: use Watch later to save videos for later.", "Tip: change the look in Appearance, with colors and neon."];
  let tipI = Math.floor(Math.random() * TIPS.length), tipT = 0;
  function tips() {
    clearInterval(tipT); const n = $("#ottip"); if (!n) return;
    const show = () => { const t = $("#ottip"); if (!t) return clearInterval(tipT); t.style.opacity = 0; setTimeout(() => { t.textContent = TIPS[tipI++ % TIPS.length]; t.style.opacity = 1; }, 300); };
    n.textContent = TIPS[tipI++ % TIPS.length]; tipT = setInterval(show, 6000);
  }

  /* ---------- install as an app ---------- */
  let ip = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ip = e; document.querySelectorAll(".otinst").forEach((b) => b.classList.add("on")); });
  addEventListener("appinstalled", () => { ip = null; document.querySelectorAll(".otinst").forEach((b) => b.classList.remove("on")); });

  /* ---------- sidebar brand card + footer ---------- */
  function chrome() {
    const nav = $("nav"), main = $("main");
    if (nav && !$("#otcard")) nav.insertAdjacentHTML("beforeend", '<div class="otcard" id="otcard"><img src="icon-192.png" alt=""><b>OpenTube</b><span class="meta">Ad-free and open. Your videos, your community.</span><a data-ot="help">Learn more</a><a class="otinst" data-ot="install">Install app</a><div class="sm" id="otsm" hidden><i></i></div><div class="sl" id="otsl" hidden></div></div>');
    if (main && !$("#otfoot")) main.insertAdjacentHTML("beforeend", '<footer id="otfoot"><div class="br"><img src="icon-192.png" alt="">OpenTube</div><span>Free video, made by everyone · v10</span><span class="otsrv" id="otsrv"><i></i> Server online</span><nav aria-label="Footer"><a data-ot="home">Home</a><a data-ot="trending">Trending</a><a data-ot="shorts">Shorts</a><a data-ot="help">Help</a><a data-ot="settings">Settings</a><a data-ot="keys">Shortcuts</a><a data-ot="share">Share site</a><a data-ot="top">Back to top</a></nav></footer>');
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-ot]"); if (!a) return;
    e.preventDefault();
    if (a.dataset.ot === "keys") { try { showKeys(); } catch (x) {} return; }
    if (a.dataset.ot === "share") { const d = { title: "OpenTube", text: "Free video, made by everyone", url: location.origin }; (navigator.share ? navigator.share(d) : navigator.clipboard.writeText(d.url).then(() => typeof toast === "function" && toast("Site link copied"))).catch(() => {}); return; }
    if (a.dataset.ot === "install") { if (ip) { ip.prompt(); ip = null; a.classList.remove("on"); } return; }
    a.dataset.ot === "top" ? scrollTo({ top: 0, behavior: "smooth" }) : nav2(a.dataset.ot);
  });

  const prevDb = window.otDb;
  window.otDb = (f, p) => { if (prevDb) prevDb(f, p); const m = $("#otsm"), l = $("#otsl"); if (m && l && typeof p === "number") { m.hidden = l.hidden = false; m.firstChild.style.width = p + "%"; l.textContent = "Storage " + p + "% used"; } };
  const refresh = () => { chrome(); banner(); onScroll(); };
  addEventListener("hashchange", () => setTimeout(refresh, 60));
  new MutationObserver(() => { clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 120); }).observe($("#view") || document.body, { childList: true });
  refresh();
})();
