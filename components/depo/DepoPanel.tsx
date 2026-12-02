"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { depoOku, depoYaz } from "@/lib/depolama";
import { DEPO_KATEGORILERI, OLCU_GRUPLARI, RING_KATEGORISI, varsayilanVardiya, type Vardiya } from "@/lib/depo/sabitler";
import type { DepoHareket, DepoKalem, DepoKimlik } from "@/lib/depo/types";
import { degerAyarla, excelUygula, hareketleriGetir, kalemleriGetir, stokHareketi, tumHareketleriGetir } from "@/lib/depo/veri";
import { hareketMetni, kalemDurumu, kalemSirala, ringSetiSayisi } from "@/lib/depo/yardimci";
import { tarihYaz } from "@/lib/format";
import { DEPOLAMA } from "@/lib/sabitler";
import { getSupabase } from "@/lib/supabase";
import Bildirimler, { useBildirimler } from "../Bildirim";
import { DEPO_ALT_BASLIK } from "../Marka";
import ExcelIkon from "../ExcelIkon";
import UstBilgi from "../UstBilgi";
import DepoKalemSatiri, { satirIzgara } from "./DepoKalemSatiri";
import DepoKimlikModal from "./DepoKimlikModal";

const GECMIS_ADET = 300;

export default function DepoPanel({ onPanelDegistir }: { onPanelDegistir: () => void }) {
  const { liste: bildirimler, bildir, kapat } = useBildirimler();

  // ---- Kimlik (her girişte sorulur) ----
  const [kimlik, setKimlik] = useState<DepoKimlik | null>(null);
  const [kimlikAcik, setKimlikAcik] = useState(true);
  const [kimlikTaslak, setKimlikTaslak] = useState<DepoKimlik | null>(null);
  const [aciklama, setAciklama] = useState("");

  // ---- Seçim ----
  const [grup, setGrup] = useState<string>("155 MM");
  const [kategori, setKategori] = useState<string>(DEPO_KATEGORILERI[0]);
  const [sadeceGrup, setSadeceGrup] = useState(false);

  // ---- Veri ----
  const [kalemler, setKalemler] = useState<DepoKalem[]>([]);
  const [hareketler, setHareketler] = useState<DepoHareket[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [canli, setCanli] = useState(false);
  const [mesgul, setMesgul] = useState<Set<number>>(new Set());
  const [excelMesgul, setExcelMesgul] = useState<string | null>(null);
  const dosyaRef = useRef<HTMLInputElement>(null);
  const grupSeridi = useRef<HTMLDivElement>(null);

  // Telefonda yatay kaydırılan ölçü grubu şeridinde seçili grubu görünür yap
  useEffect(() => {
    const seridi = grupSeridi.current;
    const btn = seridi?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (seridi && btn && seridi.scrollWidth > seridi.clientWidth) {
      seridi.scrollTo({ left: btn.offsetLeft - (seridi.clientWidth - btn.offsetWidth) / 2, behavior: "smooth" });
    }
  }, [grup]);

  useEffect(() => {
    const p = depoOku(DEPOLAMA.personel) ?? "";
    const v = depoOku(DEPOLAMA.vardiya);
    setKimlikTaslak({
      personel: p,
      vardiya: v === "Gündüz" || v === "Gece" ? (v as Vardiya) : varsayilanVardiya(),
    });
    const g = depoOku(DEPOLAMA.depoGrup);
    if (g && (OLCU_GRUPLARI as readonly string[]).includes(g)) setGrup(g);
    const k = depoOku(DEPOLAMA.depoKategori);
    if (k && (DEPO_KATEGORILERI as readonly string[]).includes(k)) setKategori(k);
  }, []);

  const yenile = useCallback(async () => {
    try {
      const [k, h] = await Promise.all([kalemleriGetir(), hareketleriGetir(GECMIS_ADET)]);
      setKalemler(k);
      setHareketler(h);
      setHata(null);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Depo verileri alınamadı.");
    } finally {
      setYukleniyor(false);
    }
  }, []);

  // İlk yükleme + canlı güncelleme
  useEffect(() => {
    void yenile();
    const sb = getSupabase();
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;
    const gecikmeli = () => {
      clearTimeout(zamanlayici);
      zamanlayici = setTimeout(() => void yenile(), 300);
    };
    const kanal = sb
      ?.channel("depo-canli")
      .on("postgres_changes", { event: "*", schema: "public", table: "depo_kalemler" }, gecikmeli)
      .on("postgres_changes", { event: "*", schema: "public", table: "depo_hareketler" }, gecikmeli)
      .subscribe((d) => setCanli(d === "SUBSCRIBED"));
    const gorunur = () => document.visibilityState === "visible" && gecikmeli();
    document.addEventListener("visibilitychange", gorunur);
    window.addEventListener("online", gecikmeli);
    return () => {
      clearTimeout(zamanlayici);
      document.removeEventListener("visibilitychange", gorunur);
      window.removeEventListener("online", gecikmeli);
      if (kanal) void sb?.removeChannel(kanal);
    };
  }, [yenile]);

  useEffect(() => {
    if (canli) return;
    const t = setInterval(() => void yenile(), 30000);
    return () => clearInterval(t);
  }, [canli, yenile]);

  // ---- Türetilmiş veriler ----
  const ozet = useMemo(() => {
    let toplam = 0;
    let kritik = 0;
    let sayim = 0;
    for (const k of kalemler) {
      const d = kalemDurumu(k);
      toplam += k.stok ?? 0;
      if (d === "kritik") kritik++;
      if (d === "sayim") sayim++;
    }
    return { toplam, kritik, sayim };
  }, [kalemler]);

  const grupKritik = useMemo(() => {
    const m: Record<string, number> = {};
    for (const k of kalemler) if (kalemDurumu(k) === "kritik") m[k.olcu_grubu] = (m[k.olcu_grubu] ?? 0) + 1;
    return m;
  }, [kalemler]);

  const kategoriSayilari = useMemo(() => {
    const m: Record<string, { adet: number; kritik: number }> = {};
    for (const k of kalemler) {
      if (k.olcu_grubu !== grup) continue;
      const s = (m[k.kategori] ??= { adet: 0, kritik: 0 });
      s.adet++;
      if (kalemDurumu(k) === "kritik") s.kritik++;
    }
    return m;
  }, [kalemler, grup]);

  const gorunenKalemler = useMemo(
    () => kalemler.filter((k) => k.olcu_grubu === grup && k.kategori === kategori).sort(kalemSirala),
    [kalemler, grup, kategori],
  );

  // Ring çapı sütunu ve komple ring seti yalnızca Yatay Kalıplar sekmesinde
  const ringSutunu = kategori === RING_KATEGORISI;
  const ringSeti = useMemo(
    () => (ringSutunu ? ringSetiSayisi(gorunenKalemler.filter((k) => k.ring_mi)) : undefined),
    [ringSutunu, gorunenKalemler],
  );
  // Veritabanı ring güncellemesi (schema.sql) henüz çalıştırılmadıysa ring_mi alanı gelmez
  const ringSemasiEksik = kalemler.length > 0 && !("ring_mi" in kalemler[0]);

  const gorunenHareketler = useMemo(
    () => (sadeceGrup ? hareketler.filter((h) => h.olcu_grubu === grup && h.kategori === kategori) : hareketler),
    [hareketler, sadeceGrup, grup, kategori],
  );

  // ---- İşlemler ----
  function kimlikGerekli(): DepoKimlik | null {
    if (kimlik) return kimlik;
    setKimlikAcik(true);
    return null;
  }

  function kalemGuncelle(yeni: DepoKalem) {
    setKalemler((l) => l.map((k) => (k.id === yeni.id ? yeni : k)));
  }

  async function mesgulIken<T>(id: number, is: () => Promise<T>): Promise<T> {
    setMesgul((s) => new Set(s).add(id));
    try {
      return await is();
    } finally {
      setMesgul((s) => {
        const y = new Set(s);
        y.delete(id);
        return y;
      });
    }
  }

  async function hareketYap(kalem: DepoKalem, yon: "giris" | "cikis", miktar: number): Promise<boolean> {
    const kim = kimlikGerekli();
    if (!kim) return false;
    try {
      const yeni = await mesgulIken(kalem.id, () => stokHareketi(kalem.id, yon, miktar, kim, aciklama));
      kalemGuncelle(yeni);
      bildir("basari", `${kalem.parca}: ${yon === "giris" ? "+" : "−"}${miktar} → stok ${yeni.stok}`);
      setAciklama("");
      void yenile();
      return true;
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "İşlem kaydedilemedi.");
      void yenile();
      return false;
    }
  }

  async function degerKaydet(kalem: DepoKalem, alan: "stok" | "min" | "cap", deger: number | null): Promise<boolean> {
    const kim = kimlikGerekli();
    if (!kim) return false;
    try {
      const yeni = await mesgulIken(kalem.id, () => degerAyarla(kalem.id, alan, deger, kim, aciklama));
      kalemGuncelle(yeni);
      const alanAdi = alan === "stok" ? "Stok" : alan === "min" ? "Minimum" : "Ring çapı";
      const gosterim = alan === "cap" && deger !== null ? `Ø${deger}` : String(deger);
      bildir("basari", `${kalem.parca}: ${alanAdi} ${deger === null ? "temizlendi" : `→ ${gosterim}`}`);
      setAciklama("");
      void yenile();
      return true;
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "Değer kaydedilemedi.");
      void yenile();
      return false;
    }
  }

  async function stokIndir() {
    setExcelMesgul("stok");
    try {
      const [{ stokExcelIndir }, guncel] = await Promise.all([import("@/lib/depo/excel"), kalemleriGetir()]);
      await stokExcelIndir(guncel);
      bildir("basari", "Stok dosyası indirildi.");
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "Excel oluşturulamadı.");
    } finally {
      setExcelMesgul(null);
    }
  }

  async function hareketIndir() {
    setExcelMesgul("hareket");
    try {
      const [{ hareketExcelIndir }, tum] = await Promise.all([import("@/lib/depo/excel"), tumHareketleriGetir()]);
      await hareketExcelIndir(tum);
      bildir("basari", `Hareket dosyası indirildi (${tum.length} kayıt).`);
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "Excel oluşturulamadı.");
    } finally {
      setExcelMesgul(null);
    }
  }

  async function dosyaYukle(e: ChangeEvent<HTMLInputElement>) {
    const dosya = e.target.files?.[0];
    e.target.value = "";
    if (!dosya) return;
    const kim = kimlikGerekli();
    if (!kim) return;
    setExcelMesgul("yukle");
    try {
      const { dosyaSatirlariniOku, degisiklikleriHesapla } = await import("@/lib/depo/excel");
      const [satirlar, guncel] = await Promise.all([dosyaSatirlariniOku(dosya), kalemleriGetir()]);
      const degisiklikler = degisiklikleriHesapla(satirlar, guncel);
      if (degisiklikler.length === 0) {
        bildir("bilgi", "Dosyada değişiklik yok.");
        return;
      }
      const ornek = degisiklikler.slice(0, 12).map((d) => `• ${d.etiket}`);
      if (degisiklikler.length > 12) ornek.push(`… ve ${degisiklikler.length - 12} değişiklik daha`);
      const onay = window.confirm(
        `${degisiklikler.length} alan değişikliği uygulanacak ve geçmişe "${kim.personel}" adıyla kaydedilecek:\n\n${ornek.join("\n")}\n\nOnaylıyor musunuz?`,
      );
      if (!onay) return;
      const adet = await excelUygula(degisiklikler, kim, aciklama);
      setAciklama("");
      bildir("basari", `Excel güncellemesi tamamlandı (${adet} değişiklik).`);
    } catch (err) {
      bildir("hata", err instanceof Error ? err.message : "Dosya yüklenemedi.");
    } finally {
      setExcelMesgul(null);
      void yenile();
    }
  }

  function grupSec(g: string) {
    setGrup(g);
    depoYaz(DEPOLAMA.depoGrup, g);
  }
  function kategoriSec(k: string) {
    setKategori(k);
    depoYaz(DEPOLAMA.depoKategori, k);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1500px] flex-col px-3 pb-24 sm:px-5 lg:px-8">
      <UstBilgi altBaslik={DEPO_ALT_BASLIK} canli={canli} onPanelDegistir={onPanelDegistir} />

      {/* İşlemi yapan + açıklama */}
      <section className="mt-4 flex flex-col gap-3 rounded-2xl border border-cizgi bg-kart p-3 sm:p-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center justify-between gap-3 lg:justify-start">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-soluk">İşlemi yapan</p>
            <p className="truncate text-base font-bold text-white">
              {kimlik ? kimlik.personel : "—"}
              {kimlik && (
                <span className="ml-2 rounded-md bg-zemin/70 px-2 py-0.5 text-xs font-semibold text-soluk">
                  {kimlik.vardiya === "Gündüz" ? "☀ Gündüz" : "☾ Gece"}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setKimlikAcik(true)}
            className="yazdirma-gizle shrink-0 rounded-lg border border-cizgi px-3 py-1.5 text-xs font-semibold text-metin transition hover:border-vurgu hover:text-white"
          >
            Değiştir
          </button>
        </div>
        <div className="yazdirma-gizle min-w-0 flex-1 lg:ml-4 lg:border-l lg:border-cizgi lg:pl-4">
          <label htmlFor="depo-aciklama" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-soluk">
            Açıklama <span className="normal-case tracking-normal">(isteğe bağlı, sonraki işleme eklenir)</span>
          </label>
          <input
            id="depo-aciklama"
            type="text"
            maxLength={500}
            value={aciklama}
            onChange={(e) => setAciklama(e.target.value)}
            placeholder="ör. Sayım sonrası düzeltme, 3. hat için çıkış"
            className="w-full rounded-xl border border-cizgi bg-zemin px-3 py-2.5 text-sm text-metin outline-none focus:border-vurgu focus:ring-2 focus:ring-vurgu/40"
          />
        </div>
      </section>

      {hata && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-hata/60 bg-kart p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span>
            <strong className="text-hata">Bağlantı hatası:</strong> {hata}
          </span>
          <button
            type="button"
            onClick={() => void yenile()}
            className="shrink-0 rounded-lg border border-hata/50 px-3 py-1.5 font-semibold text-hata hover:bg-hata/15"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {/* Özet */}
      <section className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        <OzetKart baslik="Kayıtlı toplam stok" deger={ozet.toplam} yukleniyor={yukleniyor} />
        <OzetKart baslik="Minimum altı" deger={ozet.kritik} yukleniyor={yukleniyor} kritik={ozet.kritik > 0} />
        <OzetKart baslik="Sayım bekleyen" deger={ozet.sayim} yukleniyor={yukleniyor} />
      </section>

      {/* Ölçü grubu + kategori */}
      <section className="yazdirma-gizle mt-4 rounded-2xl border border-cizgi bg-kart p-3 sm:p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-soluk">Ölçü grubu</p>
        <div ref={grupSeridi} className="relative -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
          {OLCU_GRUPLARI.map((g) => {
            const aktif = g === grup;
            return (
              <button
                key={g}
                type="button"
                onClick={() => grupSec(g)}
                aria-pressed={aktif}
                className={`relative shrink-0 rounded-xl border px-3.5 py-2 text-sm font-bold whitespace-nowrap transition ${
                  aktif
                    ? "border-vurgu bg-lapis text-white ring-2 ring-mor"
                    : "border-cizgi bg-zemin text-soluk hover:border-vurgu/60 hover:text-white"
                }`}
              >
                {g}
                {grupKritik[g] ? (
                  <span
                    className="ml-2 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
                    title={`${grupKritik[g]} kritik kalem`}
                  >
                    {grupKritik[g]}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <nav className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-cizgi bg-zemin/50 p-1" aria-label="Kategoriler">
          {DEPO_KATEGORILERI.map((k) => {
            const aktif = k === kategori;
            const s = kategoriSayilari[k];
            return (
              <button
                key={k}
                type="button"
                onClick={() => kategoriSec(k)}
                aria-current={aktif ? "page" : undefined}
                className={`rounded-lg px-1 py-2.5 text-xs font-bold transition sm:text-sm ${
                  aktif
                    ? "bg-gradient-to-r from-vurgu to-lapis text-white shadow-lg shadow-vurgu/25"
                    : "text-soluk hover:bg-kart-acik hover:text-white"
                }`}
              >
                {k}
                {s && (
                  <span className={`ml-1.5 hidden text-xs font-medium sm:inline ${aktif ? "text-krem/80" : "text-soluk"}`}>
                    {s.adet} parça
                  </span>
                )}
                {s?.kritik ? (
                  <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {s.kritik}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </section>

      {/* Stok tablosu */}
      <section className="mt-4 overflow-hidden rounded-2xl border border-cizgi bg-kart">
        <div className="flex flex-wrap items-end justify-between gap-2 px-4 pt-4 pb-3 sm:px-5">
          <div>
            <h2 className="text-xl font-extrabold text-white">
              {grup} — {kategori}
            </h2>
            <p className="yazdirma-gizle mt-0.5 text-xs text-soluk">
              Stok ve minimum stok kutularını düzenleyip Enter&apos;a basın. Giriş/çıkış için adet girip ilgili düğmeye
              basın.
            </p>
          </div>
          <span className="text-xs text-soluk">{gorunenKalemler.length} parça</span>
        </div>
        {ringSutunu && ringSeti !== undefined && (
          <div className="mx-4 mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-mor/60 bg-gradient-to-r from-lapis/60 via-mor/40 to-magenta/30 px-4 py-2.5 sm:mx-5">
            <span className="text-xs font-semibold uppercase tracking-wider text-krem/80">Komple ring seti</span>
            {ringSeti === null ? (
              <span className="text-sm font-bold text-uyari">Ölçü / sayım bekliyor</span>
            ) : (
              <span className="font-mono text-xl font-extrabold text-white">{ringSeti} set</span>
            )}
            <span className="text-xs text-soluk">
              Ring 1–3&apos;ün tamamı sayılıp çapı seçilince en az stoklu ring kadar set hesaplanır.
            </span>
          </div>
        )}
        {ringSutunu && ringSemasiEksik && (
          <p className="mx-4 mb-3 rounded-lg border border-uyari/60 bg-uyari/10 px-3 py-2 text-sm text-uyari sm:mx-5">
            Ring çapı özelliği için veritabanını güncelleyin: Supabase SQL Editor&apos;de supabase/schema.sql dosyasını
            yeniden çalıştırın.
          </p>
        )}
        <div
          className={`hidden border-t border-cizgi bg-zemin/40 px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-soluk ${satirIzgara(ringSutunu)}`}
        >
          <span>Parça</span>
          {ringSutunu && <span className="text-center">Ring çapı (mm)</span>}
          <span className="text-center">Stok</span>
          <span className="text-center">Min.</span>
          <span>Durum</span>
          <span className="yazdirma-gizle">Adet / işlem</span>
        </div>
        {yukleniyor && kalemler.length === 0 ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-cizgi/50" />
            ))}
          </div>
        ) : gorunenKalemler.length === 0 ? (
          <p className="border-t border-cizgi/60 px-5 py-8 text-center text-sm text-soluk">
            Bu grupta kalem bulunamadı. Veritabanı kurulumunu (supabase/schema.sql) kontrol edin.
          </p>
        ) : (
          gorunenKalemler.map((k) => (
            <DepoKalemSatiri
              key={k.id}
              kalem={k}
              mesgul={mesgul.has(k.id)}
              ringSutunu={ringSutunu}
              onDegerAyarla={degerKaydet}
              onHareket={hareketYap}
              onHata={(m) => bildir("hata", m)}
            />
          ))
        )}
      </section>

      {/* Excel ve rapor merkezi */}
      <section className="yazdirma-gizle mt-4 rounded-2xl border border-cizgi bg-kart p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-soluk">
          <span className="h-2 w-2 rounded-full bg-basari" />
          Excel ve Rapor Merkezi
        </h3>
        <p className="mt-2 text-sm text-metin/90">
          Stok dosyasını indirip Excel&apos;de düzenleyin ve tekrar yükleyin. <strong>Satır kodlarını değiştirmeyin.</strong>{" "}
          Yüklemeden önce güncel stokları dışa aktarın; değişiklikler onayınızla, adınızla geçmişe işlenir.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={stokIndir}
            disabled={excelMesgul !== null}
            className="flex items-center justify-center gap-2 rounded-xl bg-vurgu px-4 py-2.5 text-sm font-bold text-white transition hover:bg-vurgu-acik disabled:opacity-60"
          >
            <ExcelIkon />
            {excelMesgul === "stok" ? "Hazırlanıyor…" : "Excel stok dosyası"}
          </button>
          <button
            type="button"
            onClick={hareketIndir}
            disabled={excelMesgul !== null}
            className="rounded-xl border border-basari/60 bg-basari/10 px-4 py-2.5 text-sm font-bold text-basari transition hover:bg-basari/20 disabled:opacity-60"
          >
            {excelMesgul === "hareket" ? "Hazırlanıyor…" : "Tüm hareketler Excel"}
          </button>
          <button
            type="button"
            onClick={() => dosyaRef.current?.click()}
            disabled={excelMesgul !== null}
            className="rounded-xl border border-cizgi bg-zemin px-4 py-2.5 text-sm font-bold text-metin transition hover:border-vurgu hover:text-white disabled:opacity-60"
          >
            {excelMesgul === "yukle" ? "Yükleniyor…" : "Excel / CSV yükle"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl border border-cizgi bg-zemin px-4 py-2.5 text-sm font-bold text-metin transition hover:border-vurgu hover:text-white"
          >
            Yazdır / PDF
          </button>
          <input ref={dosyaRef} type="file" hidden accept=".xlsx,.csv" onChange={dosyaYukle} />
        </div>
      </section>

      {/* İşlem geçmişi */}
      <section className="mt-4 rounded-2xl border border-cizgi bg-kart">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cizgi px-4 py-3 sm:px-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-soluk">İşlem Geçmişi</h3>
          <label className="yazdirma-gizle flex cursor-pointer items-center gap-2 text-xs font-semibold text-soluk">
            <input
              type="checkbox"
              checked={sadeceGrup}
              onChange={(e) => setSadeceGrup(e.target.checked)}
              className="h-4 w-4 accent-[#3048cc]"
            />
            Yalnızca {grup} / {kategori}
          </label>
        </div>
        {gorunenHareketler.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-soluk">
            {yukleniyor ? "Yükleniyor…" : "Henüz kayıtlı hareket yok."}
          </p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-soluk">
                    <th className="px-5 py-2.5 font-semibold">Tarih</th>
                    <th className="px-3 py-2.5 font-semibold">Grup / parça</th>
                    <th className="px-3 py-2.5 font-semibold">İşlem</th>
                    <th className="px-3 py-2.5 font-semibold">Personel / vardiya</th>
                    <th className="px-5 py-2.5 font-semibold">Açıklama</th>
                  </tr>
                </thead>
                <tbody>
                  {gorunenHareketler.map((h) => (
                    <tr key={h.id} className="border-t border-cizgi/60 align-top">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-metin/90">{tarihYaz(h.created_at)}</td>
                      <td className="px-3 py-3">
                        <div className="text-xs text-soluk">
                          {h.olcu_grubu} / {h.kategori}
                        </div>
                        <div className="font-semibold text-metin">{h.parca}</div>
                      </td>
                      <td className={`px-3 py-3 font-semibold ${islemRengi(h.islem)}`}>{hareketMetni(h)}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <div className="text-metin">{h.personel}</div>
                        <div className="text-xs text-soluk">{h.vardiya ?? "—"}</div>
                      </td>
                      <td className="max-w-xs px-5 py-3 text-soluk">
                        <span className="break-words">{h.aciklama || "—"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-cizgi/60 md:hidden">
              {gorunenHareketler.map((h) => (
                <li key={h.id} className="px-4 py-3">
                  <div className={`text-sm font-bold ${islemRengi(h.islem)}`}>{hareketMetni(h)}</div>
                  <div className="mt-0.5 font-semibold text-metin">{h.parca}</div>
                  <div className="text-xs text-soluk">
                    {h.olcu_grubu} / {h.kategori}
                  </div>
                  <div className="mt-1 text-xs text-soluk">
                    {tarihYaz(h.created_at)} • <span className="text-metin">{h.personel}</span>
                    {h.vardiya ? ` • ${h.vardiya}` : ""}
                  </div>
                  {h.aciklama && <p className="mt-1 break-words text-sm text-soluk">{h.aciklama}</p>}
                </li>
              ))}
            </ul>
            {hareketler.length >= GECMIS_ADET && (
              <p className="border-t border-cizgi/60 px-5 py-3 text-center text-xs text-soluk">
                Son {GECMIS_ADET} hareket gösteriliyor. Tamamı için &quot;Tüm hareketler Excel&quot; düğmesini kullanın.
              </p>
            )}
          </>
        )}
      </section>

      <footer className="zemin-yazi mt-10 text-center text-xs text-sayfa-soluk">
        Prototip Bölümü • Depo Yönetimi • © {new Date().getFullYear()} Sinerji Yüksek Teknoloji
      </footer>

      {kimlikAcik && (kimlik || kimlikTaslak) && (
        <DepoKimlikModal
          baslangic={(kimlik ?? kimlikTaslak)!}
          kapatilabilir={kimlik !== null}
          onOnayla={(k) => {
            setKimlik(k);
            setKimlikAcik(false);
            depoYaz(DEPOLAMA.personel, k.personel);
            depoYaz(DEPOLAMA.vardiya, k.vardiya);
          }}
          onKapat={() => setKimlikAcik(false)}
          onPanelSecimi={onPanelDegistir}
        />
      )}

      <Bildirimler liste={bildirimler} onKapat={kapat} />
    </div>
  );
}

function islemRengi(islem: DepoHareket["islem"]): string {
  if (islem === "giris") return "text-basari";
  if (islem === "cikis") return "text-uyari";
  return "text-vurgu-acik";
}

function OzetKart({
  baslik,
  deger,
  yukleniyor,
  kritik,
}: {
  baslik: string;
  deger: number;
  yukleniyor: boolean;
  kritik?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-3 sm:p-4 ${
        kritik ? "border-red-500/60 bg-gradient-to-br from-red-700/40 to-kart bg-kart" : "border-cizgi bg-kart"
      }`}
    >
      <p className="text-[11px] font-semibold uppercase leading-tight tracking-wider text-soluk sm:text-xs">{baslik}</p>
      {yukleniyor ? (
        <div className="mt-2 h-8 w-16 animate-pulse rounded bg-cizgi" />
      ) : (
        <p className={`mt-1 font-mono text-2xl font-extrabold sm:text-3xl ${kritik ? "text-red-300" : "text-white"}`}>
          {deger.toLocaleString("tr-TR")}
        </p>
      )}
    </div>
  );
}
