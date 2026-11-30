const CACHE_VERSION = "fast-absensi-pro-v1-0-0-25-04-97";
const STATIC_ASSETS = [
  "/manifest.json?v=1.0.0.25.04.97",
  "/fast-absensi-pro-mfr-192.png?v=1.0.0.25.04.97",
  "/fast-absensi-pro-mfr-512.png?v=1.0.0.25.04.97",
  "/Logo%20Absensi%20Cepat%20Emas-Pink.png?v=1.0.0.25.04.97"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => Promise.resolve());
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Jangan pernah meng-cache request lintas origin atau endpoint API/data
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) {
    return;
  }

  // Untuk navigasi halaman dan dokumen, selalu ambil terbaru dari jaringan dulu
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      fetch(request).catch(() => caches.match(request))
    );
    return;
  }

  // Untuk aset statis / ikon, ambil terbaru lalu simpan ke cache versi baru
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
