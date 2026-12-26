// The build inserts CACHE and FILES. No third-party requests, data APIs or private pages are cached.
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("ognjiste-public-") && name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || request.headers.has("authorization"))
    return;
  if (request.mode === "navigate") {
    if (
      !["/", "/planine", "/grad-i-sela", "/ostala-sela", "/o-nama", "/galerija", "/aktivnosti", "/privatnost"].includes(
        url.pathname,
      )
    )
      return;
    event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match("/")));
    return;
  }
  if (FILES.includes(url.pathname) && !url.search) {
    event.respondWith(
      caches
        .open(CACHE)
        .then(async (cache) => (await cache.match(url.pathname, { ignoreVary: true })) || fetch(request)),
    );
    return;
  }
  if (request.destination === "image" && url.pathname.startsWith("/assets/") && !url.search) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        let response;
        try {
          response = await fetch(request);
        } catch {
          const base = url.pathname.match(/^(.+)-\d+-[\w-]+\.webp$/)?.[1];
          const fallback = base && FILES.find((name) => name.startsWith(base + "-480-"));
          if (fallback) return cache.match(fallback, { ignoreVary: true });
          return Response.error();
        }
        if (response.ok && response.headers.get("content-type")?.startsWith("image/")) {
          await cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      })(),
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { title, body } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, icon: "/icon-192.png" }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/aktivnosti#kalendar"));
});
