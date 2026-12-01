"use client";

import { olcuYaz } from "@/lib/format";
import type { Kalip, KalipDurum } from "@/lib/types";

interface Props {
  kaliplar: Kalip[];
  durumlar: Record<string, KalipDurum>;
  seciliKod: string | null;
  /** Tüm kalıplar içinde en son işlem yapılanın kodu */
  enSonKod: string | null;
  yukleniyor: boolean;
  onSec: (kod: string) => void;
}

export default function KalipIzgara({ kaliplar, durumlar, seciliKod, enSonKod, yukleniyor, onSec }: Props) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-4 xl:grid-cols-5">
      {kaliplar.map((k) => {
        const d = durumlar[k.kod];
        const secili = seciliKod === k.kod;
        const kayitVar = d && d.son_olcu_mm !== null;
        const hamil = k.kategori === "dikey_hamil";
        const enSon = k.kod === enSonKod;

        return (
          <button
            key={k.kod}
            type="button"
            onClick={() => onSec(k.kod)}
            aria-pressed={secili}
            className={`group relative flex min-h-[96px] flex-col items-start justify-between rounded-xl border p-2.5 text-left transition sm:p-3 ${
              secili
                ? "border-vurgu bg-lapis ring-2 ring-mor"
                : "border-cizgi bg-kart hover:border-vurgu/60 hover:bg-kart-acik"
            }`}
          >
            <div className="flex w-full items-start justify-between gap-1">
              <span
                className={`text-2xl font-black leading-none sm:text-3xl ${
                  secili ? "text-white" : kayitVar ? "text-vurgu-acik" : "text-krem"
                }`}
              >
                {k.kisaAd}
              </span>
              {kayitVar && (
                <div className="flex flex-col items-end gap-1">
                  {enSon && (
                    <span className="whitespace-nowrap rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow shadow-red-900/40">
                      En son
                    </span>
                  )}
                  <span className="rounded-md bg-zemin/70 px-1.5 py-0.5 text-[10px] font-semibold text-soluk">
                    {d.islem_sayisi} işl.
                  </span>
                </div>
              )}
            </div>
            <div className="mt-2 w-full min-w-0">
              <div className="truncate text-[11px] font-semibold text-metin/90 sm:text-xs">
                {hamil ? k.ad : "Ağız Büzme"}
              </div>
              {yukleniyor && !d ? (
                <div className="mt-1 h-3.5 w-3/4 animate-pulse rounded bg-cizgi" />
              ) : kayitVar ? (
                <div className="mt-0.5 min-w-0 leading-tight">
                  {hamil && d.son_cekirdek_no !== null && (
                    <div className="truncate text-[11px] text-soluk sm:text-xs">
                      Çekirdek #{d.son_cekirdek_no}
                    </div>
                  )}
                  <div className="truncate font-mono text-[13px] font-bold tracking-tight text-white sm:text-sm sm:tracking-normal">{olcuYaz(d.son_olcu_mm)} mm</div>
                </div>
              ) : (
                <div className="mt-0.5 text-[11px] italic text-soluk/70 sm:text-xs">Kayıt yok</div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
