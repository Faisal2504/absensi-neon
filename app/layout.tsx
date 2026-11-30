import type { Metadata } from "next";
import React from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "APLIKASI ABSENSI QR & GPS",
  description: "Sistem Absensi Admin dan Karyawan",
  manifest: "/manifest.json",
  icons: {
    icon: "/fast-absensi-pro-mfr-192.png",
    apple: "/fast-absensi-pro-mfr-512.png",
  },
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
