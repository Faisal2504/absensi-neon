export interface ServerSyncState {
  active_url: string;
  admin_url: string;
  deploy_version: string;
  updated_at: string;
  status: string;
}

const STORAGE_VERSION_KEY = 'absensi_global_deploy_version';
const STORAGE_URL_KEY = 'absensi_global_active_url';

// Daftar endpoint kandidat yang dipindai otomatis oleh Smart Fast Recovery
const CANDIDATE_ENDPOINTS = [
  '/api/version',
  'https://absensi-neon.pages.dev/api/version',
];

/**
 * Menghapus permanen seluruh cache browser, Service Worker, dan URL lama
 * di semua perangkat (HP Android/iOS, Windows, Tablet)
 */
export async function purgeOldUrlAndCachePermanently(
  newVersion?: string,
  newUrl?: string
): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    // 1. Hapus semua Service Worker lama
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }

    // 2. Hapus seluruh Cache Storage (aset HTML/JS/CSS lama)
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map((name) => caches.delete(name)));
    }

    // 3. Bersihkan kunci URL/cache lama di localStorage & sessionStorage (pertahankan token auth valid)
    const keysToKeep = ['absensi_auth_token', 'karyawan_session'];
    Object.keys(localStorage).forEach((key) => {
      if (!keysToKeep.includes(key)) {
        localStorage.removeItem(key);
      }
    });
    sessionStorage.clear();

    // 4. Simpan versi & URL global terbaru agar semua device sinkron
    if (newVersion) localStorage.setItem(STORAGE_VERSION_KEY, newVersion);
    if (newUrl) localStorage.setItem(STORAGE_URL_KEY, newUrl);
  } catch (err) {
    console.warn('[SmartRecovery] Pembersihan cache parsial:', err);
  }
}

/**
 * Memindai server tercepat & terbaru secara paralel (Public Multi-Device Sync)
 */
export async function scanAndSyncLatestServer(
  forceHardReload = false
): Promise<ServerSyncState | null> {
  if (typeof window === 'undefined') return null;

  const extraUrl = localStorage.getItem(STORAGE_URL_KEY);
  const targets = Array.from(
    new Set([
      ...CANDIDATE_ENDPOINTS,
      ...(extraUrl ? [`${extraUrl.replace(/\/$/, '')}/api/version`] : []),
    ])
  );

  try {
    // Pindai semua kandidat secara bersamaan dan ambil yang paling cepat merespons
    const latestState = await Promise.any(
      targets.map(async (endpoint) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(`${endpoint}?t=${Date.now()}`, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!res.ok) throw new Error('Endpoint tidak merespons');
        const data: ServerSyncState = await res.json();
        if (!data || !data.deploy_version) throw new Error('Data versi kosong');
        return data;
      })
    );

    const localVersion = localStorage.getItem(STORAGE_VERSION_KEY);
    const localUrl = localStorage.getItem(STORAGE_URL_KEY);
    const currentOrigin = window.location.origin;

    const targetUrl = (latestState.active_url || currentOrigin).replace(/\/$/, '');
    const isVersionChanged =
      localVersion && localVersion !== latestState.deploy_version;
    const isUrlChanged =
      targetUrl &&
      targetUrl !== 'auto' &&
      currentOrigin !== targetUrl &&
      !currentOrigin.includes('localhost');

    if (isVersionChanged || isUrlChanged || forceHardReload) {
      await purgeOldUrlAndCachePermanently(
        latestState.deploy_version,
        targetUrl
      );

      // Arahkan otomatis ke URL terbaru + bust cache browser
      const currentPath = window.location.pathname;
      const destination =
        targetUrl && targetUrl !== 'auto' ? `${targetUrl}${currentPath}` : currentPath;

      window.location.replace(`${destination}?v=${encodeURIComponent(latestState.deploy_version)}`);
      return latestState;
    }

    // Simpan state pertama kali jika belum ada
    localStorage.setItem(STORAGE_VERSION_KEY, latestState.deploy_version);
    if (targetUrl && targetUrl !== 'auto') {
      localStorage.setItem(STORAGE_URL_KEY, targetUrl);
    }

    return latestState;
  } catch (error) {
    console.error('[SmartRecovery] Gagal memindai server:', error);
    return null;
  }
}
