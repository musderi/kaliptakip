"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { donusNo, TAMIR_DURUM_ETIKET } from "@/lib/sevkiyat/sabitler";
import type { Donus, TamirDurumu } from "@/lib/sevkiyat/types";
import PersonelSecici from "../PersonelSecici";

function Kabuk({ id, children, onKapat }: { id: string; children: ReactNode; onKapat?: () => void }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-gece/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
      onMouseDown={(e) => e.target === e.currentTarget && onKapat?.()}
    >
      <div className="animasyon-giris max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-cizgi bg-kart p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        {children}
      </div>
    </div>
  );
}

function Ozet({ d }: { d: Donus }) {
  return (
    <div className="mt-3 rounded-xl border border-cizgi bg-zemin/50 p-3 text-sm text-metin">
      <p className="font-semibold text-white">
        {d.adet} adet {d.parca}
        {d.ring_capi ? ` (Ø${d.ring_capi})` : ""}
      </p>
      {d.ariza_turu && (
        <p className="text-soluk">
          Hata türü: <span className="text-metin">{d.ariza_turu}</span>
          {d.olasi_neden ? ` • Olası kök neden: ${d.olasi_neden}` : ""}
        </p>
      )}
    </div>
  );
}

function Hata({ mesaj }: { mesaj: string | null }) {
  if (!mesaj) return null;
  return (
    <p role="alert" className="mt-3 rounded-lg border border-hata/40 bg-hata/10 px-3 py-2 text-sm text-hata">
      {mesaj}
    </p>
  );
}

const girdi =
  "w-full rounded-xl border border-cizgi bg-zemin px-3 py-2.5 text-sm text-metin outline-none focus:border-vurgu focus:ring-2 focus:ring-vurgu/40";

