"use client";

export type BildirimTuru = "basari" | "hata" | "bilgi";
export interface BildirimVerisi {
  id: number;
  tur: BildirimTuru;
  mesaj: string;
}

const RENK: Record<BildirimTuru, string> = {
  basari: "border-basari/50 bg-basari/15 text-basari",
  hata: "border-hata/50 bg-hata/15 text-hata",
  bilgi: "border-vurgu/50 bg-vurgu/15 text-vurgu-acik",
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
          className={`animasyon-giris pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur ${RENK[b.tur]}`}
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
