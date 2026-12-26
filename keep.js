// Quiz mode's saved copy, and the one sign that says whether this laptop is ready. The page is a folder of its own: it asks its own address and nothing else.
// files.js lists what R needs (need) and what only makes it handier, R's help pages (more), each with its size and checksum, and the name it is sent under if that is another. The page saves every file under its
// checksum, so a break in the internet costs one file and never a mix of two versions; sw.js answers from there. Nothing here knows of a course or of Hey Aria.
window.Quiz = (() => {
  const { V, need, more } = window.QUIZ_FILES, AT = new URL("./", location.href).pathname, BOX = "r-quiz-files " + AT, PAGE = "r-quiz-page " + AT + " " + V;
  const full = (u) => new URL(u, document.baseURI).href, key = ([p, h]) => full(p) + "?" + h, sleep = (ms) => new Promise((y) => setTimeout(y, ms));
  const TYPES = { js: "text/javascript", mjs: "text/javascript", wasm: "application/wasm", woff2: "font/woff2", svg: "image/svg+xml", json: "application/json" }, type = (n) => TYPES[n.split(".").pop()] || "application/octet-stream";
  let saved = false, running = false, alone = false, whole = false, before = null;      // alone: this browser keeps no copy, or has no room for one: the page holds R itself (whole); before: a copy was there when the page opened
  const has = new Map(), HELD = {};      // has: what R needs, as it arrives; HELD: the same as addresses for R, when alone
  const show = (text, cls) => { const s = document.getElementById("sign"); if (s.textContent !== text) s.textContent = text; s.className = cls; };
  const sign = () => { if (running && saved) show("Ready for the quiz", "yes"); else if (running && alone) show("Ready. Keep this page open.", "yes"); else if (saved || whole) show("", ""); };
  const hex = async (b) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join("");
  const odd = new Set();      // did not come, or came broken: asked for again past the browser's own cache, which may have kept the refusal
  const kept = async (job) => { try { return await job(); } catch (e) { throw Object.assign(new Error("not kept: " + (e && e.message)), { store: true }); } };      // whatever name a browser gives it
  async function one(c, f, each) {
    let b = has.get(f[0]); if (!b) {
      b = await RLab.bytes((f[3] || f[0]) + "?" + f[1], each, 25000, odd.has(f[0]) ? { cache: "reload" } : {});
      if (b.length !== f[2] || (window.crypto && crypto.subtle && await hex(b) !== f[1])) throw Object.assign(new Error(f[0] + " did not arrive whole"), { broken: true });
      if (need.includes(f)) has.set(f[0], b); }
    if (c) await kept(() => c.put(key(f), new Response(b, { headers: { "Content-Type": type(f[0]) } }))); }
  // The page itself is kept by its worker (sw.js), which takes a new version only whole
  async function worker() {
    const S = navigator.serviceWorker, no = (m, slow) => Object.assign(new Error("the page's worker: " + m), { worker: true, slow }), t = Date.now(); let r;
    try { r = await Promise.race([S.register("sw.js", { updateViaCache: "none" }), sleep(20000).then(() => { throw no("late", true); })]); } catch (e) { throw e.worker ? e : no(e.message); }
    if (!r) throw no("refused");
    for (; !(S.controller && S.controller.scriptURL === full("sw.js")); await sleep(300)) {
      if (Date.now() - t > 20000) throw no("late", true); if (!r.installing && !r.waiting && !r.active) throw no("could not be kept");
      if (r.active && !r.installing && !r.waiting) r.active.postMessage("claim"); } }      // a new version takes over from an old one
  async function save(files, tell) {
    let c = null, left;
    if (alone) { for (const f of files) if (!has.has(f[0])) try { const r = await caches.match(key(f)); if (r) has.set(f[0], new Uint8Array(await r.arrayBuffer())); } catch (e) { /* then it is fetched */ } left = files.filter((f) => !has.has(f[0])); }
    else { c = await kept(() => caches.open(BOX)); const had = new Set((await kept(() => c.keys())).map((r) => r.url)); left = files.filter((f) => !had.has(key(f))); }
    if (files === need && before === null) before = !left.length;
    const all = files.reduce((n, f) => n + f[2], 0);
    let have = all - left.reduce((n, f) => n + f[2], 0), why = null; const part = new Map(), now = () => tell(Math.min(1, (have + [...part.values()].reduce((a, b) => a + b, 0)) / all));
    now(); const lane = async () => { for (let f; !why && (f = left.shift());) try { await one(c, f, (n) => { part.set(f, n); now(); }); part.delete(f); have += f[2]; now(); } catch (e) { if (!e.store) odd.add(f[0]); why = e; } };
    await Promise.all([lane(), lane(), lane(), lane()]); if (why) throw why; }
  const asks = async (u) => { try { const r = await fetch(u, { cache: "no-store", ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(15000) } : {}) }); return r.ok ? await r.text() : ""; } catch (e) { return e.name === "TimeoutError" ? "" : null; } };      // null: no internet; "": the server does not answer as it should
  // Alone: R's worker gets what the page holds, under the same names. So nothing comes twice, and nothing R needs is still on its way when the sign says Ready
  const at = (n) => HELD[n] || "./" + n;
  function engine() {
    if (!whole || !has.size) return;
    for (const [n, b] of has) if (n.startsWith("webr/")) HELD[n] = URL.createObjectURL(new Blob([b], { type: type(n) })); has.clear();
    const own = URL.createObjectURL(new Blob([`{ const HELD = ${JSON.stringify(HELD)}, HERE = ${JSON.stringify(full("./"))}, held = (u) => { u = String((u && u.url) || u); return u.startsWith(HERE) ? HELD[u.slice(HERE.length).split(/[?#]/)[0]] : ""; };
      const get = self.fetch, open = XMLHttpRequest.prototype.open, take = self.importScripts;
      self.fetch = (u, o) => { const b = held(u); return b ? get(b) : get(u, o); };
      XMLHttpRequest.prototype.open = function (how, u, ...more) { const b = held(u); return open.call(this, b ? "GET" : how, b || u, ...more); };
      self.importScripts = (...all) => take(...all.map((u) => held(u) || u)); }
      importScripts(${JSON.stringify(full("webr/webr-worker.js"))});`], { type: "text/javascript" }));
    const Plain = window.Worker; window.Worker = class extends Plain { constructor(u, o) { super(/webr-worker\.js$/.test(u) ? own : u, o); } }; }
  // ?mean: the pages that R looks through, fetched side by side, and kept. False: they are not here and can't come, and R says so for that line only
  const PAGES = more.filter(([f]) => /\/help\./.test(f));
  async function help(deep) {      // deep: ??mean looks through all there is
    const files = deep ? more : PAGES;
    if (!alone) try { await save(files, () => {}); return true; } catch (e) { console.warn(e); if (!e.store) return false; }
    try { await Promise.all(files.map((f) => RLab.bytes(f[0], null, 25000, { cache: "force-cache" }).catch(() => RLab.bytes(f[0], null, 25000, { cache: "reload" })))); return true; } catch (e) { return false; } }      // R then finds them in the browser's own cache
  // All that R needs is on this device, or the sign says what is missing. It never waits in silence: with no internet it says so at once, and goes on by itself when it is back
  let going = null; function ready() { clearTimeout(late); return going || (going = get().finally(() => { going = null; })); }      // Restart R while it is coming: still one download
  async function get() {
    if (saved || whole) return; let broken = 0, tried = 0;
    alone = !(window.isSecureContext && navigator.serviceWorker && window.caches && window.crypto && crypto.subtle);
    const pct = (x) => show(`Getting ready: ${Math.floor(100 * x)}%. Keep this page open.`, "");
    for (;;) {
      try { await save(need, pct); if (!alone) await worker(); break; }
      catch (e) { console.warn(e);
        if (e.store) { alone = true; continue; }      // no copy: the page goes on with what it has
        if (e.worker) { if (e.slow || ++tried > 1) alone = true; else await sleep(1500); continue; }      // R itself has all come
        const now = await asks("sw.js");
        if (now && e.broken && ++broken > 1 && !now.includes(document.querySelector('script[src^="files.js"]').getAttribute("src"))) { show("A newer version is there. Opening it.", ""); await sleep(1500); location.reload(); return new Promise(() => {}); }
        if (now === null) show("Not ready: this page is not saved in full, and I can't reach the internet. Connect, and it goes on by itself.", "no");
        else if (e.broken) show("Not ready: a file did not arrive whole. I am asking for it again.", "no");
        else show("Getting ready: slow just now. It goes on by itself. Keep this page open.", "");
        await Promise.race([sleep(Math.min(60000, 4000 * 2 ** Math.max(0, broken - 1)) + 3000 * Math.random()), new Promise((y) => addEventListener("online", y, { once: true }))]); } }      // not a whole class at the same moment
    if (alone) { whole = true; sign(); return; }
    has.clear(); saved = true; sign(); if (navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(() => {}); }
  // After that: R's help pages, quietly, but only in a browser that has kept R since an earlier opening. An exam window starts from empty each time: 11 MB for
  // nothing; there a help page comes when R asks for it. And files of an earlier version go, once this one is whole
  async function rest() {
    if (!saved) return;
    try { if (before) await save(more, () => {}); const now = new Set([...need, ...more].map(key)), c = await caches.open(BOX), there = await c.keys(), w = await navigator.serviceWorker.getRegistration();
      if (!w || w.installing || w.waiting || !(await caches.has(PAGE))) return;      // a newer version is on its way: its files stay
      for (const r of there) if (!now.has(r.url)) await c.delete(r); } catch (e) { /* the next time this page opens */ } }
  // R is started from the saved copy, so it is quick; one that does not start is said, not waited for
  let late = 0;
  function starting() { running = false; clearTimeout(late); sign(); late = setTimeout(stuck, 90000); }
  function started() { running = true; clearTimeout(late); const b = document.getElementById("again"); if (b) b.hidden = true; sign(); rest(); }
  function stuck() { clearTimeout(late); if (running) return; show("Not ready: R did not start.", "no"); document.getElementById("again").hidden = false; }
  return { ready, engine, at, help, starting, started, stuck, get alone() { return alone; } };
})();
