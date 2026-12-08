'use client';

import React, { useEffect } from 'react';

declare global {
  interface Window {
    MurindaApp?: {
      terapkanLogo?: (url: string) => void;
      prosesLoginQrOtomatis?: () => unknown;
    };
  }
}

export default function KaryawanQrLogoSync() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const jalankan = () => {
      const app = window.MurindaApp;
      if (!app) return;

      const imgs = document.querySelectorAll('img');
      imgs.forEach((img) => {
        const alt = (img.getAttribute('alt') || '').toLowerCase();
        const src = (img.getAttribute('src') || '').toLowerCase();
        if (alt.includes('murinda') || src.includes('murinda')) {
          img.setAttribute('data-murinda-logo', 'true');
        }
      });

      try {
        const logoSimpanan = localStorage.getItem('murinda_logo_v1') || '';
        if (logoSimpanan) {
          app.terapkanLogo?.(logoSimpanan);
        }
      } catch {
        // Aman jika storage dibatasi
      }

      const userLogin = app.prosesLoginQrOtomatis?.();
      if (userLogin) {
        window.dispatchEvent(
          new CustomEvent('murinda:employee-login', { detail: userLogin })
        );
      }
    };

    if (window.MurindaApp) {
      jalankan();
      return;
    }

    const existing = document.querySelector(
      'script[data-murinda-karyawan-script="1"]'
    ) as HTMLScriptElement | null;

    if (existing) {
      existing.addEventListener('load', jalankan);
      return () => existing.removeEventListener('load', jalankan);
    }

    const script = document.createElement('script');
    script.src = '/murinda-sync.js';
    script.async = true;
    script.setAttribute('data-murinda-karyawan-script', '1');
    script.onload = jalankan;
    document.body.appendChild(script);
  }, []);

  return null;
}
