"use client";

import { useCallback, useRef, useState } from "react";

export type BildirimTuru = "basari" | "hata" | "bilgi";
export interface BildirimVerisi {
  id: number;
  tur: BildirimTuru;
  mesaj: string;
}

const RENK: Record<BildirimTuru, string> = {
  basari: "border-basari/70 bg-kart",
  hata: "border-hata/70 bg-kart",
  bilgi: "border-vurgu-acik/70 bg-kart",
};

export default function Bildirimler({
  liste,
  onKapat,
}: {
  liste: BildirimVerisi[];
  onKapat: (id: number) => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
      {liste.map((b) => (
        <div
          key={b.id}
          role={b.tur === "hata" ? "alert" : "status"}
          className={`animasyon-giris pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium border-l-4 shadow-2xl ${RENK[b.tur]}`}
        >
          <span className="flex-1 text-metin">{b.mesaj}</span>
          <button
            type="button"
            onClick={() => onKapat(b.id)}
            className="text-soluk hover:text-white"
            aria-label="Kapat"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

/** Ekranın altında kısa süreli bildirimler göstermek için yardımcı kanca */
export function useBildirimler() {
  const [liste, setListe] = useState<BildirimVerisi[]>([]);
  const sayac = useRef(0);
  const bildir = useCallback((tur: BildirimTuru, mesaj: string) => {
    const id = ++sayac.current;
    setListe((l) => [...l.slice(-2), { id, tur, mesaj }]);
    setTimeout(() => setListe((l) => l.filter((b) => b.id !== id)), tur === "hata" ? 7000 : 3500);
  }, []);
  const kapat = useCallback((id: number) => setListe((l) => l.filter((b) => b.id !== id)), []);
  return { liste, bildir, kapat };
}
