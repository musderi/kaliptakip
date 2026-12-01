"use client";

import { useEffect, useState, type FormEvent } from "react";
import { olcuCozumle, olcuYaz, tamSayiCozumle, tarihYaz } from "@/lib/format";
import type { Islem, IslemDuzeltme } from "@/lib/types";

interface Props {
  islem: Islem;
  hamil: boolean;
  kalipAd: string;
  onKapat: () => void;
  onKaydet: (degisiklik: IslemDuzeltme) => Promise<void>;
}

export default function DuzeltModal({ islem, hamil, kalipAd, onKapat, onKaydet }: Props) {
  const [cekirdek, setCekirdek] = useState(islem.cekirdek_no !== null ? String(islem.cekirdek_no) : "");
  const [olcu, setOlcu] = useState(olcuYaz(islem.olcu_mm));
  const [aciklama, setAciklama] = useState(islem.aciklama ?? "");
  const [hata, setHata] = useState<string | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);

  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !kaydediliyor) onKapat();
    };
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, [onKapat, kaydediliyor]);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    setHata(null);
    const yeniOlcu = olcuCozumle(olcu);
    if (yeniOlcu === null) {
      setHata("Geçerli bir ölçü girin (ör. 42.1 veya 42,1).");
      return;
    }
    let yeniCekirdek: number | null = null;
    if (hamil) {
      yeniCekirdek = tamSayiCozumle(cekirdek);
      if (yeniCekirdek === null) {
        setHata("Geçerli bir çekirdek numarası girin.");
        return;
      }
    }
    setKaydediliyor(true);
    try {
      await onKaydet({ cekirdek_no: yeniCekirdek, olcu_mm: yeniOlcu, aciklama: aciklama.trim() || null });
    } catch (err) {
      setHata(err instanceof Error ? err.message : "Düzeltme kaydedilemedi.");
      setKaydediliyor(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !kaydediliyor) onKapat();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="duzelt-baslik"
    >
      <form
        onSubmit={gonder}
        className="animasyon-giris w-full max-w-md rounded-t-2xl border border-cizgi bg-kart p-5 shadow-2xl sm:rounded-2xl"
      >
        <h2 id="duzelt-baslik" className="text-lg font-bold text-white">
          Son Kaydı Düzelt
        </h2>
        <p className="mt-0.5 text-xs text-soluk">
          {kalipAd} • {tarihYaz(islem.created_at)} • {islem.personel}
        </p>

        <div className={`mt-4 grid gap-3 ${hamil ? "grid-cols-2" : ""}`}>
          {hamil && (
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Çekirdek No</span>
              <input
                type="text"
                inputMode="numeric"
                value={cekirdek}
                onChange={(e) => setCekirdek(e.target.value)}
                className="w-full rounded-xl border border-cizgi bg-zemin px-3 py-2.5 font-mono text-lg font-bold outline-none focus:border-vurgu focus:ring-2 focus:ring-vurgu/40"
              />
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Ölçü (mm)</span>
            <input
              type="text"
              inputMode="decimal"
              value={olcu}
              onChange={(e) => setOlcu(e.target.value)}
              className="w-full rounded-xl border border-cizgi bg-zemin px-3 py-2.5 font-mono text-lg font-bold outline-none focus:border-vurgu focus:ring-2 focus:ring-vurgu/40"
            />
          </label>
        </div>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm font-semibold">Açıklama / Not</span>
          <textarea
            rows={2}
            maxLength={500}
            value={aciklama}
            onChange={(e) => setAciklama(e.target.value)}
            className="w-full resize-y rounded-xl border border-cizgi bg-zemin px-3 py-2.5 text-sm outline-none focus:border-vurgu focus:ring-2 focus:ring-vurgu/40"
          />
        </label>

        {hata && (
          <p role="alert" className="mt-3 rounded-lg border border-hata/40 bg-hata/10 px-3 py-2 text-sm text-hata">
            {hata}
          </p>
        )}

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onKapat}
            disabled={kaydediliyor}
            className="flex-1 rounded-xl border border-cizgi py-3 text-sm font-semibold text-soluk transition hover:text-white"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={kaydediliyor}
            className="flex-1 rounded-xl bg-vurgu py-3 text-sm font-bold text-white transition hover:bg-vurgu-acik disabled:opacity-60"
          >
            {kaydediliyor ? "Kaydediliyor…" : "Düzeltmeyi Kaydet"}
          </button>
        </div>
      </form>
    </div>
  );
}
