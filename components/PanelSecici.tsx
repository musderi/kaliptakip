"use client";

import { useEffect, useState } from "react";
import SinerjiLogo from "./SinerjiLogo";

export type PanelTuru = "kalip" | "depo" | "sevkiyat";

/**
 * Açılışta ve her yenilemede gösterilen, ekranı çapraz ikiye bölen panel seçimi.
 * Masaüstünde dikey-eğik, telefonda yatay-eğik bölünür.
 */
export default function PanelSecici({ onSec }: { onSec: (p: PanelTuru) => void }) {
  const [aktif, setAktif] = useState<"kalip" | "depo" | null>(null);
  const [gecikme, setGecikme] = useState<number | null>(null);

  useEffect(() => {
    // Giriş efekti oynuyorsa açılış animasyonunu onun bitişine ertele
    const efektGoruldu = document.documentElement.classList.contains("giris-goruldu");
    setGecikme(efektGoruldu ? 0 : Math.max(0, 2000 - performance.now()));
  }, []);

  const animStil = (ek: number) =>
    gecikme === null ? { opacity: 0 } : { animationDelay: `${gecikme + ek}ms` };

  return (
    <main className="secici fixed inset-0 overflow-hidden" data-aktif={aktif ?? undefined}>
      {/* Kalıp yarısı */}
      <div
        onClick={() => onSec("kalip")}
        onMouseEnter={() => setAktif("kalip")}
        onMouseLeave={() => setAktif(null)}
        onFocus={() => setAktif("kalip")}
        onBlur={() => setAktif(null)}
        className="secici-kalip group absolute inset-0 cursor-pointer text-left outline-none"
        data-panel="kalip"
      >
        <span
          aria-hidden
          className={`absolute inset-0 bg-gradient-to-br from-vurgu/70 via-lapis/75 to-gece/85 transition-opacity duration-500 ${
            aktif === "depo" ? "opacity-100" : aktif === "kalip" ? "opacity-60" : "opacity-80"
          }`}
        />
        <span aria-hidden className={`absolute inset-0 bg-gece/50 transition-opacity duration-500 ${aktif === "depo" ? "opacity-100" : "opacity-0"}`} />
        <span className="secici-icerik-kalip absolute flex items-center justify-center p-6">
          <span className="secici-giris-sol block w-full max-w-md" style={animStil(150)}>
            <SeciciIcerik
              no="01"
              baslik="Kalıp Takip Paneli"
              aciklama="Dikey hamiller (A–Z) ve ağız büzme kalıpları: çekirdek, +0,1 mm ölçü takibi ve tarihli işlem geçmişi."
              ikon={<KalipIkonu />}
              aktif={aktif === "kalip"}
              onGir={() => onSec("kalip")}
            />
          </span>
        </span>
      </div>

      {/* Depo yarısı */}
      <div
        onClick={() => onSec("depo")}
        onMouseEnter={() => setAktif("depo")}
        onMouseLeave={() => setAktif(null)}
        onFocus={() => setAktif("depo")}
        onBlur={() => setAktif(null)}
        className="secici-depo group absolute inset-0 cursor-pointer text-left outline-none"
        data-panel="depo"
      >
        <span
          aria-hidden
          className={`absolute inset-0 bg-gradient-to-bl from-magenta/70 via-mor/75 to-gece/85 transition-opacity duration-500 ${
            aktif === "kalip" ? "opacity-100" : aktif === "depo" ? "opacity-60" : "opacity-80"
          }`}
        />
        <span aria-hidden className={`absolute inset-0 bg-gece/50 transition-opacity duration-500 ${aktif === "kalip" ? "opacity-100" : "opacity-0"}`} />
        <span className="secici-icerik-depo absolute flex items-center justify-center p-6">
          <span className="secici-giris-sag block w-full max-w-md" style={animStil(250)}>
            <SeciciIcerik
              no="02"
              baslik="Depo ve Bitmiş İş Takip Paneli"
              aciklama="Prototip bölümü: ölçü gruplarına göre stok, minimum stok, giriş/çıkış ve adınızla kaydedilen hareket geçmişi."
              ikon={<DepoIkonu />}
              aktif={aktif === "depo"}
              onGir={() => onSec("depo")}
              ek={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSec("sevkiyat");
                  }}
                  className="secici-sevkiyat inline-flex items-center gap-2 rounded-full border border-krem/70 bg-gradient-to-r from-magenta/80 to-mor/80 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-magenta/30 transition duration-300 hover:border-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-white"
                  aria-label="Kalıp Dış Sevkiyat"
                >
                  <SevkiyatIkonu />
                  Kalıp Dış Sevkiyat
                  <span aria-hidden>→</span>
                </button>
              }
            />
          </span>
        </span>
      </div>

      {/* Çapraz ayırıcı çizgi */}
      <div aria-hidden className="secici-cizgi pointer-events-none absolute inset-0 bg-gradient-to-b from-white via-krem to-white/70" />

      {/* Marka */}
      <header
        className="secici-giris-ust pointer-events-none absolute inset-x-0 top-0 flex justify-center px-4 pt-5 sm:pt-7"
        style={animStil(0)}
      >
        <div className="zemin-yazi flex flex-col items-center rounded-2xl border border-white/15 bg-gece/65 px-6 py-3 text-center shadow-2xl backdrop-blur-md sm:px-8 sm:py-4">
          <SinerjiLogo className="h-8 w-auto text-white sm:h-10" />
          <p className="mt-2 text-xs font-extrabold tracking-[0.25em] text-white sm:text-sm">SİNERJİ YÜKSEK TEKNOLOJİ</p>
          <p className="mt-1 hidden text-xs text-sayfa-soluk sm:block">Devam etmek için bir panel seçin</p>
        </div>
      </header>

      <footer
        className="secici-giris-ust pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-4 pb-4"
        style={animStil(0)}
      >
        <span className="rounded-full border border-white/15 bg-gece/65 px-4 py-1.5 text-[11px] text-sayfa-soluk backdrop-blur-md sm:text-xs">
          Hazırlayan: <span className="font-semibold text-white">Furkan Dinç - Mehmet Aydoğdu</span>
        </span>
      </footer>
    </main>
  );
}

