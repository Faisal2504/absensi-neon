import type { Metadata, Viewport } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Fast Absensi Pro MFR",
  description: "Sistem Absensi Admin dan Karyawan",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/logo-mfr.png?v=2", type: "image/png" },
    ],
    shortcut: [
      { url: "/logo-mfr.png?v=2", type: "image/png" },
    ],
    apple: [
      { url: "/logo-mfr.png?v=2", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
