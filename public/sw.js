const CACHE_VERSION = "fast-absensi-mfr-v8";
const STATIC_ASSETS = [
  "/manifest.json?v=8",
  "/Logo%20Absensi%20Cepat%20Emas-Pink.png?v=8"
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
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api")) {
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
