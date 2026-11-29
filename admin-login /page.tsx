'use client';

import React, { useEffect, useRef } from 'react';

export default function AdminMurindaLogoQrBridge() {
  const uploaderHostRef = useRef<HTMLDivElement | null>(null);
  const qrHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const jalankan = () => {
      const app = (window as unknown as { MurindaApp?: Record<string, (...args: unknown[]) => unknown> }).MurindaApp;
      if (!app) return;

      if (uploaderHostRef.current && typeof app.pasangKolomUploadLogo === 'function') {
        app.pasangKolomUploadLogo(uploaderHostRef.current);
      }

      try {
        const saved = localStorage.getItem('murinda_logo_v4') || '';
        if (saved && typeof app.terapkanLogo === 'function') {
          app.terapkanLogo(saved);
        }
      } catch {
        // Aman
      }

      (window as unknown as Record<string, unknown>).simpanDanUpdateQrKaryawan = (
        dataKaryawan: Record<string, unknown>,
        halamanTujuan?: string,
        ukuran = 150
      ) => {
        if (typeof app.simpanKaryawan === 'function') {
          app.simpanKaryawan(dataKaryawan);
        }
        if (qrHostRef.current && typeof app.tampilkanQr === 'function') {
          app.tampilkanQr(
            qrHostRef.current,
            dataKaryawan,
            ukuran,
            halamanTujuan || `${window.location.origin}/karyawan`
          );
        }
      };
    };

    const existing = document.querySelector('script[data-murinda-v4="1"]') as HTMLScriptElement | null;
    if ((window as unknown as { MurindaApp?: { __v4?: boolean } }).MurindaApp?.__v4) {
      jalankan();
      return;
    }

    if (existing) {
      existing.addEventListener('load', jalankan);
      return () => existing.removeEventListener('load', jalankan);
    }

    const s = document.createElement('script');
    s.src = '/murinda-sync.js';
    s.async = true;
    s.setAttribute('data-murinda-v4', '1');
    s.onload = jalankan;
    document.body.appendChild(s);
  }, []);

  return (
    <div style={{ padding: '8px 12px' }}>
      <div ref={uploaderHostRef} />
      <div ref={qrHostRef} />
    </div>
  );
}
