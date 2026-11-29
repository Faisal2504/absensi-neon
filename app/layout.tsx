import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Fast Absensi",
  description: "Sistem Absensi",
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
