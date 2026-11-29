'use client';

import React, { useEffect, useRef, useState } from 'react';

type MurindaEmployee = {
  id: string;
  nik: string;
  name: string;
  role?: string;
  shift?: string;
  active?: boolean;
  token?: string;
  updatedAt?: string;
};

declare global {
  interface Window {
    MurindaApp?: {
      onUpdate?: (fn: (ev: { type: string; payload: unknown }) => void) => void;
      terapkanLogo?: (url: string) => void;
      uploadLogoFile?: (
        file: File,
        onOk?: (url: string) => void,
        onErr?: (msg: string) => void
      ) => void;
      simpanKaryawan?: (data: MurindaEmployee) => MurindaEmployee[];
      tampilkanQr?: (
        wadah: string | HTMLElement | null,
        karyawan: MurindaEmployee,
        ukuran?: number,
        targetUrl?: string
      ) => void;
      prosesLoginQrOtomatis?: () => MurindaEmployee | null;
    };
    simpanDanUpdateQrKaryawan?: (
      dataKaryawan: MurindaEmployee,
      targetUrl?: string,
      ukuran?: number
    ) => MurindaEmployee;
  }
}

export default function AdminLoginMurindaPage() {
  const qrContainerRef = useRef<HTMLDivElement | null>(null);
  const [logoStatus, setLogoStatus] = useState<string>('');
  const [logoPreview, setLogoPreview] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Muat murinda-sync.js dari folder root secara aman bila belum dimuat
    const existingScript = document.querySelector(
      'script[data-murinda-sync-loader="1"]'
    ) as HTMLScriptElement | null;

    const bindEngine = () => {
      const app = window.MurindaApp;
      if (!app) return;

      // Tandai elemen <img> logo yang sudah ada tanpa mengubah ukuran/CSS/desainnya
      const imgs = document.querySelectorAll('img');
      imgs.forEach((img) => {
        const alt = (img.getAttribute('alt') || '').toLowerCase();
        const src = (img.getAttribute('src') || '').toLowerCase();
        if (alt.includes('murinda') || src.includes('murinda')) {
          img.setAttribute('data-murinda-logo', 'true');
        }
      });

      try {
        const savedLogo = localStorage.getItem('murinda_logo_v1') || '';
        if (savedLogo) {
          setLogoPreview(savedLogo);
          app.terapkanLogo?.(savedLogo);
        }
      } catch {
        // Aman jika storage dibatasi
      }

      // Fungsi global untuk menyimpan/mengubah data karyawan & memperbarui QR dinamis
      window.simpanDanUpdateQrKaryawan = (
        dataKaryawan: MurindaEmployee,
        targetUrl?: string,
        ukuran = 150
      ) => {
        const list = app.simpanKaryawan ? app.simpanKaryawan(dataKaryawan) : [];
        const latest =
          list.find(
            (item) =>
              String(item.id) === String(dataKaryawan.id) ||
              (dataKaryawan.nik && String(item.nik) === String(dataKaryawan.nik))
          ) || dataKaryawan;

        const tujuan =
          targetUrl || `${window.location.origin}/`;

        app.tampilkanQr?.(qrContainerRef.current, latest, ukuran, tujuan);
        return latest;
      };

      app.onUpdate?.((ev) => {
        if (ev?.type === 'LOGO' && typeof ev.payload === 'string') {
          setLogoPreview(ev.payload);
          app.terapkanLogo?.(ev.payload);
        }
      });
    };

    if (window.MurindaApp) {
      bindEngine();
      return;
    }

    if (existingScript) {
      existingScript.addEventListener('load', bindEngine);
      return () => existingScript.removeEventListener('load', bindEngine);
    }

    const script = document.createElement('script');
    script.src = '/murinda-sync.js';
    script.async = true;
    script.setAttribute('data-murinda-sync-loader', '1');
    script.onload = bindEngine;
    document.body.appendChild(script);
  }, []);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const app = window.MurindaApp;
    if (!app?.uploadLogoFile) {
      setLogoStatus('Menyiapkan sinkronisasi logo...');
      return;
    }

    setLogoStatus('Menyimpan logo...');
    app.uploadLogoFile(
      file,
      (url) => {
        setLogoPreview(url);
        setLogoStatus('Logo Murinda tersimpan & tersinkron.');
      },
      (msg) => {
        setLogoStatus(msg || 'Gagal mengunggah logo.');
      }
    );
  };

  return (
    <section aria-label="Pengaturan Logo dan QR Dinamis Murinda">
      <div>
        {logoPreview ? (
          <img
            src={logoPreview}
            alt="Logo Murinda"
            data-murinda-logo="true"
            style={{ objectFit: 'contain', maxWidth: '120px', maxHeight: '64px' }}
          />
        ) : null}
        <input
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.gif,.svg,image/*"
          aria-label="Upload Logo Murinda"
          onChange={handleLogoChange}
        />
        {logoStatus ? <span>{logoStatus}</span> : null}
      </div>
      <div ref={qrContainerRef} />
    </section>
  );
}
