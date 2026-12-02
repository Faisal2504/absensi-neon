import type { Metadata, Viewport } from 'next';
import PwaRegistrar from '@/components/PwaRegistrar';
import './globals.css';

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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
