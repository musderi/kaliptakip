"use client";

import { useState, type KeyboardEvent } from "react";
import { RING_CAP_MAX, RING_CAP_MIN } from "@/lib/depo/sabitler";
import { adetCozumle, DURUM_ETIKET, kalemDurumu } from "@/lib/depo/yardimci";
import type { DepoKalem, KalemDurumu } from "@/lib/depo/types";

const DURUM_RENK: Record<KalemDurumu, string> = {
  sayim: "border-soluk/40 bg-soluk/10 text-soluk",
  minyok: "border-cizgi bg-zemin/60 text-soluk",
  kritik: "border-red-500/70 bg-red-600/20 text-red-300",
  normal: "border-basari/50 bg-basari/15 text-basari",
};

/** Masaüstünde tablo satırı, telefonda kart gibi görünen ortak ızgara düzeni */
export function satirIzgara(ringSutunu: boolean): string {
  return ringSutunu
    ? "md:grid md:grid-cols-[minmax(0,2fr)_112px_88px_88px_128px_minmax(0,2.2fr)] md:items-center md:gap-3"
    : "md:grid md:grid-cols-[minmax(0,2.4fr)_88px_88px_128px_minmax(0,2.2fr)] md:items-center md:gap-3";
}

const CAP_SECENEKLERI = Array.from({ length: RING_CAP_MAX - RING_CAP_MIN + 1 }, (_, i) => RING_CAP_MIN + i);

interface Props {
  kalem: DepoKalem;
  mesgul: boolean;
  /** Yatay Kalıplar sekmesinde "Ring çapı" sütunu gösterilir */
  ringSutunu: boolean;
  onDegerAyarla: (kalem: DepoKalem, alan: "stok" | "min" | "cap", deger: number | null) => Promise<boolean>;
  onHareket: (kalem: DepoKalem, yon: "giris" | "cikis", miktar: number) => Promise<boolean>;
  onHata: (mesaj: string) => void;
}

