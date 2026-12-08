import './globals.css';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Absensi Neon',
  description: 'Aplikasi Absensi Karyawan',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Absensi Neon',
  },
};

export const viewport: Viewport = {
  themeColor: '#1d4ed8',
};

import SmartRecoveryListener from '../components/SmartRecoveryListener';
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').catch(function(err) {
                    console.error('SW gagal:', err);
                  });
                });
              }
            `,
          }}
        />
      </head>
      <body>
<SmartRecoveryListener />{children}</body>
    </html>
  );
}
