// Starting R with a slow or broken connection, in plain words. The build puts this file inside the page (build/build_app.py).
window.RLab = (() => {
  const NOT_SAVED = "This isn't saved on this device yet. Connect to the internet, then press Try again.";
  const ENGINE_MB = 18, MINUTE = 60000, HEARTS = 40;
  const saved = () => !!(navigator.serviceWorker && navigator.serviceWorker.controller);   // the saved copy answers on this page
  let moved = Date.now();
  const tick = () => { moved = Date.now(); };
  const full = (u) => new URL(u, location.href).href;

  // One file, read piece by piece: a slow download goes on; one that stands still for a minute is given up.
  async function bytes(url, each, limit = MINUTE, how = {}) {
    const stop = new AbortController(); let timer = 0;
    const wait = () => { tick(); clearTimeout(timer); timer = setTimeout(() => stop.abort(), limit); };
    wait();
    try {
      const r = await fetch(url, { ...how, signal: stop.signal });
      if (!r.ok) throw new Error(url + ": " + r.status);
      const parts = [], from = r.body.getReader(); let n = 0;
      for (;;) { const { done, value } = await from.read(); if (done) break; n += value.length; parts.push(value); if (each) each(n); wait(); }
      return new Uint8Array(await new Blob(parts).arrayBuffer());
    } finally { clearTimeout(timer); tick(); }
  }
  // R's one large file goes first, so that the page can tell slow from stopped; R is then given these bytes, so that nothing
  // is downloaded twice. Not needed once the app's saved copy has the file.
  let own = "";
  async function engine(url, say) {
    if (own) return;
    try { if (window.caches && await caches.match(full(url))) return; } catch (e) { /* no store: fetch it */ }
    let last = -1;
    const data = await bytes(url, (n) => { const mb = Math.floor(n / 1e6); if (mb !== last) { last = mb; if (say) say(Math.min(mb, ENGINE_MB), ENGINE_MB); } });
    const here = JSON.stringify(URL.createObjectURL(new Blob([data], { type: "application/wasm" })));
    own = URL.createObjectURL(new Blob([`{ const get = self.fetch; self.fetch = (u, o) => /R\\.wasm$/.test(u && u.url || u) ? get(${here}) : get(u, o); } `
      + `importScripts(${JSON.stringify(full(url).replace("R.wasm", "webr-worker.js"))});`], { type: "text/javascript" }));
    const Plain = window.Worker;
    window.Worker = class extends Plain { constructor(u, o) { super(/webr-worker\.js$/.test(u) ? own : u, o); } };
  }
  const response = async (url) => new Response(await bytes(url));

  // Does the server answer now? ?time goes past the saved copy, so this asks the internet itself.
  async function alive() {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    try { return (await fetch("files.js?time=1", { cache: "no-store", signal: stop.signal })).ok; } catch (e) { return false; } finally { clearTimeout(t); }
  }
  // Until done(): if nothing has moved for a minute and the server doesn't answer either, call stuck() once.
  function watch(done, stuck) {
    let whole = true; if (window.caches) caches.match(full("site/saved")).then((r) => { whole = !!r; }, () => {});      // Aria puts this mark when all of R is saved: without it, R with no internet would wait for a file that can't come
    let seen = Date.now(), hearts = 0, asking = false, told = false; tick();
    const t = setInterval(async () => {
      const now = Date.now(); if (now - seen > 10000) tick(); seen = now;       // the computer slept, or the page was in the background
      if (done()) { clearInterval(t); calm(); return; }
      const still = now - moved, limit = saved() && whole ? 3 * MINUTE : navigator.onLine === false ? 15000 : MINUTE;
      if (told || asking) return;
      if (still > limit) { told = true; stuck(); return; }
      if (still > 30000 && hearts < HEARTS) { asking = true; if (await alive()) { hearts += 1; tick(); } asking = false; }
    }, 1000);
    return { stop: () => clearInterval(t) };
  }
  const calm = () => { const b = document.getElementById("rlab-trouble"); if (b && !b.dataset.stay) { b.remove(); window.removeEventListener("online", again); } };
  async function again() {
    const b = document.getElementById("rlab-trouble"); if (!b) return;
    const p = b.querySelector("p"), k = b.querySelector("button"); k.disabled = true; p.textContent = "Trying again…";
    if (saved() || await alive()) { location.reload(); return; }
    p.textContent = "Still no connection. " + NOT_SAVED; k.disabled = false; k.focus();
  }
  // stay: R itself runs but a file is missing, so the message stays; otherwise it goes when R is ready after all
  function trouble(stay) {
    const now = document.getElementById("rlab-trouble"); if (now) { if (stay) now.dataset.stay = "1"; return; }
    if (!document.body) return;
    const b = document.createElement("div"); b.id = "rlab-trouble"; b.setAttribute("role", "alert"); if (stay) b.dataset.stay = "1";
    b.innerHTML = "<p></p><button type=\"button\">Try again</button>"; b.querySelector("p").textContent = NOT_SAVED;
    b.querySelector("button").onclick = again; document.body.appendChild(b);
    window.addEventListener("online", again);
  }

  // Bring a result into view, only if most of it is off the screen. Never moves the keyboard focus.
  function bring(el, top = 0) {
    const r = el.getBoundingClientRect(), h = window.innerHeight, room = h - top; if (!r.height) return;
    const seen = Math.min(r.bottom, h) - Math.max(r.top, top);
    if (seen >= Math.min(r.height, room * 0.6) - 1) return;
    const by = r.height + 16 <= room && r.top > top ? r.bottom - h + 8 : r.top - top - 8;
    window.scrollBy({ top: by, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  // A chart in words, from the code that drew it: "Chart from R 1.4: histogram, x axis: Room rate (euros a night)".
  const KINDS = [["hist", "histogram"], ["boxplot", "box plot"], ["barplot", "bar chart"], ["pie", "pie chart"], ["curve", "curve"], ["plot", "plot"]];
  function chart(code, from) {
    const c = String(code).replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|#.*$/gm, "$1");
    const kind = KINDS.find(([f]) => new RegExp("(^|[^\\w.])" + f + "\\s*\\(").test(c));
    const word = (a) => { const m = new RegExp("\\b" + a + "\\s*=\\s*(?:\"([^\"]+)\"|'([^']+)')").exec(c); return m ? m[1] || m[2] : ""; };
    const bits = [kind && kind[1], word("main") && "title: " + word("main"), word("xlab") && "x axis: " + word("xlab"), word("ylab") && "y axis: " + word("ylab")].filter(Boolean);
    return "Chart from " + from + (bits.length ? ": " + bits.join(", ") : "");
  }
  return { full, bytes, engine, response, watch, trouble, bring, chart, tick };
})();
