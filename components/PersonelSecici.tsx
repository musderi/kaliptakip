"use client";

import { useEffect, useState } from "react";
import { PERSONEL_LISTESI } from "@/lib/sabitler";

const DIGER = "__diger__";

interface Props {
  deger: string;
  onDegis: (ad: string) => void;
  vurgula?: boolean;
  /** Açılır menünün başlığı */
  etiket?: string;
}

export default function PersonelSecici({ deger, onDegis, vurgula, etiket = "İşlemi Yapan" }: Props) {
  const listede = (PERSONEL_LISTESI as readonly string[]).includes(deger);
  const [digerModu, setDigerModu] = useState(!listede && deger !== "");
  const [elleAd, setElleAd] = useState(listede ? "" : deger);

  // Dışarıdan (ör. localStorage) değer geldiğinde senkronize et
  useEffect(() => {
    if (deger && !(PERSONEL_LISTESI as readonly string[]).includes(deger)) {
      setDigerModu(true);
      setElleAd(deger);
    }
  }, [deger]);

  const secimDegeri = digerModu ? DIGER : listede ? deger : "";

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label htmlFor="personel" className="shrink-0 text-xs font-semibold uppercase tracking-wider text-soluk">
        {etiket}
      </label>
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
        <select
          id="personel"
          value={secimDegeri}
          onChange={(e) => {
            const v = e.target.value;
            if (v === DIGER) {
              setDigerModu(true);
              onDegis(elleAd.trim());
            } else {
              setDigerModu(false);
              onDegis(v);
            }
          }}
          className={`min-w-0 rounded-xl border bg-zemin px-3 py-2.5 text-sm font-medium outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40 sm:w-52 ${
            vurgula && !deger ? "border-uyari ring-2 ring-uyari/40" : "border-cizgi"
          }`}
        >
          <option value="" disabled>
            Personel seçin…
          </option>
          {PERSONEL_LISTESI.map((ad) => (
            <option key={ad} value={ad}>
              {ad}
            </option>
          ))}
          <option value={DIGER}>Diğer kişi…</option>
        </select>
        {digerModu && (
          <input
            type="text"
            value={elleAd}
            maxLength={80}
            autoFocus
            placeholder="Ad Soyad yazın"
            onChange={(e) => {
              setElleAd(e.target.value);
              onDegis(e.target.value.trim());
            }}
            className={`min-w-0 rounded-xl border bg-zemin px-3 py-2.5 text-sm outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40 sm:w-48 ${
              vurgula && !deger ? "border-uyari" : "border-cizgi"
            }`}
          />
        )}
      </div>
    </div>
  );
}