function SeciciIcerik({
  no,
  baslik,
  aciklama,
  ikon,
  aktif,
  onGir,
  ek,
}: {
  no: string;
  baslik: string;
  aciklama: string;
  ikon: React.ReactNode;
  aktif: boolean;
  onGir: () => void;
  /** "Panele Gir" düğmesinin yanına eklenecek ek düğme */
  ek?: React.ReactNode;
}) {
  return (
    <span className="zemin-yazi block">
      <span className="flex items-center gap-3">
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/30 bg-white/10 text-white backdrop-blur transition duration-500 sm:h-14 sm:w-14 ${
            aktif ? "scale-110 border-white/70 bg-white/20" : ""
          }`}
        >
          {ikon}
        </span>
        <span className="text-xs font-bold tracking-[0.3em] text-krem/80">PANEL {no}</span>
      </span>
      <span className="mt-3 block text-2xl font-black leading-tight text-white sm:mt-4 sm:text-4xl lg:text-5xl">
        {baslik}
      </span>
      <span className="mt-2 hidden max-w-sm text-sm text-krem/85 sm:block">{aciklama}</span>
      <span className="mt-4 flex flex-wrap items-center gap-2 sm:mt-6 sm:gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onGir();
          }}
          aria-label={`${baslik} — Panele Gir`}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition duration-300 focus-visible:outline-2 focus-visible:outline-white ${
            aktif ? "border-white bg-white text-gece" : "border-white/50 bg-gece/30 text-white"
          }`}
        >
          Panele Gir
          <span className={`transition-transform duration-300 ${aktif ? "translate-x-1" : ""}`}>→</span>
        </button>
        {ek}
      </span>
    </span>
  );
}

function KalipIkonu() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function DepoIkonu() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M3 9.5 12 4l9 5.5V20H3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="7" y="13" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="12.5" y="13" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="9.75" y="8.5" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function SevkiyatIkonu() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M2 7h11v9H2z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M13 10h4l3 3v3h-7z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="6" cy="17.5" r="1.8" fill="currentColor" />
      <circle cx="16.5" cy="17.5" r="1.8" fill="currentColor" />
    </svg>
  );
}
