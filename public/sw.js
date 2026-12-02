const CACHE_NAME = "fast-absensi-mfr-v2";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Remove legacy caches created by older app versions.
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("fast-absensi-mfr-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never serve API responses from Cache Storage. Attendance records,
  // employee data, PINs, login responses and private metadata must be fresh.
  if (
    url.pathname.startsWith("/api/") ||
    request.credentials === "include" ||
    request.cache === "no-store"
  ) {
    event.respondWith(fetch(request));
    return;
  }

  // Static same-origin assets may fall back to cache while offline.
  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      return Response.error();
    })
  );
});
