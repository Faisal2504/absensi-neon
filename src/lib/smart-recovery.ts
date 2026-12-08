const VER_KEY = 'absensi_global_ver';
const URL_KEY = 'absensi_global_url';

export async function purgeCachePermanently(newVer?: string, newUrl?: string) {
  if (typeof window === 'undefined') return;
  if ('serviceWorker' in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
  }
  if ('caches' in window) {
    const names = await caches.keys();
    await Promise.all(names.map((n) => caches.delete(n)));
  }
  const keep = ['absensi_auth_token', 'karyawan_session'];
  Object.keys(localStorage).forEach((k) => { if (!keep.includes(k)) localStorage.removeItem(k); });
  sessionStorage.clear();
  if (newVer) localStorage.setItem(VER_KEY, newVer);
  if (newUrl) localStorage.setItem(URL_KEY, newUrl);
}

export async function scanAndSyncServer(force = false) {
  if (typeof window === 'undefined') return null;
  const savedUrl = localStorage.getItem(URL_KEY);
  const endpoints = Array.from(new Set([
    '/api/server-registry',
    'https://absensi-neon.pages.dev/api/server-registry',
    ...(savedUrl ? [`${savedUrl.replace(/\/$/, '')}/api/server-registry`] : []),
  ]));

  let data: { active_url?: string; deploy_version?: string } | null = null;
  for (const ep of endpoints) {
    try {
      const res = await fetch(`${ep}?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) { data = await res.json(); break; }
    } catch {}
  }
  if (!data || !data.deploy_version) return null;

  const curVer = localStorage.getItem(VER_KEY);
  const target = (data.active_url || window.location.origin).replace(/\/$/, '');
  const needRedirect = (curVer && curVer !== data.deploy_version) ||
    (target !== 'auto' && window.location.origin !== target && !window.location.origin.includes('localhost'));

  if (needRedirect || force) {
    await purgeCachePermanently(data.deploy_version, target);
    window.location.replace(`${target}${window.location.pathname}?v=${encodeURIComponent(data.deploy_version)}`);
    return data;
  }
  localStorage.setItem(VER_KEY, data.deploy_version);
  localStorage.setItem(URL_KEY, target);
  return data;
}
