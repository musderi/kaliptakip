import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kalıp Yönetim Paneli | Sinerji Yüksek Teknoloji",
  description: "Sinerji Yüksek Teknoloji Üretim • Torna Hattı — Hamil & Çekirdek Kalıp Yönetim Paneli",
  applicationName: "Kalıp Takip",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#101827",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body className="min-h-dvh bg-zemin font-sans text-metin antialiased">{children}</body>
    </html>
  );
}
