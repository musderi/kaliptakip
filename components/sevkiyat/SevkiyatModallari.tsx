"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { tarihYaz } from "@/lib/format";
import {
  belgeNo,
  SOZLESME_MADDELERI,
  SOZLESME_SONU,
  SOZLESME_SURUMU,
  TESLIM_ALAN_BIRIM,
  TESLIM_EDEN_BIRIM,
} from "@/lib/sevkiyat/sabitler";
import type { Sevkiyat, SevkiyatKimlik } from "@/lib/sevkiyat/types";
import PersonelSecici from "../PersonelSecici";

function Kabuk({ baslikId, children, onArkaPlan }: { baslikId: string; children: ReactNode; onArkaPlan?: () => void }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-gece/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={baslikId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onArkaPlan?.();
      }}
    >
      <div className="animasyon-giris max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-cizgi bg-kart p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        {children}
      </div>
    </div>
  );
}

/** Girişte iki taraf sorulur: teslim eden (Prototip) ve teslim alan (Sıcak Dövme) */
export function SevkiyatKimlikModal({
  baslangic,
  kapatilabilir,
  onOnayla,
  onKapat,
  onPanelSecimi,
}: {
  baslangic: SevkiyatKimlik;
  kapatilabilir: boolean;
  onOnayla: (k: SevkiyatKimlik) => void;
  onKapat: () => void;
  onPanelSecimi: () => void;
}) {
  const [eden, setEden] = useState(baslangic.teslimEden);
  const [alan, setAlan] = useState(baslangic.teslimAlan);
  const [denendi, setDenendi] = useState(false);
  const edenTamam = eden.trim().length >= 2;
  const alanTamam = alan.trim().length >= 2;

  function gonder(e: FormEvent) {
    e.preventDefault();
    setDenendi(true);
    if (!edenTamam || !alanTamam) return;
    const temiz = (t: string) => t.trim().replace(/\s+/g, " ");
    onOnayla({ teslimEden: temiz(eden), teslimAlan: temiz(alan) });
  }

  return (
    <Kabuk baslikId="sv-kimlik" onArkaPlan={kapatilabilir ? onKapat : undefined}>
      <form onSubmit={gonder}>
        <p className="text-xs font-semibold uppercase tracking-wider text-vurgu-acik">Kalıp Dış Sevkiyat</p>
        <h2 id="sv-kimlik" className="mt-0.5 text-xl font-extrabold text-white">
          Prototip ve Sıcak Dövme yetkilisi
        </h2>
        <p className="mt-1 text-sm text-soluk">
          İşlemi yapan Prototip personelini ve {TESLIM_ALAN_BIRIM} çalışanını girin. Sevkte Prototip teslim eden, iadede
          teslim alan taraftır; zimmet tutanağı, iade / uygunsuzluk kayıtları ve geçmiş bu adlarla oluşturulur.
        </p>

        {/* Teslim eden */}
        <div
          className={`mt-5 rounded-xl border bg-zemin/40 p-3 ${
            denendi && !edenTamam ? "border-uyari" : "border-cizgi"
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-krem">1 · Prototip personeli</span>
            <span className="rounded-md bg-lapis px-2 py-0.5 text-xs font-bold text-krem">Birim: {TESLIM_EDEN_BIRIM}</span>
          </div>
          <PersonelSecici deger={eden} onDegis={setEden} vurgula={denendi && !edenTamam} etiket="Prototip personeli" />
          {denendi && !edenTamam && (
            <p className="mt-2 text-sm text-uyari">Malzemeyi teslim eden Prototip personelini seçin.</p>
          )}
        </div>

        {/* Teslim alan */}
        <div
          className={`mt-3 rounded-xl border bg-zemin/40 p-3 ${
            denendi && !alanTamam ? "border-uyari" : "border-cizgi"
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="sv-ad" className="text-xs font-bold uppercase tracking-wider text-krem">
              2 · Sıcak Dövme çalışanı
            </label>
            <span className="rounded-md bg-mor/50 px-2 py-0.5 text-xs font-bold text-krem">Birim: {TESLIM_ALAN_BIRIM}</span>
          </div>
          <input
            id="sv-ad"
            type="text"
            autoComplete="name"
            maxLength={80}
            value={alan}
            onChange={(e) => setAlan(e.target.value)}
            placeholder="Sıcak Dövme çalışanının adı soyadı"
            className={`w-full rounded-xl border bg-zemin px-4 py-3 text-base text-metin outline-none focus:ring-2 ${
              denendi && !alanTamam ? "border-uyari focus:ring-uyari/40" : "border-cizgi focus:border-vurgu focus:ring-vurgu/40"
            }`}
          />
          {denendi && !alanTamam && <p className="mt-2 text-sm text-uyari">Teslim alan çalışanın adını yazın.</p>}
        </div>

        <button
          type="submit"
          className="mt-5 w-full rounded-xl bg-vurgu py-3 text-base font-bold text-white shadow-lg shadow-vurgu/25 transition hover:bg-vurgu-acik"
        >
          {kapatilabilir ? "Kaydet" : "Devam"}
        </button>
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={kapatilabilir ? onKapat : onPanelSecimi}
            className="text-sm font-semibold text-soluk hover:text-white"
          >
            {kapatilabilir ? "Vazgeç" : "← Panel seçimine dön"}
          </button>
        </div>
      </form>
    </Kabuk>
  );
}

/** "Okudum, onaylıyorum" zimmet ve kullanım şartları */
export function SozlesmeModal({ ad, onOnayla, onKapat }: { ad: string; onOnayla: () => void; onKapat: () => void }) {
  const maddeler = SOZLESME_MADDELERI[SOZLESME_SURUMU];
  return (
    <Kabuk baslikId="sv-sozlesme" onArkaPlan={onKapat}>
      <p className="text-xs font-semibold uppercase tracking-wider text-vurgu-acik">Zimmet ve kullanım şartları ({SOZLESME_SURUMU})</p>
      <h2 id="sv-sozlesme" className="mt-0.5 text-xl font-extrabold text-white">
        Zimmet Teslim Beyanı
      </h2>
      <p className="mt-3 text-sm text-metin">
        Ben, <strong className="text-white">{ad}</strong>, {TESLIM_ALAN_BIRIM} birimi adına {TESLIM_EDEN_BIRIM}nden geçici
        tahsis kapsamında zimmetime aldığım malzemeyle ilgili olarak;
      </p>
      <ol className="mt-3 space-y-2">
        {maddeler.map((m, i) => (
          <li key={i} className="flex gap-3 rounded-xl border border-cizgi bg-zemin/50 p-3 text-sm text-metin">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lapis text-xs font-bold text-white">
              {i + 1}
            </span>
            <span>{m}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm font-semibold text-krem">{SOZLESME_SONU.charAt(0).toLocaleUpperCase("tr-TR") + SOZLESME_SONU.slice(1)}</p>
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onKapat}
          className="flex-1 rounded-xl border border-cizgi py-3 text-sm font-semibold text-soluk transition hover:text-white"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={onOnayla}
          className="flex-[2] rounded-xl bg-basari py-3 text-sm font-bold text-gece transition hover:brightness-110"
        >
          ✓ Okudum, onaylıyorum
        </button>
      </div>
    </Kabuk>
  );
}

/** Prototip birimi onayı: onaylayan Prototip personeli seçilir */
export function PrototipOnayModal({
  sevkiyat,
  baslangic,
  onOnayla,
  onKapat,
}: {
  sevkiyat: Sevkiyat;
  baslangic: string;
  onOnayla: (personel: string) => Promise<void>;
  onKapat: () => void;
}) {
  const [personel, setPersonel] = useState(baslangic);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (personel.trim().length < 2) return setHata("Onaylayan Prototip personelini seçin.");
    setMesgul(true);
    try {
      await onOnayla(personel.trim());
    } catch (err) {
      setHata(err instanceof Error ? err.message : "Onay kaydedilemedi.");
      setMesgul(false);
    }
  }

  return (
    <Kabuk baslikId="sv-onay" onArkaPlan={mesgul ? undefined : onKapat}>
      <form onSubmit={gonder}>
        <p className="text-xs font-semibold uppercase tracking-wider text-vurgu-acik">{TESLIM_EDEN_BIRIM} onayı</p>
        <h2 id="sv-onay" className="mt-0.5 text-xl font-extrabold text-white">
          {belgeNo(sevkiyat.id, sevkiyat.created_at)}
        </h2>
        <div className="mt-3 rounded-xl border border-cizgi bg-zemin/50 p-3 text-sm text-metin">
          <p className="font-semibold text-white">
            {sevkiyat.adet} adet {sevkiyat.parca}
            {sevkiyat.ring_capi ? ` (Ø${sevkiyat.ring_capi})` : ""}
          </p>
          <p className="text-soluk">
            {sevkiyat.olcu_grubu} / {sevkiyat.kategori}
          </p>
          <p className="mt-1">
            Teslim alan: <strong>{sevkiyat.teslim_alan}</strong> ({sevkiyat.teslim_alan_birim}) • {tarihYaz(sevkiyat.created_at)}
          </p>
          {sevkiyat.teslim_eden && (
            <p>
              Teslim eden: <strong>{sevkiyat.teslim_eden}</strong> ({sevkiyat.teslim_eden_birim})
            </p>
          )}
        </div>
        <div className="mt-4 rounded-xl border border-cizgi bg-zemin/40 p-3">
          <PersonelSecici deger={personel} onDegis={(v) => { setPersonel(v); setHata(null); }} />
        </div>
        <p className="mt-3 text-xs text-soluk">
          Onaylayarak bu malzemenin {TESLIM_EDEN_BIRIM}nden teslim edildiğini onaylarsınız. Onay geri alınamaz ve tutanağa
          adınızla işlenir.
        </p>
        {hata && (
          <p role="alert" className="mt-3 rounded-lg border border-hata/40 bg-hata/10 px-3 py-2 text-sm text-hata">
            {hata}
          </p>
        )}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onKapat}
            disabled={mesgul}
            className="flex-1 rounded-xl border border-cizgi py-3 text-sm font-semibold text-soluk transition hover:text-white"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={mesgul}
            className="flex-[2] rounded-xl bg-basari py-3 text-sm font-bold text-gece transition hover:brightness-110 disabled:opacity-60"
          >
            {mesgul ? "Kaydediliyor…" : "✓ Prototip birimi olarak onayla"}
          </button>
        </div>
      </form>
    </Kabuk>
  );
}

/** Geçmişten sevkiyat silme onayı */
export function SilmeOnayModal({
  sevkiyat,
  onSil,
  onKapat,
}: {
  sevkiyat: Sevkiyat;
  onSil: () => Promise<void>;
  onKapat: () => void;
}) {
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const no = belgeNo(sevkiyat.id, sevkiyat.created_at);

  async function sil() {
    setMesgul(true);
    try {
      await onSil();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Sevkiyat silinemedi.");
      setMesgul(false);
    }
  }

  return (
    <Kabuk baslikId="sv-sil" onArkaPlan={mesgul ? undefined : onKapat}>
      <p className="text-xs font-semibold uppercase tracking-wider text-red-300">Sevk kaydını sil</p>
      <h2 id="sv-sil" className="mt-0.5 text-xl font-extrabold text-white">
        {no} silinsin mi?
      </h2>
      <div className="mt-3 rounded-xl border border-cizgi bg-zemin/50 p-3 text-sm text-metin">
        <p className="font-semibold text-white">
          {sevkiyat.adet} adet {sevkiyat.parca}
          {sevkiyat.ring_capi ? ` (Ø${sevkiyat.ring_capi})` : ""}
        </p>
        <p className="text-soluk">
          {sevkiyat.olcu_grubu} / {sevkiyat.kategori} • {tarihYaz(sevkiyat.created_at)}
        </p>
        <p className="mt-1">
          {sevkiyat.teslim_eden ?? sevkiyat.teslim_eden_birim} → {sevkiyat.teslim_alan} ({sevkiyat.teslim_alan_birim})
        </p>
      </div>
      {sevkiyat.prototip_onay && (
        <p className="mt-3 rounded-lg border border-uyari/60 bg-uyari/10 px-3 py-2 text-sm text-uyari">
          Bu sevkiyat {sevkiyat.prototip_onaylayan} tarafından onaylanmış bir teslim kaydıdır.
        </p>
      )}
      <p className="mt-3 text-sm text-soluk">
        Kayıt ve izlenebilirlik etiketi fotoğrafı <strong className="text-red-300">kalıcı olarak</strong> silinir; bu işlem geri alınamaz.
        Gerekirse silmeden önce &quot;Zimmet tutanağı&quot; ile bir kopyasını indirin.
      </p>
      {hata && (
        <p role="alert" className="mt-3 rounded-lg border border-hata/40 bg-hata/10 px-3 py-2 text-sm text-hata">
          {hata}
        </p>
      )}
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onKapat}
          disabled={mesgul}
          className="flex-1 rounded-xl border border-cizgi py-3 text-sm font-semibold text-soluk transition hover:text-white"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={sil}
          disabled={mesgul}
          className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-bold text-white transition hover:bg-red-500 disabled:opacity-60"
        >
          {mesgul ? "Siliniyor…" : "Kalıcı olarak sil"}
        </button>
      </div>
    </Kabuk>
  );
}
