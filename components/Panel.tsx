"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEPOLAMA, KALIP_MAP, KALIPLAR, SEKMELER } from "@/lib/sabitler";
import { olcuYaz } from "@/lib/format";
import { depoOku, depoYaz } from "@/lib/depolama";
import { getSupabase } from "@/lib/supabase";
import type { Islem, IslemDuzeltme, KalipDurum, Kategori, YeniIslem } from "@/lib/types";
import {
  durumlariGetir,
  gecmisGetir,
  islemDuzelt,
  islemEkle,
  islemSil,
  sonIslemIdGetir,
  tumIslemleriGetir,
} from "@/lib/veri";
import Bildirimler, { type BildirimTuru, type BildirimVerisi } from "./Bildirim";
import KalipDetay from "./KalipDetay";
import KalipIzgara from "./KalipIzgara";
import { KALIP_ALT_BASLIK } from "./Marka";
import PersonelSecici from "./PersonelSecici";
import ExcelIkon from "./ExcelIkon";
import UstBilgi from "./UstBilgi";

export default function Panel({ onPanelDegistir }: { onPanelDegistir: () => void }) {
  const [sekme, setSekme] = useState<Kategori>("dikey_hamil");
  const [seciliKod, setSeciliKod] = useState<string | null>(null);
  const [durumlar, setDurumlar] = useState<Record<string, KalipDurum>>({});
  const [durumYukleniyor, setDurumYukleniyor] = useState(true);
  const [baglantiHata, setBaglantiHata] = useState<string | null>(null);
  const [gecmis, setGecmis] = useState<Islem[]>([]);
  const [gecmisYukleniyor, setGecmisYukleniyor] = useState(false);
  const [personel, setPersonel] = useState("");
  const [personelVurgula, setPersonelVurgula] = useState(false);
  const [bildirimler, setBildirimler] = useState<BildirimVerisi[]>([]);
  const [excelYukleniyor, setExcelYukleniyor] = useState(false);
  const [canli, setCanli] = useState(false);

  const seciliKodRef = useRef<string | null>(null);
  const detayRef = useRef<HTMLDivElement>(null);
  const bildirimSayac = useRef(0);

  // ---- Bildirimler ----
  const bildir = useCallback((tur: BildirimTuru, mesaj: string) => {
    const id = ++bildirimSayac.current;
    setBildirimler((l) => [...l.slice(-2), { id, tur, mesaj }]);
    setTimeout(() => setBildirimler((l) => l.filter((b) => b.id !== id)), tur === "hata" ? 7000 : 3500);
  }, []);

  // ---- Yerel tercihler ----
  useEffect(() => {
    const p = depoOku(DEPOLAMA.personel);
    if (p) setPersonel(p);
    const s = depoOku(DEPOLAMA.sekme);
    if (s === "dikey_hamil" || s === "agiz_buzme") setSekme(s);
  }, []);

  const personelDegis = useCallback((ad: string) => {
    setPersonel(ad);
    if (ad) setPersonelVurgula(false);
    depoYaz(DEPOLAMA.personel, ad);
  }, []);

  // ---- Veri yükleme ----
  const durumYenile = useCallback(async () => {
    try {
      const liste = await durumlariGetir();
      setDurumlar(Object.fromEntries(liste.map((d) => [d.kod, d])));
      setBaglantiHata(null);
    } catch (e) {
      setBaglantiHata(e instanceof Error ? e.message : "Veriler alınamadı.");
    } finally {
      setDurumYukleniyor(false);
    }
  }, []);

  const gecmisYenile = useCallback(async (kod: string) => {
    setGecmisYukleniyor(true);
    try {
      const liste = await gecmisGetir(kod);
      if (seciliKodRef.current === kod) setGecmis(liste);
    } catch (e) {
      if (seciliKodRef.current === kod)
        setBaglantiHata(e instanceof Error ? e.message : "Geçmiş alınamadı.");
    } finally {
      if (seciliKodRef.current === kod) setGecmisYukleniyor(false);
    }
  }, []);

  const tumunuYenile = useCallback(async () => {
    const kod = seciliKodRef.current;
    await Promise.all([durumYenile(), kod ? gecmisYenile(kod) : Promise.resolve()]);
  }, [durumYenile, gecmisYenile]);

  // İlk yükleme + canlı güncelleme (Supabase Realtime) + sekmeye dönüşte yenileme
  useEffect(() => {
    void durumYenile();

    const sb = getSupabase();
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;
    const gecikmeliYenile = () => {
      clearTimeout(zamanlayici);
      zamanlayici = setTimeout(() => void tumunuYenile(), 300);
    };

    const kanal = sb
      ?.channel("islemler-canli")
      .on("postgres_changes", { event: "*", schema: "public", table: "islemler" }, gecikmeliYenile)
      .subscribe((durum) => setCanli(durum === "SUBSCRIBED"));

    const gorunurluk = () => {
      if (document.visibilityState === "visible") gecikmeliYenile();
    };
    document.addEventListener("visibilitychange", gorunurluk);
    window.addEventListener("online", gecikmeliYenile);

    return () => {
      clearTimeout(zamanlayici);
      document.removeEventListener("visibilitychange", gorunurluk);
      window.removeEventListener("online", gecikmeliYenile);
      if (kanal) void sb?.removeChannel(kanal);
    };
  }, [durumYenile, tumunuYenile]);

  // Realtime bağlı değilse 30 sn'de bir yedek yenileme
  useEffect(() => {
    if (canli) return;
    const t = setInterval(() => void tumunuYenile(), 30000);
    return () => clearInterval(t);
  }, [canli, tumunuYenile]);

  // ---- Seçim ----
  const kalipSec = useCallback(
    (kod: string) => {
      if (seciliKodRef.current !== kod) {
        seciliKodRef.current = kod;
        setSeciliKod(kod);
        setGecmis([]);
      }
      void gecmisYenile(kod);
      if (window.matchMedia("(max-width: 1023px)").matches) {
        setTimeout(() => detayRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      }
    },
    [gecmisYenile],
  );

  function sekmeDegis(k: Kategori) {
    setSekme(k);
    depoYaz(DEPOLAMA.sekme, k);
    if (seciliKodRef.current && KALIP_MAP[seciliKodRef.current]?.kategori !== k) {
      seciliKodRef.current = null;
      setSeciliKod(null);
      setGecmis([]);
    }
  }

  const personelGerekli = useCallback(() => {
    setPersonelVurgula(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => document.getElementById("personel")?.focus(), 300);
  }, []);

  // ---- Kayıt işlemleri ----
  const kaydet = useCallback(
    async (yeni: YeniIslem, tabanId: number | null) => {
      const guncelId = await sonIslemIdGetir(yeni.kalip_kod);
      if (guncelId !== tabanId) {
        await tumunuYenile();
        throw new Error(
          "Siz formu doldururken bu kalıba başka bir cihazdan kayıt girildi. Güncel değerleri kontrol edip tekrar kaydedin.",
        );
      }
      const kayit = await islemEkle(yeni);
      const kalip = KALIP_MAP[kayit.kalip_kod];
      bildir(
        "basari",
        `${kalip?.ad ?? kayit.kalip_kod}: ${
          kayit.cekirdek_no !== null ? `Çekirdek #${kayit.cekirdek_no} • ` : ""
        }${olcuYaz(kayit.olcu_mm)} mm kaydedildi.`,
      );
      await tumunuYenile();
    },
    [bildir, tumunuYenile],
  );

  const duzelt = useCallback(
    async (id: number, degisiklik: IslemDuzeltme) => {
      try {
        await islemDuzelt(id, degisiklik);
        bildir("basari", "Son kayıt düzeltildi.");
      } finally {
        await tumunuYenile();
      }
    },
    [bildir, tumunuYenile],
  );

  const sil = useCallback(
    async (islem: Islem) => {
      try {
        await islemSil(islem.id);
        bildir("basari", "Son kayıt silindi.");
      } catch (e) {
        bildir("hata", e instanceof Error ? e.message : "Kayıt silinemedi.");
      } finally {
        await tumunuYenile();
      }
    },
    [bildir, tumunuYenile],
  );

  async function excelAktar() {
    setExcelYukleniyor(true);
    try {
      const [{ excelIndir }, liste, islemler] = await Promise.all([
        import("@/lib/excel"),
        durumlariGetir(),
        tumIslemleriGetir(),
      ]);
      await excelIndir(liste, islemler);
      bildir("basari", `Excel dosyası indirildi (${islemler.length} işlem).`);
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "Excel dosyası oluşturulamadı.");
    } finally {
      setExcelYukleniyor(false);
    }
  }

  // ---- Görünüm ----
  const sekmeKaliplari = useMemo(() => KALIPLAR.filter((k) => k.kategori === sekme), [sekme]);
  const seciliKalip = seciliKod ? KALIP_MAP[seciliKod] : null;

  // Tüm kalıplar içinde en son işlem yapılan (tarih, eşitse id'ye göre)
  const enSonKod = useMemo(() => {
    let enSonKod: string | null = null;
    let enSonZaman = -Infinity;
    let enSonId = -Infinity;
    for (const d of Object.values(durumlar)) {
      if (!d.son_islem_tarihi || d.son_islem_id === null) continue;
      const zaman = Date.parse(d.son_islem_tarihi);
      if (zaman > enSonZaman || (zaman === enSonZaman && d.son_islem_id > enSonId)) {
        enSonKod = d.kod;
        enSonZaman = zaman;
        enSonId = d.son_islem_id;
      }
    }
    return enSonKod;
  }, [durumlar]);

  const sekmeOzet = useMemo(() => {
    const o: Record<Kategori, number> = { dikey_hamil: 0, agiz_buzme: 0 };
    for (const d of Object.values(durumlar)) if (d.son_islem_id !== null) o[d.kategori]++;
    return o;
  }, [durumlar]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1500px] flex-col px-3 pb-24 sm:px-5 lg:px-8">
      <UstBilgi altBaslik={KALIP_ALT_BASLIK} canli={canli} onPanelDegistir={onPanelDegistir}>
        <button
          type="button"
          onClick={excelAktar}
          disabled={excelYukleniyor}
          className="yazdirma-gizle flex items-center gap-2 rounded-xl border border-basari/60 bg-gece/70 px-3.5 py-2.5 text-sm font-bold text-basari backdrop-blur transition hover:bg-gece/90 disabled:opacity-60"
        >
          <ExcelIkon />
          {excelYukleniyor ? "Hazırlanıyor…" : "Excel'e Aktar"}
        </button>
      </UstBilgi>

      {/* Personel seçimi */}
      <div
        className={`mt-4 rounded-2xl border bg-kart p-3 transition sm:p-4 ${
          personelVurgula && !personel ? "border-uyari" : "border-cizgi"
        }`}
      >
        <PersonelSecici deger={personel} onDegis={personelDegis} vurgula={personelVurgula} />
      </div>

      {baglantiHata && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-hata/60 bg-kart p-3 text-sm text-sayfa-metin sm:flex-row sm:items-center sm:justify-between">
          <span>
            <strong className="text-hata">Bağlantı hatası:</strong> {baglantiHata}
          </span>
          <button
            type="button"
            onClick={() => void tumunuYenile()}
            className="shrink-0 rounded-lg border border-hata/50 px-3 py-1.5 font-semibold text-hata hover:bg-hata/15"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {/* Kategori sekmeleri */}
      <nav className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-cizgi bg-kart p-1" aria-label="Kategoriler">
        {SEKMELER.map((s) => {
          const aktif = sekme === s.kategori;
          const toplam = s.kategori === "dikey_hamil" ? 26 : 20;
          return (
            <button
              key={s.kategori}
              type="button"
              onClick={() => sekmeDegis(s.kategori)}
              aria-current={aktif ? "page" : undefined}
              className={`rounded-xl px-2 py-3 text-sm font-bold transition sm:text-base ${
                aktif ? "bg-gradient-to-r from-vurgu to-lapis text-white shadow-lg shadow-vurgu/25" : "text-soluk hover:bg-kart-acik hover:text-white"
              }`}
            >
              {s.etiket}
              <span className={`ml-2 hidden text-xs font-medium sm:inline ${aktif ? "text-krem/80" : "text-soluk"}`}>
                {sekmeOzet[s.kategori]}/{toplam} kayıtlı
              </span>
            </button>
          );
        })}
      </nav>

      {/* İçerik */}
      <main className="mt-4 grid flex-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className="lg:sticky lg:top-4">
          <KalipIzgara
            kaliplar={sekmeKaliplari}
            durumlar={durumlar}
            seciliKod={seciliKod}
            enSonKod={enSonKod}
            yukleniyor={durumYukleniyor}
            onSec={kalipSec}
          />
        </div>

        <div ref={detayRef} className="scroll-mt-4">
          {seciliKalip ? (
            <KalipDetay
              key={seciliKalip.kod}
              kalip={seciliKalip}
              durum={durumlar[seciliKalip.kod]}
              gecmis={gecmis}
              gecmisYukleniyor={gecmisYukleniyor}
              personel={personel}
              onPersonelGerekli={personelGerekli}
              onKaydet={kaydet}
              onDuzelt={duzelt}
              onSil={sil}
            />
          ) : (
            <div className="hidden h-full min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-sayfa-cizgi bg-gece/40 p-8 text-center backdrop-blur-sm lg:flex">
              <div className="mb-3 grid h-14 w-14 place-items-center rounded-full border-2 border-vurgu/60">
                <div className="h-5 w-5 rounded-full border-4 border-vurgu" />
              </div>
              <p className="text-lg font-bold text-sayfa-metin">Bir kalıp seçin</p>
              <p className="mt-1 max-w-sm text-sm text-sayfa-soluk">
                Soldaki ızgaradan bir {sekme === "dikey_hamil" ? "hamil" : "ağız büzme kalıbı"} seçerek güncel
                durumunu, yeni kayıt formunu ve işlem geçmişini görüntüleyin.
              </p>
            </div>
          )}
        </div>
      </main>

      <footer className="zemin-yazi mt-10 text-center text-xs text-sayfa-soluk">
        © {new Date().getFullYear()} Sinerji Yüksek Teknoloji • kaliptakip.site
      </footer>

      <Bildirimler liste={bildirimler} onKapat={(id) => setBildirimler((l) => l.filter((b) => b.id !== id))} />
    </div>
  );
}
