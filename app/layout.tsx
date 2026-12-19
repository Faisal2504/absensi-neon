import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fast Absensi Pro — MFR Apps Tech",
  description:
    "Sistem absensi online & offline ringan berbasis Turso dan Cloudflare Pages.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0B0E14",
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
      <body className="min-h-screen bg-[#07090F] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
