'use client';
import { useEffect, useState } from 'react';
import { scanAndSyncServer } from '../lib/smart-recovery';

export default function SmartRecoveryListener() {
  const [syncing, setSyncing] = useState(false);
  const run = async (hard = false) => {
    setSyncing(true);
    try {
      await scanAndSyncServer(hard);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    run(false);
    const id = setInterval(() => run(false), 60000);
    return () => clearInterval(id);
  }, []);

  return (
    <button type="button" onClick={() => run(true)}
      className="fixed bottom-3 right-3 z-50 rounded-full border border-amber-400/50 bg-black/90 px-3 py-1.5 text-xs font-semibold text-amber-300 shadow-lg">
      {syncing ? 'Sinkronisasi...' : 'Refresh URL & Server'}
    </button>
  );
}
