'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { scanAndSyncLatestServer } from '@/lib/smart-recovery';

export default function SmartRecoveryListener() {
  const [syncing, setSyncing] = useState(false);
  const [serverInfo, setServerInfo] = useState<string>('Terhubung ke Server Utama');
  const lastTouchCheck = useRef<number>(0);

  const triggerRecovery = useCallback(async (hardReload = false) => {
    setSyncing(true);
    setServerInfo('Memindai URL & versi koding terbaru...');
    const result = await scanAndSyncLatestServer(hardReload);
    if (result) {
      setServerInfo(`Sinkron: ${result.deploy_version}`);
    } else {
      setServerInfo('Mode Siaga - Server Aktif');
    }
    setSyncing(false);
  }, []);

  useEffect(() => {
    // 1. Pindai otomatis saat device karyawan/admin dibuka
    triggerRecovery(false);

    // 2. Pindai otomatis setiap 20 detik (realtime sync)
    const interval = setInterval(() => {
      triggerRecovery(false);
    }, 20000);

    // 3. Pindai saat layar disentuh jari (debounce 5 detik agar tidak berat)
    const handleTouchGesture = () => {
      const now = Date.now();
      if (now - lastTouchCheck.current > 5000) {
        lastTouchCheck.current = now;
        triggerRecovery(false);
      }
    };

    window.addEventListener('touchstart', handleTouchGesture, { passive: true });
    window.addEventListener('focus', () => triggerRecovery(false));

    return () => {
      clearInterval(interval);
      window.removeEventListener('touchstart', handleTouchGesture);
    };
  }, [triggerRecovery]);

  return (
    <div
      onTouchStart={() => triggerRecovery(false)}
      className="fixed bottom-3 right-3 z-50 flex items-center gap-2 rounded-full border border-amber-400/40 bg-neutral-950/90 px-3 py-1.5 text-xs text-amber-200 shadow-lg backdrop-blur"
    >
      <span
        className={`h-2 w-2 rounded-full ${
          syncing ? 'animate-ping bg-amber-400' : 'bg-emerald-400'
        }`}
      />
      <span className="max-w-[170px] truncate">{serverInfo}</span>
      <button
        type="button"
        onClick={() => triggerRecovery(true)}
        disabled={syncing}
        className="rounded-full bg-amber-500 px-2.5 py-0.5 font-semibold text-black active:scale-95 disabled:opacity-50"
      >
        {syncing ? 'Sync...' : 'Refresh URL'}
      </button>
    </div>
  );
}
