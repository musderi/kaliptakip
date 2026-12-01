import type { ReactNode } from "react";
import Marka from "./Marka";

interface Props {
  altBaslik: string;
  canli: boolean;
  onPanelDegistir: () => void;
  /** Panele özel ek düğmeler (ör. Excel'e Aktar) */
  children?: ReactNode;
}

/** Kalıp ve Depo panellerinin ortak üst bilgisi */
export default function UstBilgi({ altBaslik, canli, onPanelDegistir, children }: Props) {
  return (
    <>
      <header className="zemin-yazi flex flex-wrap items-center justify-between gap-3 py-4">
        <Marka kucuk altBaslik={altBaslik} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="text-xs text-sayfa-soluk">
            Hazırlayan: <span className="font-semibold text-sayfa-metin">Mehmet Aydoğdu - Furkan Dinç</span>
          </span>
          <span
            className={`yazdirma-gizle hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:flex ${
              canli ? "border-basari/50 bg-gece/40 text-basari" : "border-sayfa-cizgi bg-gece/40 text-sayfa-soluk"
            }`}
            title={canli ? "Diğer cihazlardaki kayıtlar anında görünür" : "Canlı bağlantı kuruluyor…"}
          >
            <span className={`h-2 w-2 rounded-full ${canli ? "animate-pulse bg-basari" : "bg-sayfa-soluk"}`} />
            {canli ? "Canlı" : "Bağlanıyor"}
          </span>
          {children}
          <button
            type="button"
            onClick={onPanelDegistir}
            className="yazdirma-gizle flex items-center gap-2 rounded-xl border border-sayfa-cizgi bg-gece/70 px-3.5 py-2.5 text-sm font-bold text-sayfa-metin backdrop-blur transition hover:border-white/60 hover:bg-gece/90"
            title="Kalıp / Depo paneli seçimine dön"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M4 4h7l-3 16H4z" fill="currentColor" opacity=".9" />
              <path d="M13 4h7v16h-10z" fill="currentColor" opacity=".45" />
            </svg>
            Panel Değiştir
          </button>
        </div>
      </header>
      <div aria-hidden className="h-0.5 rounded-full bg-gradient-to-r from-vurgu via-mor to-magenta" />
    </>
  );
}
