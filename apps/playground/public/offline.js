/* global self, URL, crypto, caches, Request, fetch, TextDecoder */
// Project files are selected by the user on each visit and never enter this cache.
const scope = self.registration.scope;
const build = new URL(self.location.href).searchParams.get("build");
const prefix = "nativr-playground:" + scope + ":";
const cacheName = prefix + build;

async function install() {
  const response = await fetch(new URL("offline-assets.json", scope), { cache: "no-store" });
  if (!response.ok) throw new Error("Missing offline manifest");
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("") !== build)
    throw new Error("Playground changed during install");
  const assets = JSON.parse(new TextDecoder().decode(bytes));
  const requests = assets.map(({ path, integrity }) => {
    const url = new URL(path, scope);
    if (!url.href.startsWith(scope) || !integrity) throw new Error("Invalid offline asset");
    return new Request(url, { integrity, cache: "reload", mode: "same-origin", redirect: "error" });
  });
  // addAll commits the entire version together. A failed install leaves the active version intact.
  const cache = await caches.open(cacheName);
  await cache.addAll(requests);
  await self.skipWaiting();
}

self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
      }
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  const path = request.url.slice(scope.length);
  if (path !== "" && path !== "index.html" && !path.startsWith("assets/")) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      // Only integrity-pinned static files enter this cache. A module request may send
      // Origin even though the same-origin install request omitted it (Vary: Origin).
      const found = await cache.match(path === "" ? scope + "index.html" : request, {
        ignoreVary: true,
      });
      return found ?? fetch(request);
    })(),
  );
});
