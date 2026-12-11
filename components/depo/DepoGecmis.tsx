"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DepoHareket, DepoKimlik, HareketFiltresi, Secenek } from "@/lib/depo/types";
import { hareketGunleriGetir, hareketHataliIsaretle, hareketPersonelleriGetir, hareketSayfasiGetir } from "@/lib/depo/veri";
import { hareketMetni } from "@/lib/depo/yardimci";
import { tarihYaz } from "@/lib/format";

/** Bir sayfada gösterilen işlem sayısı */
export const SAYFA_BOYUTU = 15;

type HataliFiltre = HareketFiltresi["hatali"];

interface Props {
  grup: string;
  kategori: string;
  kimlik: DepoKimlik | null;
  /** Üst bileşen her yenilediğinde (realtime, yeni işlem) artar → geçmiş tazelenir */
  surum: number;
  onKimlikGerekli: () => void;
  onBildir: (tur: "basari" | "hata" | "bilgi", mesaj: string) => void;
}

/** "2026-12-06" → "06.12.2026" */
function gunYaz(gun: string): string {
  const [y, a, g] = gun.split("-");
  return `${g}.${a}.${y}`;
}

export default function DepoGecmis({ grup, kategori, kimlik, surum, onKimlikGerekli, onBildir }: Props) {
  // ---- Filtreler + sayfa ----
  const [gun, setGun] = useState("");
  const [personel, setPersonel] = useState("");
  const [hatali, setHatali] = useState<HataliFiltre>("");
  const [sadeceGrup, setSadeceGrup] = useState(false);
  const [sayfa, setSayfa] = useState(1);

  // ---- Veri ----
  const [satirlar, setSatirlar] = useState<DepoHareket[]>([]);
  const [toplam, setToplam] = useState(0);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [gunler, setGunler] = useState<Secenek[]>([]);
  const [personeller, setPersoneller] = useState<Secenek[]>([]);
  const [secenekHatasi, setSecenekHatasi] = useState(false);
  const [isaretleniyor, setIsaretleniyor] = useState<Set<number>>(new Set());
  const istekNo = useRef(0);
  const bolumRef = useRef<HTMLElement>(null);

  const toplamSayfa = Math.max(1, Math.ceil(toplam / SAYFA_BOYUTU));
  const filtreVar = Boolean(gun || personel || hatali || sadeceGrup);

  const getir = useCallback(async () => {
    const no = ++istekNo.current;
    setYukleniyor(true);
    try {
      const sonuc = await hareketSayfasiGetir(
        {
          gun,
          personel,
          hatali,
          grup: sadeceGrup ? grup : null,
          kategori: sadeceGrup ? kategori : null,
        },
        sayfa,
        SAYFA_BOYUTU,
      );
      if (no !== istekNo.current) return;
      setSatirlar(sonuc.satirlar);
      setToplam(sonuc.toplam);
      setHata(null);
      // Filtre / silinen kayıt yüzünden sayfa boşaldıysa son sayfaya çek
      const son = Math.max(1, Math.ceil(sonuc.toplam / SAYFA_BOYUTU));
      if (sayfa > son) setSayfa(son);
    } catch (e) {
      if (no !== istekNo.current) return;
      setHata(e instanceof Error ? e.message : "İşlem geçmişi alınamadı.");
    } finally {
      if (no === istekNo.current) setYukleniyor(false);
    }
  }, [gun, personel, hatali, sadeceGrup, grup, kategori, sayfa]);

  useEffect(() => {
    void getir();
  }, [getir, surum]);

  // Başlık filtrelerinin seçenekleri (kaydı olan günler ve personeller)
  useEffect(() => {
    let iptal = false;
    Promise.all([hareketGunleriGetir(), hareketPersonelleriGetir()])
      .then(([g, p]) => {
        if (iptal) return;
        setGunler(g);
        setPersoneller(p);
        setSecenekHatasi(false);
      })
      .catch(() => !iptal && setSecenekHatasi(true));
    return () => {
      iptal = true;
    };
  }, [surum]);

  // Filtre değişince ilk sayfaya dön
  function filtreDegis(f: () => void) {
    f();
    setSayfa(1);
  }

  function filtreleriTemizle() {
    filtreDegis(() => {
      setGun("");
      setPersonel("");
      setHatali("");
      setSadeceGrup(false);
    });
  }

  function sayfayaGit(s: number) {
    const hedef = Math.min(Math.max(1, s), toplamSayfa);
    if (hedef === sayfa) return;
    setSayfa(hedef);
    // Tablonun başı ekranın üstünde kaldıysa başa kaydır
    const el = bolumRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function hataliDegistir(h: DepoHareket, deger: boolean) {
    if (!kimlik) {
      onKimlikGerekli();
      return;
    }
    setIsaretleniyor((s) => new Set(s).add(h.id));
    // Kutucuk hemen değişsin; sunucu reddederse eski haline döner
    const onceki = { hatali: h.hatali, hatali_isaretleyen: h.hatali_isaretleyen, hatali_tarih: h.hatali_tarih };
    setSatirlar((l) =>
      l.map((x) =>
        x.id === h.id
          ? { ...x, hatali: deger, hatali_isaretleyen: deger ? kimlik.personel : null, hatali_tarih: deger ? new Date().toISOString() : null }
          : x,
      ),
    );
    try {
      const yeni = await hareketHataliIsaretle(h.id, deger, kimlik);
      setSatirlar((l) => l.map((x) => (x.id === yeni.id ? yeni : x)));
      onBildir(
        deger ? "bilgi" : "basari",
        deger ? `${h.parca}: işlem hatalı olarak işaretlendi.` : `${h.parca}: hatalı işareti kaldırıldı.`,
      );
      if (hatali) void getir(); // "yalnızca hatalı / hatasız" filtresinde liste değişir
    } catch (e) {
      setSatirlar((l) => l.map((x) => (x.id === h.id ? { ...x, ...onceki } : x)));
      onBildir("hata", e instanceof Error ? e.message : "İşaret kaydedilemedi.");
    } finally {
      setIsaretleniyor((s) => {
        const y = new Set(s);
        y.delete(h.id);
        return y;
      });
    }
  }

  const gunSecenekleri = [
    { deger: "", etiket: "Tüm tarihler" },
    ...gunler.map((g) => ({ deger: g.deger, etiket: `${gunYaz(g.deger)}  (${g.adet})` })),
  ];
  // Seçili gün listede yoksa da görünsün
  if (gun && !gunler.some((g) => g.deger === gun)) gunSecenekleri.push({ deger: gun, etiket: gunYaz(gun) });
  const personelSecenekleri = [
    { deger: "", etiket: "Tüm personel" },
    ...personeller.map((p) => ({ deger: p.deger, etiket: `${p.deger}  (${p.adet})` })),
  ];
  if (personel && !personeller.some((p) => p.deger === personel))
    personelSecenekleri.push({ deger: personel, etiket: personel });
  const hataliSecenekleri = [
    { deger: "", etiket: "Tüm işlemler" },
    { deger: "evet", etiket: "Yalnızca hatalı işlemler" },
    { deger: "hayir", etiket: "Hatalı olmayanlar" },
  ];

  const filtreler = {
    tarih: (
      <BaslikFiltresi
        etiket="Tarih"
        deger={gun}
        secili={gun ? gunYaz(gun) : null}
        secenekler={gunSecenekleri}
        onDegis={(v) => filtreDegis(() => setGun(v))}
      />
    ),
    personel: (
      <BaslikFiltresi
        etiket="Personel / Vardiya"
        deger={personel}
        secili={personel || null}
        secenekler={personelSecenekleri}
        onDegis={(v) => filtreDegis(() => setPersonel(v))}
      />
    ),
    hatali: (
      <BaslikFiltresi
        etiket="Hatalı işlemleri seç"
        deger={hatali}
        secili={hatali === "evet" ? "Yalnızca hatalı" : hatali === "hayir" ? "Hatasız" : null}
        secenekler={hataliSecenekleri}
        onDegis={(v) => filtreDegis(() => setHatali(v as HataliFiltre))}
        sagaYasla
      />
    ),
  };

  const bas = toplam === 0 ? 0 : (sayfa - 1) * SAYFA_BOYUTU + 1;
  const son = Math.min(sayfa * SAYFA_BOYUTU, toplam);
  const semaEksik = satirlar.length > 0 && !("hatali" in satirlar[0]);

  return (
    <section ref={bolumRef} className="mt-4 scroll-mt-4 rounded-2xl border border-cizgi bg-kart">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cizgi px-4 py-3 sm:px-5">
        <h3 className="text-sm font-bold uppercase tracking-wider text-soluk">İşlem Geçmişi</h3>
        <div className="yazdirma-gizle flex flex-wrap items-center gap-3">
          {filtreVar && (
            <button
              type="button"
              onClick={filtreleriTemizle}
              className="rounded-lg border border-cizgi px-2.5 py-1 text-xs font-semibold text-metin transition hover:border-vurgu hover:text-white"
            >
              ✕ Filtreleri temizle
            </button>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-soluk">
            <input
              type="checkbox"
              checked={sadeceGrup}
              onChange={(e) => filtreDegis(() => setSadeceGrup(e.target.checked))}
              className="h-4 w-4 accent-[#3048cc]"
            />
            Yalnızca {grup} / {kategori}
          </label>
        </div>
      </div>

      {/* Telefonda tablo başlığı yok: aynı filtreler bir şerit halinde */}
      <div className="yazdirma-gizle grid grid-cols-1 gap-2 border-b border-cizgi bg-zemin/40 px-4 py-3 sm:grid-cols-3 md:hidden">
        {filtreler.tarih}
        {filtreler.personel}
        {filtreler.hatali}
      </div>

      {(secenekHatasi || semaEksik) && (
        <p className="mx-4 mt-3 rounded-lg border border-uyari/60 bg-uyari/10 px-3 py-2 text-sm text-uyari sm:mx-5">
          Tarih / personel filtreleri ve hatalı işaretleme için veritabanını güncelleyin: Supabase SQL Editor&apos;de
          supabase/schema.sql dosyasını yeniden çalıştırın.
        </p>
      )}
      {hata && (
        <p className="mx-4 mt-3 rounded-lg border border-hata/60 bg-hata/10 px-3 py-2 text-sm text-hata sm:mx-5">{hata}</p>
      )}

      {/* Masaüstü tablo */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-cizgi/60 text-left text-xs uppercase tracking-wider text-soluk">
              <th className="px-5 py-2 font-semibold">{filtreler.tarih}</th>
              <th className="px-3 py-2 font-semibold">Grup / parça</th>
              <th className="px-3 py-2 font-semibold">İşlem</th>
              <th className="px-3 py-2 font-semibold">{filtreler.personel}</th>
              <th className="px-3 py-2 font-semibold">Açıklama</th>
              <th className="w-px whitespace-nowrap px-5 py-2 text-right font-semibold">{filtreler.hatali}</th>
            </tr>
          </thead>
          <tbody className={yukleniyor ? "opacity-60 transition-opacity" : "transition-opacity"}>
            {satirlar.map((h) => (
              <tr key={h.id} className={`border-t border-cizgi/60 align-top ${h.hatali ? "bg-red-600/10" : ""}`}>
                <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-metin/90">{tarihYaz(h.created_at)}</td>
                <td className="px-3 py-3">
                  <div className="text-xs text-soluk">
                    {h.olcu_grubu} / {h.kategori}
                  </div>
                  <div className="font-semibold text-metin">{h.parca}</div>
                </td>
                <td className="px-3 py-3 font-semibold">
                  <span className={islemRengi(h)}>{hareketMetni(h)}</span>
                  {h.hatali && <HataliRozeti h={h} />}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <div className="text-metin">{h.personel}</div>
                  <div className="text-xs text-soluk">{h.vardiya ?? "—"}</div>
                </td>
                <td className="max-w-xs px-3 py-3 text-soluk">
                  <span className="break-words">{h.aciklama || "—"}</span>
                </td>
                <td className="px-5 py-3 text-right">
                  <HataliKutusu
                    h={h}
                    mesgul={isaretleniyor.has(h.id)}
                    onDegis={(v) => hataliDegistir(h, v)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Telefon kartları */}
      <ul className={`divide-y divide-cizgi/60 md:hidden ${yukleniyor ? "opacity-60" : ""}`}>
        {satirlar.map((h) => (
          <li key={h.id} className={`px-4 py-3 ${h.hatali ? "bg-red-600/10" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className={`text-sm font-bold ${islemRengi(h)}`}>{hareketMetni(h)}</div>
                <div className="mt-0.5 font-semibold text-metin">{h.parca}</div>
                <div className="text-xs text-soluk">
                  {h.olcu_grubu} / {h.kategori}
                </div>
              </div>
              <HataliKutusu h={h} mesgul={isaretleniyor.has(h.id)} onDegis={(v) => hataliDegistir(h, v)} etiketli />
            </div>
            <div className="mt-1 text-xs text-soluk">
              {tarihYaz(h.created_at)} • <span className="text-metin">{h.personel}</span>
              {h.vardiya ? ` • ${h.vardiya}` : ""}
            </div>
            {h.aciklama && <p className="mt-1 break-words text-sm text-soluk">{h.aciklama}</p>}
            {h.hatali && <HataliRozeti h={h} />}
          </li>
        ))}
      </ul>

      {satirlar.length === 0 && !yukleniyor && (
        <p className="px-5 py-8 text-center text-sm text-soluk">
          {filtreVar ? "Bu filtrelere uyan işlem yok." : "Henüz kayıtlı hareket yok."}
        </p>
      )}
      {satirlar.length === 0 && yukleniyor && (
        <div className="space-y-2 p-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-cizgi/50" />
          ))}
        </div>
      )}

      {/* Sayfalama */}
      {toplam > 0 && (
        <div className="yazdirma-gizle flex flex-col items-center gap-3 border-t border-cizgi px-4 py-3 sm:flex-row sm:justify-between sm:px-5">
          <p className="text-xs text-soluk">
            <span className="font-semibold text-metin">
              {bas}–{son}
            </span>{" "}
            / {toplam} işlem • Sayfa {sayfa} / {toplamSayfa}
          </p>
          <Sayfalama sayfa={sayfa} toplamSayfa={toplamSayfa} onGit={sayfayaGit} />
        </div>
      )}
    </section>
  );
}

function islemRengi(h: DepoHareket): string {
  if (h.hatali) return "text-red-300 line-through decoration-red-400/70";
  if (h.islem === "giris" || h.islem === "tamir") return "text-basari";
  if (h.islem === "cikis" || h.islem === "bozuk") return "text-uyari";
  if (h.islem === "hurda") return "text-red-300";
  return "text-vurgu-acik";
}

function HataliRozeti({ h }: { h: DepoHareket }) {
  return (
    <span className="mt-1 block text-[11px] font-bold uppercase tracking-wide text-red-300">
      Hatalı işlem
      {h.hatali_isaretleyen && (
        <span className="ml-1 font-medium normal-case tracking-normal text-soluk">
          · {h.hatali_isaretleyen}
          {h.hatali_tarih ? `, ${tarihYaz(h.hatali_tarih)}` : ""}
        </span>
      )}
    </span>
  );
}

function HataliKutusu({
  h,
  mesgul,
  onDegis,
  etiketli,
}: {
  h: DepoHareket;
  mesgul: boolean;
  onDegis: (v: boolean) => void;
  etiketli?: boolean;
}) {
  const destekli = "hatali" in h;
  return (
    <label
      className={`yazdirma-gizle inline-flex shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-bold transition ${
        h.hatali
          ? "border-red-500/70 bg-red-600/25 text-red-200"
          : "border-cizgi bg-zemin/60 text-soluk hover:border-red-500/60 hover:text-red-200"
      } ${!destekli || mesgul ? "cursor-not-allowed opacity-50" : ""}`}
      title={
        !destekli
          ? "Veritabanı güncellemesi gerekiyor"
          : h.hatali
            ? "Hatalı işaretini kaldırmak için tıklayın"
            : "Bu işlemi hatalı olarak işaretle"
      }
    >
      <input
        type="checkbox"
        checked={Boolean(h.hatali)}
        disabled={!destekli || mesgul}
        onChange={(e) => onDegis(e.target.checked)}
        className="h-4 w-4 cursor-pointer accent-red-600"
        aria-label={`${h.parca} işlemi hatalı`}
      />
      <span className={etiketli ? "" : "sr-only md:not-sr-only"}>Hatalı</span>
    </label>
  );
}

/** Başlık hücresi gibi görünen, tıklanınca seçim listesi açan filtre */
function BaslikFiltresi({
  etiket,
  kisaEtiket,
  deger,
  secili,
  secenekler,
  onDegis,
  sagaYasla,
}: {
  etiket: string;
  kisaEtiket?: string;
  deger: string;
  secili: string | null;
  secenekler: { deger: string; etiket: string }[];
  onDegis: (v: string) => void;
  sagaYasla?: boolean;
}) {
  const aktif = deger !== "";
  return (
    <label
      className={`relative flex cursor-pointer flex-col rounded-lg border px-2 py-1.5 transition md:-mx-2 ${
        sagaYasla ? "md:items-end" : ""
      } ${aktif ? "border-vurgu/70 bg-vurgu/15" : "border-cizgi md:border-transparent hover:border-vurgu/50 hover:bg-zemin/60"}`}
      title={`${etiket}: filtrelemek için tıklayın`}
    >
      <span
        className={`flex items-center gap-1 text-xs font-semibold uppercase tracking-wider ${
          aktif ? "text-white" : "text-soluk"
        }`}
      >
        <span className="md:hidden">{etiket}</span>
        <span className="hidden md:inline">{kisaEtiket ?? etiket}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
          <path d="M3 5h18l-7 8v6l-4 2v-8z" fill={aktif ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </span>
      {secili && (
        <span className="mt-0.5 max-w-[14rem] truncate text-[11px] font-bold normal-case tracking-normal text-vurgu-acik">
          {secili}
        </span>
      )}
      <select
        value={deger}
        onChange={(e) => onDegis(e.target.value)}
        aria-label={`${etiket} filtresi`}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {secenekler.map((s) => (
          <option key={s.deger} value={s.deger}>
            {s.etiket}
          </option>
        ))}
      </select>
    </label>
  );
}

/** « İlk  ‹  1 2 [3] 4 5  ›  Son » */
export function Sayfalama({
  sayfa,
  toplamSayfa,
  onGit,
}: {
  sayfa: number;
  toplamSayfa: number;
  onGit: (s: number) => void;
}) {
  const pencere = 2;
  let ilk = Math.max(1, sayfa - pencere);
  let son = Math.min(toplamSayfa, sayfa + pencere);
  // Kenarlarda da 5 numara göster
  if (son - ilk < pencere * 2) {
    if (ilk === 1) son = Math.min(toplamSayfa, ilk + pencere * 2);
    else ilk = Math.max(1, son - pencere * 2);
  }
  const numaralar: number[] = [];
  for (let i = ilk; i <= son; i++) numaralar.push(i);

  const dugme =
    "min-w-9 rounded-lg border px-2.5 py-1.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40";
  const pasif = "border-cizgi bg-zemin text-metin hover:border-vurgu hover:text-white";

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1" aria-label="İşlem geçmişi sayfaları">
      <button type="button" className={`${dugme} ${pasif}`} disabled={sayfa === 1} onClick={() => onGit(1)} title="İlk sayfa">
        « İlk
      </button>
      <button type="button" className={`${dugme} ${pasif}`} disabled={sayfa === 1} onClick={() => onGit(sayfa - 1)} aria-label="Önceki sayfa">
        ‹
      </button>
      {ilk > 1 && <span className="px-1 text-soluk">…</span>}
      {numaralar.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onGit(n)}
          aria-current={n === sayfa ? "page" : undefined}
          className={`${dugme} ${
            n === sayfa ? "border-vurgu bg-gradient-to-r from-vurgu to-lapis text-white shadow shadow-vurgu/30" : pasif
          }`}
        >
          {n}
        </button>
      ))}
      {son < toplamSayfa && <span className="px-1 text-soluk">…</span>}
      <button
        type="button"
        className={`${dugme} ${pasif}`}
        disabled={sayfa === toplamSayfa}
        onClick={() => onGit(sayfa + 1)}
        aria-label="Sonraki sayfa"
      >
        ›
      </button>
      <button
        type="button"
        className={`${dugme} ${pasif}`}
        disabled={sayfa === toplamSayfa}
        onClick={() => onGit(toplamSayfa)}
        title="Son sayfa"
      >
        Son »
      </button>
    </nav>
  );
}
