'use client';
import { useEffect } from 'react';
import { scanAndSyncServer } from '../lib/smart-recovery';

export default function SmartRecoveryListener() {
  useEffect(() => {
    void scanAndSyncServer(false);
    const id = setInterval(() => void scanAndSyncServer(false), 60000);
    return () => clearInterval(id);
  }, []);

  return null;
}