/** Kök neden analizi (Prototip): kök neden + uygunsuz ürün kararı */
export function DegerlendirModal({
  donus,
  personel,
  nedenOnerileri,
  onKaydet,
  onKapat,
}: {
  donus: Donus;
  personel: string;
  nedenOnerileri: string[];
  onKaydet: (kokNeden: string, karar: "tamir" | "hurda", not: string, personel: string) => Promise<void>;
  onKapat: () => void;
}) {
  const [kok, setKok] = useState(donus.olasi_neden ?? "");
  const [karar, setKarar] = useState<"tamir" | "hurda">(donus.durum === "hurda" ? "hurda" : "tamir");
  const [not, setNot] = useState("");
  const [kisi, setKisi] = useState(personel);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (!kok.trim()) return setHata("Kök nedeni girin.");
    if (kisi.trim().length < 2) return setHata("Analizi yapan Prototip personelini seçin.");
    setMesgul(true);
    try {
      await onKaydet(kok.trim(), karar, not, kisi.trim());
    } catch (err) {
      setHata(err instanceof Error ? err.message : "Kaydedilemedi.");
      setMesgul(false);
    }
  }

  return (
    <Kabuk id="dn-deg" onKapat={mesgul ? undefined : onKapat}>
      <form onSubmit={gonder}>
        <p className="text-xs font-semibold uppercase tracking-wider text-vurgu-acik">Kök neden analizi (Prototip)</p>
        <h2 id="dn-deg" className="mt-0.5 text-xl font-extrabold text-white">
          {donusNo(donus.id, donus.created_at)}
        </h2>
        <Ozet d={donus} />
        <label className="mt-4 block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-soluk">Kök neden</span>
          <input list="dn-kok-oneri" value={kok} onChange={(e) => setKok(e.target.value)} maxLength={120} className={girdi} />
          <datalist id="dn-kok-oneri">
            {nedenOnerileri.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <fieldset className="mt-3">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-wider text-soluk">Uygunsuz ürün kararı</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["tamir", "hurda"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={karar === k}
                onClick={() => setKarar(k)}
                disabled={donus.durum === "hurda" && k === "tamir"}
                className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition disabled:opacity-40 ${
                  karar === k
                    ? k === "tamir"
                      ? "border-basari bg-basari/20 text-basari"
                      : "border-red-500 bg-red-600/25 text-red-200"
                    : "border-cizgi bg-zemin text-soluk hover:text-white"
                }`}
              >
                {k === "tamir" ? "🔧 Onarım (yeniden işleme)" : "✕ Hurda (ıskarta)"}
              </button>
            ))}
          </div>
          {karar === "hurda" && donus.tamir_durumu !== "hurda" && (
            <p className="mt-2 text-xs text-uyari">Hurda kararı hemen uygulanır; ürün uygunsuz stoktan kalıcı olarak düşülür.</p>
          )}
        </fieldset>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-soluk">Not (isteğe bağlı)</span>
          <textarea rows={2} value={not} onChange={(e) => setNot(e.target.value)} maxLength={1000} className={girdi} />
        </label>
        <div className="mt-3 rounded-xl border border-cizgi bg-zemin/40 p-3">
          <PersonelSecici deger={kisi} onDegis={setKisi} etiket="Analizi yapan" />
        </div>
        <Hata mesaj={hata} />
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onKapat} disabled={mesgul} className="flex-1 rounded-xl border border-cizgi py-3 text-sm font-semibold text-soluk hover:text-white">
            Vazgeç
          </button>
          <button type="submit" disabled={mesgul} className="flex-[2] rounded-xl bg-vurgu py-3 text-sm font-bold text-white hover:bg-vurgu-acik disabled:opacity-60">
            {mesgul ? "Kaydediliyor…" : "Analizi kaydet"}
          </button>
        </div>
      </form>
    </Kabuk>
  );
}

const ADIM_ACIKLAMA: Partial<Record<TamirDurumu, string>> = {
  tamirde: "Ürün onarıma alındı.",
  tamir_edildi: "Onarım tamamlandı. Geçici tahsis edilen malzemede ürün uygunsuz stoktan kullanılabilir stoğa geçer.",
  hurda: "Ürün hurdaya ayrılır ve envanterden kalıcı olarak düşülür.",
  teslim_edildi: "Onarılan ekipman parçası Sıcak Dövme birimine iade edildi.",
};

/** Onarım sürecinde bir sonraki adım */
export function TamirModal({
  donus,
  hedef,
  personel,
  onKaydet,
  onKapat,
}: {
  donus: Donus;
  hedef: TamirDurumu;
  personel: string;
  onKaydet: (not: string, personel: string) => Promise<void>;
  onKapat: () => void;
}) {
  const [not, setNot] = useState("");
  const [kisi, setKisi] = useState(personel);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (kisi.trim().length < 2) return setHata("İşlemi yapan Prototip personelini seçin.");
    setMesgul(true);
    try {
      await onKaydet(not, kisi.trim());
    } catch (err) {
      setHata(err instanceof Error ? err.message : "Kaydedilemedi.");
      setMesgul(false);
    }
  }

  return (
    <Kabuk id="dn-tamir" onKapat={mesgul ? undefined : onKapat}>
      <form onSubmit={gonder}>
        <p className="text-xs font-semibold uppercase tracking-wider text-vurgu-acik">Onarım süreci</p>
        <h2 id="dn-tamir" className="mt-0.5 text-xl font-extrabold text-white">
          {TAMIR_DURUM_ETIKET[hedef]}
        </h2>
        <Ozet d={donus} />
        <p className={`mt-3 text-sm ${hedef === "hurda" ? "text-uyari" : "text-soluk"}`}>{ADIM_ACIKLAMA[hedef]}</p>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-soluk">Not (isteğe bağlı)</span>
          <textarea
            rows={2}
            value={not}
            onChange={(e) => setNot(e.target.value)}
            maxLength={1000}
            placeholder={hedef === "tamir_edildi" ? "ör. Kaynak + taşlama yapıldı, ölçü kontrolü uygun" : ""}
            className={girdi}
          />
        </label>
        <div className="mt-3 rounded-xl border border-cizgi bg-zemin/40 p-3">
          <PersonelSecici deger={kisi} onDegis={setKisi} etiket="İşlemi yapan" />
        </div>
        <Hata mesaj={hata} />
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onKapat} disabled={mesgul} className="flex-1 rounded-xl border border-cizgi py-3 text-sm font-semibold text-soluk hover:text-white">
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={mesgul}
            className={`flex-[2] rounded-xl py-3 text-sm font-bold disabled:opacity-60 ${
              hedef === "hurda" ? "bg-red-600 text-white hover:bg-red-500" : "bg-basari text-gece hover:brightness-110"
            }`}
          >
            {mesgul ? "Kaydediliyor…" : `✓ ${TAMIR_DURUM_ETIKET[hedef]}`}
          </button>
        </div>
      </form>
    </Kabuk>
  );
}
