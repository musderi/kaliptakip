import type { Metadata, Viewport } from "next";
import GirisEfekti from "@/components/GirisEfekti";
import { DEPOLAMA } from "@/lib/sabitler";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kalıp Yönetim Paneli | Sinerji Yüksek Teknoloji",
  description: "Sinerji Yüksek Teknoloji Üretim • Torna Hattı — Hamil & Çekirdek Kalıp Yönetim Paneli",
  applicationName: "Kalıp Takip",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ecdfd2",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        {/* Giriş efekti bu oturumda gösterildiyse ilk boyamadan önce gizle (yanıp sönmeyi önler) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem("${DEPOLAMA.giris}"))document.documentElement.classList.add("giris-goruldu")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-dvh bg-sayfa font-sans text-metin antialiased">
        <GirisEfekti />
        {children}
      </body>
    </html>
  );
}
