importScripts("files.js?da3a3c44209d721a");
const { V, need, more } = self.QUIZ_FILES, SCOPE = self.registration.scope, AT = new URL(SCOPE).pathname, BOX = "r-quiz-files " + AT, MINE = "r-quiz-page " + AT + " ", PAGE = MINE + V, OWN = {"index.html": "7b97eb355984993c", "files.js": "da3a3c44209d721a", "editor.js": "cdd9f2752b14ac25", "rlab.js": "0fbcca6fd7c86985", "keep.js": "d2c2eaa10c3eb177"};
const LIST = new Map([...need, ...more].map((f) => [f[0], f[1]])), SENT = new Map(need.filter((f) => f[3]).map((f) => [f[3], f[1]]));
const RULE = `default-src 'none'; script-src ${SCOPE} 'unsafe-eval' 'wasm-unsafe-eval' blob:; worker-src ${SCOPE} blob:; connect-src ${SCOPE} blob: data:`;
const hex = async (b) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join("");
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(PAGE);
  try {
    for (const [n, h] of Object.entries(OWN)) {
      let r, b, how = /^(index\.html|files\.js)$/.test(n) ? ["no-cache", "reload"] : ["default", "reload"];
      for (const cache of how) {
        r = await fetch(SCOPE + n + "?" + h, { cache });
        b = await r.arrayBuffer();
        if (r.ok && await hex(b) === h) break;
      }
      if (!r.ok || await hex(b) !== h) throw new Error(n + " is of another version");
      await c.put(SCOPE + n, new Response(b, { headers: { "Content-Type": n.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8" } }));
    }
  } catch (x) {
    await caches.delete(PAGE);
    throw x;
  }
  const box = await caches.open(BOX);
  for (const [n, h, , as = n] of need) {
    const at = SCOPE + n + "?" + h;
    if (await box.match(at)) continue;
    let r, b;
    for (const cache of ["default", "reload"]) {
      r = await fetch(SCOPE + as + "?" + h, { cache });
      b = await r.arrayBuffer();
      if (r.ok && await hex(b) === h) break;
    }
    if (!r.ok || await hex(b) !== h) {
      await caches.delete(PAGE);
      throw new Error(n + " is of another version");
    }
    await box.put(at, new Response(b, { headers: { "Content-Type": r.headers.get("Content-Type") || "application/octet-stream" } }));
  }
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(MINE) && k !== PAGE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("message", (e) => {
  if (e.data === "claim") e.waitUntil(self.clients.claim());
});
async function answer(req, name) {
  if (name === "" || OWN[name]) return await (await caches.open(PAGE)).match(SCOPE + (name || "index.html")) || fetch(req);
  const h = LIST.get(name), c = await caches.open(BOX), hit = h && await c.match(SCOPE + name + "?" + h) || await c.match(SCOPE + name, { ignoreSearch: true });
  if (!hit) return h || req.mode === "navigate" ? fetch(req).catch(() => new Response("", { status: 404, statusText: "Not saved on this device" })) : new Response("", { status: 404, statusText: "Not part of this page" });
  const head = new Headers(hit.headers);
  if (/\.m?js$/.test(name)) head.set("Content-Security-Policy", RULE);
  if (req.method === "HEAD") {
    head.set("Content-Length", String((await hit.blob()).size));
    return new Response(null, { headers: head });
  }
  return new Response(hit.body, { headers: head });
}
self.addEventListener("fetch", (e) => {
  const at = new URL(e.request.url), name = at.href.startsWith(SCOPE) ? at.pathname.slice(new URL(SCOPE).pathname.length) : null;
  if (name === null) return e.respondWith(new Response("", { status: 404, statusText: "Outside this page" }));
  if (at.search.length > 1 && (LIST.get(name) || SENT.get(name)) === at.search.slice(1) && e.request.destination === "") return;
  if (["GET", "HEAD"].includes(e.request.method) && name !== "sw.js") e.respondWith(answer(e.request, name));
});
