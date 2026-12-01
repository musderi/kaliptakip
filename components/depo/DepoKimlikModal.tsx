"use client";

import { useState, type FormEvent } from "react";
import { VARDIYALAR, type Vardiya } from "@/lib/depo/sabitler";
import type { DepoKimlik } from "@/lib/depo/types";
import PersonelSecici from "../PersonelSecici";

interface Props {
  baslangic: DepoKimlik;
  /** Kimlik zaten varsa (değiştirme) kapatılabilir */
  kapatilabilir: boolean;
  onOnayla: (kimlik: DepoKimlik) => void;
  onKapat: () => void;
  onPanelSecimi: () => void;
}

/** Depo paneline girmeden önce işlemi yapacak kişinin adı ve vardiyası */
export default function DepoKimlikModal({ baslangic, kapatilabilir, onOnayla, onKapat, onPanelSecimi }: Props) {
  const [personel, setPersonel] = useState(baslangic.personel);
  const [vardiya, setVardiya] = useState<Vardiya>(baslangic.vardiya);
  const [uyari, setUyari] = useState(false);
  const gecerli = personel.trim().length >= 2;

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (!gecerli) {
      setUyari(true);
      return;
    }
    onOnayla({ personel: personel.trim(), vardiya });
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-gece/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kimlik-baslik"
    >
      <form
        onSubmit={gonder}
        className="animasyon-giris w-full max-w-md rounded-t-2xl border border-cizgi bg-kart p-5 shadow-2xl sm:rounded-2xl sm:p-6"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-vurgu-acik">Depo ve Bitmiş İş Takip</p>
        <h2 id="kimlik-baslik" className="mt-0.5 text-xl font-extrabold text-white">
          İşlemi yapan kişi
        </h2>
        <p className="mt-1 text-sm text-soluk">
          Depoda yapacağınız her giriş, çıkış ve düzeltme işlem geçmişine bu adla kaydedilir.
        </p>

        <div className="mt-5 rounded-xl border border-cizgi bg-zemin/40 p-3">
          <PersonelSecici
            deger={personel}
            onDegis={(ad) => {
              setPersonel(ad);
              if (ad) setUyari(false);
            }}
            vurgula={uyari}
          />
        </div>

        <fieldset className="mt-4">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-soluk">Vardiya</legend>
          <div className="grid grid-cols-2 gap-2">
            {VARDIYALAR.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVardiya(v)}
                aria-pressed={vardiya === v}
                className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                  vardiya === v
                    ? "border-vurgu bg-gradient-to-r from-vurgu to-lapis text-white"
                    : "border-cizgi bg-zemin text-soluk hover:text-white"
                }`}
              >
                {v === "Gündüz" ? "☀ Gündüz" : "☾ Gece"}
              </button>
            ))}
          </div>
        </fieldset>

        {uyari && !gecerli && (
          <p role="alert" className="mt-3 text-sm text-uyari">
            Devam etmek için adınızı seçin veya yazın.
          </p>
        )}

        <button
          type="submit"
          className="mt-5 w-full rounded-xl bg-vurgu py-3 text-base font-bold text-white shadow-lg shadow-vurgu/25 transition hover:bg-vurgu-acik"
        >
          {kapatilabilir ? "Kaydet" : "Panele Gir"}
        </button>
        <div className="mt-3 flex justify-center">
          {kapatilabilir ? (
            <button type="button" onClick={onKapat} className="text-sm font-semibold text-soluk hover:text-white">
              Vazgeç
            </button>
          ) : (
            <button type="button" onClick={onPanelSecimi} className="text-sm font-semibold text-soluk hover:text-white">
              ← Panel seçimine dön
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
