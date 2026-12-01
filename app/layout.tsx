import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FAST ABSENSI PRO",
  description: "Aplikasi Absensi Karyawan QR & GPS Real-Time",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/fast-absensi-pro-mfr-192.png", sizes: "192x192", type: "image/png" },
      { url: "/fast-absensi-pro-mfr-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/fast-absensi-pro-mfr-192.png", sizes: "192x192", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FAST ABSENSI PRO",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="antialiased bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
