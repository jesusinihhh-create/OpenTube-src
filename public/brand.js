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
  const hello = () => { const h = new Date().getHours(); return h < 5 ? "Still up?" : h < 12 ? "Good morning" : h < 19 ? "Good afternoon" : "Good evening"; };
  function banner() {
    const main = $("main"), chips = $("#chips"), has = $("#otwel");
    const want = route() === "home" && !store("ot_wel_off") && !root.dataset.kids;
    if (!want) { if (has) has.remove(); return; }
    if (has || !main || !chips) return;
    chips.insertAdjacentHTML("beforebegin", `<section class="otwel" id="otwel"><button class="x" aria-label="Hide" title="Hide">✕</button><img src="icon-512.png" alt=""><div class="tx"><h2>${hello()}, welcome to OpenTube</h2><p>Ad-free videos, Shorts, premieres and live streams. Pick up where you left off or find something new.</p><div class="cta"><button class="first" data-w="trending">🔥 Trending</button><button data-w="shorts">⚡ Shorts</button><button data-w="live">🔴 Live now</button><button data-w="premieres">🎬 Premieres</button></div><div class="otperks"><span>🚫 No ads</span><span>🔒 No tracking</span><span>🎮 Gaming</span><span>📚 Playlists</span></div></div></section>`);
    $("#otwel").onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("x")) { store("ot_wel_off", "1"); $("#otwel").remove(); } else if (b.dataset.w) nav2(b.dataset.w);
    };
  }

  /* ---------- sidebar brand card + footer ---------- */
  function chrome() {
    const nav = $("nav"), main = $("main");
    if (nav && !$("#otcard")) nav.insertAdjacentHTML("beforeend", '<div class="otcard" id="otcard"><img src="icon-192.png" alt=""><b>OpenTube</b><span class="meta">Ad-free and open. Your videos, your community.</span><a data-ot="help">Learn more</a></div>');
    if (main && !$("#otfoot")) main.insertAdjacentHTML("beforeend", '<footer id="otfoot"><div class="br"><img src="icon-192.png" alt="">OpenTube</div><span>Free video, made by everyone · v10</span><nav aria-label="Footer"><a data-ot="home">Home</a><a data-ot="trending">Trending</a><a data-ot="shorts">Shorts</a><a data-ot="help">Help</a><a data-ot="settings">Settings</a><a data-ot="top">Back to top</a></nav></footer>');
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-ot]"); if (!a) return;
    e.preventDefault();
    a.dataset.ot === "top" ? scrollTo({ top: 0, behavior: "smooth" }) : nav2(a.dataset.ot);
  });

  const refresh = () => { chrome(); banner(); onScroll(); };
  addEventListener("hashchange", () => setTimeout(refresh, 60));
  new MutationObserver(() => { clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 120); }).observe($("#view") || document.body, { childList: true });
  refresh();
})();
