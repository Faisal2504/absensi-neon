import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fast Absensi Pro MFR",
  description: "Sistem Absensi Karyawan & Security Dormitory Batang",
  manifest: "/manifest.json",
  icons: {
    icon: "/fast-absensi-pro-mfr-512.png",
    apple: "/fast-absensi-pro-mfr-512.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#061B44",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <head>
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').catch(function() {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
