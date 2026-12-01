import "./globals.css";

export const metadata = {
  title: "FAST ABSENSI PRO",
  description: "Aplikasi Absensi Karyawan QR & GPS Real-Time",
  manifest: "/manifest.json",
  icons: {
    icon: "/fast-absensi-pro-mfr-192.png",
    apple: "/fast-absensi-pro-mfr-192.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
