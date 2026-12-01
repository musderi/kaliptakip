"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  farkYaz,
  gorecelZaman,
  olcuCozumle,
  olcuYaz,
  sonrakiOlcu,
  tamSayiCozumle,
  tarihYaz,
} from "@/lib/format";
import type { Islem, IslemDuzeltme, Kalip, KalipDurum, YeniIslem } from "@/lib/types";
import DuzeltModal from "./DuzeltModal";

interface Props {
  kalip: Kalip;
  durum: KalipDurum | undefined;
  gecmis: Islem[];
  gecmisYukleniyor: boolean;
  personel: string;
  onPersonelGerekli: () => void;
  onKaydet: (yeni: YeniIslem, tabanId: number | null) => Promise<void>;
  onDuzelt: (id: number, degisiklik: IslemDuzeltme) => Promise<void>;
  onSil: (islem: Islem) => Promise<void>;
}

export default function KalipDetay({
  kalip,
  durum,
  gecmis,
  gecmisYukleniyor,
  personel,
  onPersonelGerekli,
  onKaydet,
  onDuzelt,
  onSil,
}: Props) {
  const hamil = kalip.kategori === "dikey_hamil";
  const sonId = durum?.son_islem_id ?? null;
  const sonOlcu = durum?.son_olcu_mm ?? null;
  const sonCekirdek = durum?.son_cekirdek_no ?? null;
  const hedefOlcu = sonOlcu !== null ? sonrakiOlcu(sonOlcu) : null;
  const oneriCekirdek = sonCekirdek !== null ? sonCekirdek + 1 : 1;

  // ---- Form durumu ----
  const [cekirdekGirdi, setCekirdekGirdi] = useState(String(oneriCekirdek));
  const [olcuGirdi, setOlcuGirdi] = useState(hedefOlcu !== null ? olcuYaz(hedefOlcu) : "");
  const [aciklama, setAciklama] = useState("");
  const [tabanId, setTabanId] = useState<number | null>(sonId);
  const [kirli, setKirli] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [formHata, setFormHata] = useState<string | null>(null);
  const [duzeltilen, setDuzeltilen] = useState<Islem | null>(null);
  const [siliniyor, setSiliniyor] = useState<number | null>(null);

  const onerileriUygula = useCallback(() => {
    setCekirdekGirdi(String(oneriCekirdek));
    setOlcuGirdi(hedefOlcu !== null ? olcuYaz(hedefOlcu) : "");
    setTabanId(sonId);
    setFormHata(null);
  }, [oneriCekirdek, hedefOlcu, sonId]);

  // Kalıbın son durumu değiştiğinde (ilk yükleme, kayıt, başka cihaz) form
  // kullanıcı tarafından değiştirilmemişse önerileri tazele.
  useEffect(() => {
    if (!kirli) onerileriUygula();
  }, [kirli, onerileriUygula]);

  const bayat = kirli && tabanId !== sonId;

  async function kaydet(e: FormEvent) {
    e.preventDefault();
    setFormHata(null);

    if (personel.trim().length < 2) {
      onPersonelGerekli();
      setFormHata("Lütfen önce işlemi yapan personeli seçin.");
      return;
    }

    const olcu = olcuCozumle(olcuGirdi);
    if (olcu === null) {
      setFormHata("Geçerli bir ölçü girin (ör. 42.1 veya 42,1).");
      return;
    }

    let cekirdek: number | null = null;
    if (hamil) {
      cekirdek = tamSayiCozumle(cekirdekGirdi);
      if (cekirdek === null) {
        setFormHata("Geçerli bir çekirdek numarası girin.");
        return;
      }
    }

    const uyarilar: string[] = [];
    if (sonOlcu !== null && olcu <= sonOlcu)
      uyarilar.push(`• Girilen ölçü (${olcuYaz(olcu)} mm) mevcut ölçüden (${olcuYaz(sonOlcu)} mm) büyük değil.`);
    if (sonOlcu !== null && olcu - sonOlcu > 1)
      uyarilar.push(`• Ölçü farkı çok büyük: ${farkYaz(olcu - sonOlcu)} mm.`);
    if (hamil && cekirdek !== null && sonCekirdek !== null && cekirdek <= sonCekirdek)
      uyarilar.push(`• Çekirdek no (${cekirdek}) son çekirdekten (${sonCekirdek}) büyük değil.`);
    if (
      uyarilar.length > 0 &&
      !window.confirm(`Dikkat:\n${uyarilar.join("\n")}\n\nYine de kaydedilsin mi?`)
    ) {
      return;
    }

    setKaydediliyor(true);
    try {
      await onKaydet(
        {
          kalip_kod: kalip.kod,
          cekirdek_no: cekirdek,
          olcu_mm: olcu,
          personel: personel.trim(),
          aciklama: aciklama.trim() || null,
        },
        tabanId,
      );
      setAciklama("");
      setKirli(false);
    } catch (err) {
      setFormHata(err instanceof Error ? err.message : "Kayıt başarısız.");
    } finally {
      setKaydediliyor(false);
    }
  }

  async function sil(islem: Islem) {
    const metin =
      `${kalip.ad} için son kayıt silinecek:\n\n` +
      `Tarih: ${tarihYaz(islem.created_at)}\n` +
      (hamil ? `Çekirdek No: ${islem.cekirdek_no ?? "—"}\n` : "") +
      `Ölçü: ${olcuYaz(islem.olcu_mm)} mm\n` +
      `Personel: ${islem.personel}\n\nEmin misiniz?`;
    if (!window.confirm(metin)) return;
    setSiliniyor(islem.id);
    try {
      await onSil(islem);
    } finally {
      setSiliniyor(null);
    }
  }

  const sonIslem = gecmis[0];

  return (
    <section className="animasyon-giris flex flex-col gap-4">
      {/* Başlık */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-vurgu-acik">
            {hamil ? "Dikey Hamil" : "Ağız Büzme Kalıbı"}
          </p>
          <h2 className="text-2xl font-extrabold text-white">{kalip.ad}</h2>
        </div>
        {durum?.son_islem_tarihi && (
          <p className="text-xs text-soluk">
            Son işlem: <span className="text-metin">{tarihYaz(durum.son_islem_tarihi)}</span>
            {" • "}
            {durum.son_personel}
          </p>
        )}
      </div>

      {/* Özet kartları */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {hamil ? (
          <OzetKart
            baslik="Son Takılan Çekirdek"
            deger={sonCekirdek !== null ? `${sonCekirdek} Nolu Çekirdek` : "—"}
            alt={sonCekirdek === null ? "Henüz çekirdek kaydı yok" : `${durum?.islem_sayisi ?? 0} işlem kayıtlı`}
          />
        ) : (
          <OzetKart
            baslik="Son İşlem"
            deger={durum?.son_islem_tarihi ? gorecelZaman(durum.son_islem_tarihi) : "—"}
            alt={durum?.son_islem_tarihi ? `${durum.islem_sayisi} işlem kayıtlı` : "Henüz kayıt yok"}
          />
        )}
        <OzetKart
          baslik="Anlık Mevcut Ölçü"
          deger={sonOlcu !== null ? `${olcuYaz(sonOlcu)} mm` : "—"}
          alt={sonOlcu === null ? "İlk ölçüyü elle girin" : undefined}
        />
        <OzetKart
          baslik="Sonraki Hedef Ölçü (+0,1 mm)"
          deger={hedefOlcu !== null ? `${olcuYaz(hedefOlcu)} mm` : "—"}
          vurgulu
        />
      </div>

      {/* Yeni kayıt formu */}
      <form onSubmit={kaydet} className="rounded-2xl border border-cizgi bg-kart p-4 sm:p-5">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-soluk">
          <span className="h-2 w-2 rounded-full bg-vurgu" />
          Yeni Kayıt
        </h3>

        {bayat && (
          <div className="mb-4 flex flex-col gap-2 rounded-xl border border-uyari/50 bg-uyari/10 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span>Bu kalıba başka bir cihazdan yeni kayıt girildi. Önerilen değerler değişti.</span>
            <button
              type="button"
              onClick={() => {
                setKirli(false);
              }}
              className="shrink-0 rounded-lg bg-uyari px-3 py-1.5 font-semibold text-zemin"
            >
              Önerileri Uygula
            </button>
          </div>
        )}

        <div className={`grid gap-3 ${hamil ? "sm:grid-cols-2" : ""}`}>
          {hamil && (
            <Alan etiket="Çekirdek No" ipucu={`Öneri: ${oneriCekirdek}`} htmlFor="cekirdek">
              <input
                id="cekirdek"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={cekirdekGirdi}
                onChange={(e) => {
                  setCekirdekGirdi(e.target.value);
                  setKirli(true);
                }}
                className="w-full rounded-xl border border-cizgi bg-zemin px-4 py-3 font-mono text-xl font-bold outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40"
              />
            </Alan>
          )}
          <Alan
            etiket="İşlenen Yeni Ölçü (mm)"
            ipucu={hedefOlcu !== null ? `Öneri: ${olcuYaz(hedefOlcu)}` : "İlk kayıt"}
            htmlFor="olcu"
          >
            <div className="relative">
              <input
                id="olcu"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="ör. 42,1"
                value={olcuGirdi}
                onChange={(e) => {
                  setOlcuGirdi(e.target.value);
                  setKirli(true);
                }}
                className="w-full rounded-xl border border-cizgi bg-zemin px-4 py-3 pr-14 font-mono text-xl font-bold outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40"
              />
              <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-soluk">
                mm
              </span>
            </div>
          </Alan>
        </div>

        <div className="mt-3">
          <Alan etiket="Açıklama / Not" ipucu="İsteğe bağlı" htmlFor="aciklama">
            <textarea
              id="aciklama"
              rows={2}
              maxLength={500}
              value={aciklama}
              onChange={(e) => {
                setAciklama(e.target.value);
                setKirli(true);
              }}
              placeholder="ör. Kaynak sonrası taşlandı"
              className="w-full resize-y rounded-xl border border-cizgi bg-zemin px-4 py-3 text-sm outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40"
            />
          </Alan>
        </div>

        {formHata && (
          <p role="alert" className="mt-3 rounded-lg border border-hata/40 bg-hata/10 px-3 py-2 text-sm text-hata">
            {formHata}
          </p>
        )}

        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-soluk">
            Kaydeden:{" "}
            {personel ? (
              <span className="font-semibold text-metin">{personel}</span>
            ) : (
              <button type="button" onClick={onPersonelGerekli} className="font-semibold text-uyari underline">
                personel seçilmedi
              </button>
            )}
          </p>
          <div className="flex gap-2">
            {kirli && (
              <button
                type="button"
                onClick={() => {
                  setAciklama("");
                  setKirli(false);
                }}
                className="rounded-xl border border-cizgi px-4 py-3 text-sm font-semibold text-soluk transition hover:text-white"
              >
                Sıfırla
              </button>
            )}
            <button
              type="submit"
              disabled={kaydediliyor}
              className="flex-1 rounded-xl bg-vurgu px-8 py-3 text-base font-bold text-white shadow-lg shadow-vurgu/20 transition hover:bg-vurgu-acik active:scale-[0.99] disabled:opacity-60 sm:flex-none"
            >
              {kaydediliyor ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        </div>
      </form>

      {/* İşlem geçmişi */}
      <div className="rounded-2xl border border-cizgi bg-kart">
        <div className="flex items-center justify-between border-b border-cizgi px-4 py-3 sm:px-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-soluk">İşlem Geçmişi</h3>
          <span className="text-xs text-soluk">{gecmis.length} kayıt</span>
        </div>

        {gecmisYukleniyor && gecmis.length === 0 ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-cizgi/50" />
            ))}
          </div>
        ) : gecmis.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-soluk">
            Bu kalıp için henüz kayıt yok. İlk kaydı yukarıdaki formdan girebilirsiniz.
          </p>
        ) : (
          <>
            {/* Masaüstü tablo */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-soluk">
                    <th className="px-5 py-2.5 font-semibold">Tarih / Saat</th>
                    {hamil && <th className="px-3 py-2.5 font-semibold">Çekirdek No</th>}
                    <th className="px-3 py-2.5 font-semibold">İşlenen Ölçü</th>
                    <th className="px-3 py-2.5 font-semibold">Personel</th>
                    <th className="px-3 py-2.5 font-semibold">Açıklama</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {gecmis.map((islem, idx) => {
                    const onceki = gecmis[idx + 1];
                    const son = islem.id === sonIslem?.id;
                    return (
                      <tr
                        key={islem.id}
                        className={`border-t border-cizgi/60 ${son ? "bg-vurgu/5" : ""}`}
                      >
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-metin/90">
                          {tarihYaz(islem.created_at)}
                          {islem.updated_at && (
                            <span className="ml-1 text-[10px] text-uyari" title={`Düzeltildi: ${tarihYaz(islem.updated_at)}`}>
                              (düzeltildi)
                            </span>
                          )}
                        </td>
                        {hamil && (
                          <td className="px-3 py-3 font-mono font-bold">#{islem.cekirdek_no ?? "—"}</td>
                        )}
                        <td className="whitespace-nowrap px-3 py-3 font-mono">
                          <span className="font-bold text-white">{olcuYaz(islem.olcu_mm)} mm</span>
                          {onceki && <FarkRozeti fark={islem.olcu_mm - onceki.olcu_mm} />}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">{islem.personel}</td>
                        <td className="max-w-xs px-3 py-3 text-soluk">
                          <span className="line-clamp-2 break-words">{islem.aciklama || "—"}</span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          {son && (
                            <SonKayitIslemleri
                              siliniyor={siliniyor === islem.id}
                              onDuzelt={() => setDuzeltilen(islem)}
                              onSil={() => sil(islem)}
                            />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobil kartlar */}
            <ul className="divide-y divide-cizgi/60 md:hidden">
              {gecmis.map((islem, idx) => {
                const onceki = gecmis[idx + 1];
                const son = islem.id === sonIslem?.id;
                return (
                  <li key={islem.id} className={`px-4 py-3 ${son ? "bg-vurgu/5" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono text-base">
                          {hamil && (
                            <span className="mr-2 font-bold text-vurgu-acik">#{islem.cekirdek_no ?? "—"}</span>
                          )}
                          <span className="font-bold text-white">{olcuYaz(islem.olcu_mm)} mm</span>
                          {onceki && <FarkRozeti fark={islem.olcu_mm - onceki.olcu_mm} />}
                        </div>
                        <div className="mt-0.5 text-xs text-soluk">
                          {tarihYaz(islem.created_at)} • <span className="text-metin">{islem.personel}</span>
                          {islem.updated_at && <span className="ml-1 text-uyari">(düzeltildi)</span>}
                        </div>
                        {islem.aciklama && (
                          <p className="mt-1 break-words text-sm text-soluk">{islem.aciklama}</p>
                        )}
                      </div>
                      {son && (
                        <SonKayitIslemleri
                          siliniyor={siliniyor === islem.id}
                          onDuzelt={() => setDuzeltilen(islem)}
                          onSil={() => sil(islem)}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      {duzeltilen && (
        <DuzeltModal
          islem={duzeltilen}
          hamil={hamil}
          kalipAd={kalip.ad}
          onKapat={() => setDuzeltilen(null)}
          onKaydet={async (degisiklik) => {
            await onDuzelt(duzeltilen.id, degisiklik);
            setDuzeltilen(null);
          }}
        />
      )}
    </section>
  );
}

function OzetKart({
  baslik,
  deger,
  alt,
  vurgulu,
}: {
  baslik: string;
  deger: string;
  alt?: string;
  vurgulu?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        vurgulu ? "border-vurgu/60 bg-gradient-to-br from-vurgu/25 to-kart" : "border-cizgi bg-kart"
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-soluk">{baslik}</p>
      <p
        className={`mt-1.5 font-mono text-2xl font-extrabold sm:text-xl xl:text-2xl ${vurgulu ? "text-white" : "text-metin"}`}
      >
        {deger}
      </p>
      {alt && <p className="mt-1 text-xs text-soluk">{alt}</p>}
    </div>
  );
}

function Alan({
  etiket,
  ipucu,
  htmlFor,
  children,
}: {
  etiket: string;
  ipucu?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-semibold text-metin">
          {etiket}
        </label>
        {ipucu && <span className="text-xs text-soluk">{ipucu}</span>}
      </div>
      {children}
    </div>
  );
}

function FarkRozeti({ fark }: { fark: number }) {
  const y = Math.round(fark * 1000) / 1000;
  const renk = y === 0.1 ? "text-basari" : y <= 0 ? "text-hata" : "text-uyari";
  return <span className={`ml-2 text-xs font-semibold ${renk}`}>{farkYaz(y)}</span>;
}

function SonKayitIslemleri({
  siliniyor,
  onDuzelt,
  onSil,
}: {
  siliniyor: boolean;
  onDuzelt: () => void;
  onSil: () => void;
}) {
  return (
    <div className="flex shrink-0 gap-1.5">
      <button
        type="button"
        onClick={onDuzelt}
        className="rounded-lg border border-cizgi px-2.5 py-1.5 text-xs font-semibold text-metin transition hover:border-vurgu hover:text-white"
      >
        Düzelt
      </button>
      <button
        type="button"
        onClick={onSil}
        disabled={siliniyor}
        className="rounded-lg border border-hata/40 px-2.5 py-1.5 text-xs font-semibold text-hata transition hover:bg-hata/15 disabled:opacity-50"
      >
        {siliniyor ? "…" : "Sil"}
      </button>
    </div>
  );
}
