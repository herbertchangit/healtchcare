// Only a public, self-contained offline document belongs in Cache Storage.
const cacheName = "carefolio-offline-v1";
const offline = "/offline.html";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(offline, {
        cache: "reload",
        credentials: "omit",
        redirect: "error",
      });
      if (
        !response.ok ||
        !(await response.clone().text()).includes("carefolio-offline")
      ) {
        throw new Error("Missing offline document");
      }
      await (await caches.open(cacheName)).put(offline, response);
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("carefolio-offline-") && key !== cacheName)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  const url = new URL(req.url);
  if (
    url.origin !== self.location.origin ||
    /^\/(api|uploads)(\/|$)/i.test(url.pathname)
  )
    return;
  event.respondWith(
    fetch(req).catch(async () => {
      const cached = await (await caches.open(cacheName)).match(offline);
      return cached || Response.error();
    }),
  );
});