export default function DepoKalemSatiri({ kalem, mesgul, ringSutunu, onDegerAyarla, onHareket, onHata }: Props) {
  const durum = kalemDurumu(kalem);
  const [adet, setAdet] = useState("1");

  async function hareket(yon: "giris" | "cikis") {
    const n = adetCozumle(adet);
    if (n === null || n === undefined || n <= 0) {
      onHata("Geçerli bir adet girin.");
      return;
    }
    if (kalem.stok === null) {
      onHata(`Önce mevcut stoku girin (${kalem.parca} henüz sayılmamış).`);
      return;
    }
    if (yon === "cikis" && n > kalem.stok) {
      onHata(`Çıkış miktarı mevcut stoktan fazla (stok: ${kalem.stok}).`);
      return;
    }
    if (await onHareket(kalem, yon, n)) setAdet("1");
  }

  return (
    <div
      className={`border-t border-cizgi/60 px-4 py-3 sm:px-5 ${satirIzgara(ringSutunu)} ${
        durum === "kritik" ? "bg-red-600/[0.07]" : ""
      }`}
    >
      {/* Parça + durum */}
      <div className="flex min-w-0 items-start justify-between gap-2 md:block">
        <p className="break-words font-semibold text-metin">
          {kalem.parca}
          {(kalem.bozuk_stok ?? 0) > 0 && (
            <span
              className="ml-2 inline-block rounded-full border border-uyari/60 bg-uyari/15 px-2 py-0.5 align-middle text-[11px] font-bold text-uyari"
              title="Dış sevkiyattan uygunsuz iade edilen, onarım bekleyen adet (karantina; kullanılabilir stoğa dahil değil)"
            >
              🔧 {kalem.bozuk_stok} uygunsuz / onarımda
            </span>
          )}
        </p>
        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold md:hidden ${DURUM_RENK[durum]}`}
        >
          {DURUM_ETIKET[durum]}
        </span>
      </div>

      {/* Ring çapı (yalnızca Yatay Kalıplar sekmesinde) */}
      {ringSutunu &&
        (kalem.ring_mi ? (
          <label className="mt-2 flex items-center gap-2 md:mt-0 md:block">
            <span className="w-20 shrink-0 text-xs font-semibold text-soluk md:sr-only">Ring çapı</span>
            <select
              value={kalem.ring_capi ?? ""}
              disabled={mesgul}
              onChange={(e) => onDegerAyarla(kalem, "cap", e.target.value === "" ? null : Number(e.target.value))}
              aria-label={`${kalem.parca} ring çapı (mm)`}
              className={`w-full min-w-0 rounded-lg border bg-zemin px-2 py-2 text-center font-mono text-base font-bold outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40 disabled:opacity-60 ${
                kalem.ring_capi ? "border-cizgi text-metin" : "border-uyari/70 text-uyari"
              }`}
            >
              <option value="">Seç</option>
              {CAP_SECENEKLERI.map((c) => (
                <option key={c} value={c}>
                  Ø{c}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span className="hidden text-center text-soluk md:block">—</span>
        ))}

      {/* Stok + Min (telefonda yan yana) */}
      <div className="mt-2 grid grid-cols-2 gap-2 md:contents">
        <SayiHucresi
          etiket="Stok"
          deger={kalem.stok}
          vurgula={durum === "kritik"}
          mesgul={mesgul}
          onKaydet={(v) => onDegerAyarla(kalem, "stok", v)}
          onHata={onHata}
        />
        <SayiHucresi
          etiket="Min."
          deger={kalem.min_stok}
          mesgul={mesgul}
          onKaydet={(v) => onDegerAyarla(kalem, "min", v)}
          onHata={onHata}
        />
      </div>

      {/* Durum (masaüstü) */}
      <div className="hidden md:block">
        <span className={`inline-block rounded-full border px-2.5 py-1 text-xs font-bold ${DURUM_RENK[durum]}`}>
          {DURUM_ETIKET[durum]}
        </span>
      </div>

      {/* Adet + giriş / çıkış */}
      <div className="yazdirma-gizle mt-2 flex items-center gap-2 md:mt-0">
        <label className="sr-only" htmlFor={`adet-${kalem.id}`}>
          {kalem.parca} adet
        </label>
        <input
          id={`adet-${kalem.id}`}
          type="text"
          inputMode="numeric"
          value={adet}
          onChange={(e) => setAdet(e.target.value)}
          className="w-16 shrink-0 rounded-lg border border-cizgi bg-zemin px-2 py-2 text-center font-mono font-bold text-metin outline-none focus:border-vurgu focus:ring-2 focus:ring-vurgu/40"
        />
        <button
          type="button"
          disabled={mesgul}
          onClick={() => hareket("giris")}
          className="flex-1 rounded-lg border border-basari/60 bg-basari/15 px-2 py-2 text-sm font-bold text-basari transition hover:bg-basari/25 disabled:opacity-50 md:flex-none md:px-3"
        >
          + Giriş
        </button>
        <button
          type="button"
          disabled={mesgul}
          onClick={() => hareket("cikis")}
          className="flex-1 rounded-lg border border-uyari/60 bg-uyari/10 px-2 py-2 text-sm font-bold text-uyari transition hover:bg-uyari/20 disabled:opacity-50 md:flex-none md:px-3"
        >
          − Çıkış
        </button>
      </div>
    </div>
  );
}

function SayiHucresi({
  etiket,
  deger,
  vurgula,
  mesgul,
  onKaydet,
  onHata,
}: {
  etiket: string;
  deger: number | null;
  vurgula?: boolean;
  mesgul: boolean;
  onKaydet: (v: number | null) => Promise<boolean>;
  onHata: (mesaj: string) => void;
}) {
  const goster = deger === null ? "" : String(deger);
  const [metin, setMetin] = useState(goster);
  const [onceki, setOnceki] = useState(goster);
  // Sunucudan yeni değer gelince (başka cihaz, giriş/çıkış) kutuyu güncelle
  if (goster !== onceki) {
    setOnceki(goster);
    setMetin(goster);
  }

  async function kaydet() {
    if (metin.trim() === goster) {
      setMetin(goster);
      return;
    }
    const v = adetCozumle(metin);
    if (v === undefined) {
      onHata("Geçerli bir pozitif tam sayı girin.");
      setMetin(goster);
      return;
    }
    if (!(await onKaydet(v))) setMetin(goster);
  }

  function tus(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") e.currentTarget.blur();
    if (e.key === "Escape") {
      setMetin(goster);
      e.currentTarget.blur();
    }
  }

  return (
    <label className="flex items-center gap-2 rounded-lg md:block">
      <span className="w-10 shrink-0 text-xs font-semibold text-soluk md:sr-only">{etiket}</span>
      <input
        type="text"
        inputMode="numeric"
        value={metin}
        placeholder="—"
        disabled={mesgul}
        onChange={(e) => setMetin(e.target.value)}
        onBlur={kaydet}
        onKeyDown={tus}
        title="Değiştirip Enter'a basın veya kutudan çıkın"
        className={`w-full min-w-0 rounded-lg border bg-zemin px-2 py-2 text-center font-mono text-base font-bold outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40 disabled:opacity-60 ${
          vurgula ? "border-red-500/70 text-red-300" : "border-cizgi text-metin"
        }`}
      />
    </label>
  );
}
