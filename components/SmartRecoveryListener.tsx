'use client';
import { useEffect, useRef, useState } from 'react';
import { scanAndSyncServer } from '../lib/smart-recovery';

export default function SmartRecoveryListener() {
  const [syncing, setSyncing] = useState(false);
  const lastTouch = useRef(0);
  const run = async (hard = false) => { setSyncing(true); await scanAndSyncServer(hard); setSyncing(false); };

  useEffect(() => {
    run(false);
    const id = setInterval(() => run(false), 15000);
    const touch = () => { if (Date.now() - lastTouch.current > 4000) { lastTouch.current = Date.now(); run(false); } };
    window.addEventListener('touchstart', touch, { passive: true });
    return () => { clearInterval(id); window.removeEventListener('touchstart', touch); };
  }, []);

  return (
    <button type="button" onClick={() => run(true)} onTouchStart={() => run(false)}
      className="fixed bottom-3 right-3 z-50 rounded-full border border-amber-400/50 bg-black/90 px-3 py-1.5 text-xs font-semibold text-amber-300 shadow-lg">
      {syncing ? 'Sinkronisasi...' : 'Refresh URL & Server'}
    </button>
  );
}
