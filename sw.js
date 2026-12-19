const CACHE_PREFIX = "pallxxx-";
const FALLBACK_CACHE = "pallxxx-runtime";
const CORE_ASSETS = [
  "/",
  "/styles.css",
  "/config.js",
  "/app.js",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/assets/logo.png",
  "/assets/icon.png",
  "/assets/icon-192.png",
  "/assets/favicon-32.png",
  "/assets/fonts/onest-latin.woff2",
  "/404.html"
];

let activeCacheName = FALLBACK_CACHE;

async function resolveCacheName() {
  try {
    const res = await fetch("/api/version", { cache: "no-store" });
    if (res.ok) {
      const info = await res.json();
      if (info && typeof info.cacheName === "string" && info.cacheName.startsWith(CACHE_PREFIX)) {
        activeCacheName = info.cacheName;
        return activeCacheName;
      }
      if (info && info.commit) {
        activeCacheName = `${CACHE_PREFIX}${String(info.commit).slice(0, 12)}`;
        return activeCacheName;
      }
    }
  } catch {
    /* offline or API unavailable */
  }
  return activeCacheName;
}

async function cleanupOldCaches(keepName) {
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((k) => k.startsWith(CACHE_PREFIX) && k !== keepName)
      .map((k) => caches.delete(k))
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const name = await resolveCacheName();
      const cache = await caches.open(name);
      await Promise.allSettled(CORE_ASSETS.map((url) => cache.add(url)));
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const name = await resolveCacheName();
      await cleanupOldCaches(name);
      await self.clients.claim();
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clients) {
        client.postMessage({ type: "SW_UPDATED", cacheName: name });
      }
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (data.type === "SYNC_VERSION") {
    event.waitUntil(
      (async () => {
        const name = await resolveCacheName();
        await cleanupOldCaches(name);
      })()
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/admin") ||
    url.pathname === "/sw.js"
  ) {
    return;
  }

  // Fonts are immutable -> cache-first
  if (url.pathname.startsWith("/assets/fonts/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(activeCacheName).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Images, icons, banners -> stale-while-revalidate (no permanent stale logo!)
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname === "/favicon.ico" ||
    /\.(png|jpe?g|webp|svg|ico)$/i.test(url.pathname)
  ) {
    event.respondWith(
      caches.open(activeCacheName).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => null);
        return cached || (await networkPromise) || Response.error();
      })
    );
    return;
  }

  // HTML, JS, CSS, manifest -> network-first with cache fallback
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(activeCacheName).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("/")))
  );
});
