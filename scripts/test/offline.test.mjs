import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

const dist = new URL("../../apps/playground/dist/", import.meta.url);
const scope = "https://example.invalid/tools/";
const sha = (bytes, encoding) => createHash("sha256").update(bytes).digest(encoding);

test("offline manifest pins the app, Worker modules and Wasm, never project data", async () => {
  const manifest = JSON.parse(await readFile(new URL("offline-assets.json", dist), "utf8"));
  const assets = (await readdir(new URL("assets/", dist))).filter((name) =>
    /\.(js|css|wasm)$/u.test(name),
  );
  assert.deepEqual(
    manifest.map((row) => row.path),
    ["index.html", ...assets.sort().map((name) => "assets/" + name)],
  );
  assert.ok(assets.some((name) => name.startsWith("worker-entry-")));
  for (const name of ["tree-sitter-r", "web-tree-sitter", "elementary"])
    assert.ok(assets.includes(name + ".wasm"));
  for (const asset of manifest) {
    assert.equal(
      asset.integrity,
      "sha256-" + sha(await readFile(new URL(asset.path, dist)), "base64"),
    );
  }
});

test("service worker installs one version, serves offline and rejects a changed manifest", async (t) => {
  const manifest = await readFile(new URL("offline-assets.json", dist));
  const version = sha(manifest, "hex");
  const handlers = new Map();
  let downloads = 0;
  let activate = false;
  const previous = "nativr-playground:" + scope + ":old";
  const store = new Map([
    [previous, new Map()],
    ["unrelated", new Map()],
  ]);
  // Model only CacheStorage and the browser lifecycle. Run the shipped worker unchanged.
  const oldSelf = globalThis.self,
    oldCaches = globalThis.caches;
  t.after(() => {
    globalThis.self = oldSelf;
    globalThis.caches = oldCaches;
  });
  globalThis.self = {
    registration: { scope },
    location: { href: scope + "offline.js?build=" + version },
    addEventListener: (type, callback) => handlers.set(type, callback),
    clients: { claim: async () => {} },
    skipWaiting: async () => {
      activate = true;
    },
  };
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response(manifest));
  globalThis.caches = {
    keys: async () => [...store.keys()],
    delete: async (key) => store.delete(key),
    open: async (name) => {
      if (!store.has(name)) store.set(name, new Map());
      const cache = store.get(name);
      return {
        addAll: async (requests) => {
          downloads++;
          for (const request of requests) {
            assert.equal(request.mode, "same-origin");
            assert.ok(request.url.startsWith(scope));
            const bytes = await readFile(new URL(request.url.slice(scope.length), dist));
            assert.equal(request.integrity, "sha256-" + sha(bytes, "base64"));
            cache.set(request.url, bytes);
          }
        },
        match: async (key, options) => {
          if (key.headers?.has("Origin") && !options?.ignoreVary) return undefined;
          return cache.get(typeof key === "string" ? key : key.url);
        },
      };
    },
  };
  await import(new URL("offline.js", dist).href);
  function dispatch(type, path = "", headers = {}) {
    let result;
    handlers.get(type)({
      request: new Request(scope + path, { headers }),
      waitUntil(p) {
        result = p;
      },
      respondWith(p) {
        result = p;
      },
    });
    return result;
  }
  await dispatch("install");
  assert.ok(activate);
  assert.ok(store.has(previous));
  await dispatch("activate");
  assert.ok(!store.has(previous) && store.has("unrelated"));
  fetchMock.mock.mockImplementation(async () => {
    throw new Error("offline");
  });
  for (const key of ["", "index.html", "assets/elementary.wasm"]) {
    assert.deepEqual(
      await dispatch("fetch", key),
      await readFile(new URL(key || "index.html", dist)),
    );
  }
  const modulePath = JSON.parse(manifest).find((row) => row.path.endsWith(".js")).path;
  assert.deepEqual(
    await dispatch("fetch", modulePath, { Origin: new URL(scope).origin }),
    await readFile(new URL(modulePath, dist)),
  );
  assert.equal(dispatch("fetch", "private.nativr.json"), undefined);
  fetchMock.mock.mockImplementation(async () => new Response("[]"));
  await assert.rejects(dispatch("install"), /changed during install/);
  assert.equal(downloads, 1);
  assert.ok(await dispatch("fetch"));
});
