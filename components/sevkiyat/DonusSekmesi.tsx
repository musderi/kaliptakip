"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { OLCU_GRUPLARI } from "@/lib/depo/sabitler";
import { tarihYaz } from "@/lib/format";
import { boyutYaz, fotoSikistir } from "@/lib/sevkiyat/foto";
import {
  belgeNo,
  DONUS_DURUM_ETIKET,
  DONUS_MAKS_FOTO,
  donusNo,
  SUREC_ONERILERI,
  TAMIR_DURUM_ETIKET,
} from "@/lib/sevkiyat/sabitler";
import type {
  Donus,
  DonusDurumu,
  DonusSecenekleri,
  SevkiyatKimlik,
  SevkiyatListe,
  SikistirilmisFoto,
  TamirDurumu,
} from "@/lib/sevkiyat/types";
import {
  acikSevkiyatlarGetir,
  donusDegerlendir,
  donusKaydet,
  donusSayfasiGetir,
  donusSecenekleriGetir,
  donusTamirGuncelle,
  fotoBaglantilari,
  type DonusFiltresi,
} from "@/lib/sevkiyat/veri";
import { SAYFA_BOYUTU, Sayfalama } from "../depo/DepoGecmis";
import { DegerlendirModal, TamirModal } from "./DonusModallari";

const alan =
  "w-full rounded-xl border border-cizgi bg-zemin px-3 py-2.5 text-base text-metin outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40 disabled:opacity-50";

interface Props {
  kimlik: SevkiyatKimlik | null;
  /** Teslim sekmesinden "Dönüş kaydet" ile gelinen sevkiyat */
  onSecim: number | null;
  onSecimKullanildi: () => void;
  surum: number;
  onDegisti: () => void;
  onKimlikGerekli: () => void;
  bildir: (tur: "basari" | "hata" | "bilgi", mesaj: string) => void;
}

const FILTRELER: { deger: DonusFiltresi; etiket: string }[] = [
  { deger: "", etiket: "Tümü" },
  { deger: "acik", etiket: "Onarım bekleyen" },
  { deger: "bozuk", etiket: "Uygunsuz" },
  { deger: "hurda", etiket: "Hurda" },
  { deger: "saglam", etiket: "Uygun" },
  { deger: "pres", etiket: "Ekipman parçaları" },
];

export default function DonusSekmesi({ kimlik, onSecim, onSecimKullanildi, surum, onDegisti, onKimlikGerekli, bildir }: Props) {
  // ---- Form ----
  const [kaynak, setKaynak] = useState<"sevkiyat" | "pres">("sevkiyat");
  const [acikSevkiyatlar, setAcikSevkiyatlar] = useState<SevkiyatListe[]>([]);
  const [sevkiyatId, setSevkiyatId] = useState("");
  const [parca, setParca] = useState("");
  const [olcuGrubu, setOlcuGrubu] = useState("");
  const [adet, setAdet] = useState("1");
  const [durum, setDurum] = useState<DonusDurumu | "">("");
  const [ariza, setAriza] = useState("");
  const [surec, setSurec] = useState("");
  const [makine, setMakine] = useState("");
  const [olayTarihi, setOlayTarihi] = useState("");
  const [vurus, setVurus] = useState("");
  const [neden, setNeden] = useState("");
  const [hikaye, setHikaye] = useState("");
  const [fotolar, setFotolar] = useState<SikistirilmisFoto[]>([]);
  const [fotoIsleniyor, setFotoIsleniyor] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [denendi, setDenendi] = useState(false);
  const [secenekler, setSecenekler] = useState<DonusSecenekleri>({ ariza: [], neden: [], makine: [], surec: [] });
  const kameraRef = useRef<HTMLInputElement>(null);
  const dosyaRef = useRef<HTMLInputElement>(null);

  // ---- Liste ----
  const [filtre, setFiltre] = useState<DonusFiltresi>("");
  const [sayfa, setSayfa] = useState(1);
  const [satirlar, setSatirlar] = useState<Donus[]>([]);
  const [toplam, setToplam] = useState(0);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [fotoUrl, setFotoUrl] = useState<Record<string, string>>({});
  const [acikHikaye, setAcikHikaye] = useState<Set<number>>(new Set());
  const [degerlendirilen, setDegerlendirilen] = useState<Donus | null>(null);
  const [tamirAdimi, setTamirAdimi] = useState<{ d: Donus; hedef: TamirDurumu } | null>(null);
  const istekNo = useRef(0);

  // Açık sevkiyatlar ve öneriler
  useEffect(() => {
    acikSevkiyatlarGetir()
      .then(setAcikSevkiyatlar)
      .catch((e) => setHata(e instanceof Error ? e.message : "Sevkiyatlar alınamadı."));
    donusSecenekleriGetir()
      .then(setSecenekler)
      .catch(() => undefined);
  }, [surum]);

  // Teslim sekmesinden gelen seçim
  useEffect(() => {
    if (onSecim === null) return;
    setKaynak("sevkiyat");
    setSevkiyatId(String(onSecim));
    onSecimKullanildi();
  }, [onSecim, onSecimKullanildi]);

  const getir = useCallback(async () => {
    const no = ++istekNo.current;
    setYukleniyor(true);
    try {
      const s = await donusSayfasiGetir(filtre, sayfa, SAYFA_BOYUTU);
      if (no !== istekNo.current) return;
      setSatirlar(s.satirlar);
      setToplam(s.toplam);
      setHata(null);
      const son = Math.max(1, Math.ceil(s.toplam / SAYFA_BOYUTU));
      if (sayfa > son) setSayfa(son);
      const yollar = s.satirlar.flatMap((d) => d.fotolar ?? []);
      fotoBaglantilari(yollar)
        .then((m) => no === istekNo.current && setFotoUrl((o) => ({ ...o, ...m })))
        .catch(() => undefined);
    } catch (e) {
      if (no === istekNo.current) setHata(e instanceof Error ? e.message : "Kayıtlar alınamadı.");
    } finally {
      if (no === istekNo.current) setYukleniyor(false);
    }
  }, [filtre, sayfa]);

  useEffect(() => {
    void getir();
  }, [getir, surum]);

  useEffect(
    () => () => {
      for (const f of fotolar) URL.revokeObjectURL(f.url);
    },
    [fotolar],
  );

  const secili = acikSevkiyatlar.find((s) => String(s.id) === sevkiyatId) ?? null;
  const maksAdet = kaynak === "sevkiyat" ? (secili?.disarida ?? 0) : 100000;
  const adetSayi = /^\d{1,6}$/.test(adet.trim()) ? Number(adet.trim()) : 0;
  const hasarli = durum === "bozuk" || durum === "hurda";
  const surecOnerileri = useMemo(
    () => [...new Set([...secenekler.surec, ...SUREC_ONERILERI])],
    [secenekler.surec],
  );

  const eksik: string[] = [];
  if (kaynak === "sevkiyat" && !secili) eksik.push("sevk kaydı seçin");
  if (kaynak === "pres" && parca.trim().length < 2) eksik.push("parça tanımını yazın");
  if (adetSayi <= 0 || adetSayi > maksAdet) eksik.push("geçerli adet girin");
  if (!durum) eksik.push("uygunluk durumunu seçin");
  if (hasarli && !ariza.trim()) eksik.push("hata türünü yazın");
  if (hasarli && hikaye.trim().length < 10) eksik.push("uygunsuzluk tanımını yazın");
  if (hasarli && fotolar.length === 0) eksik.push("kanıt fotoğrafı ekleyin");

  async function fotoSec(e: ChangeEvent<HTMLInputElement>) {
    const dosyalar = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!dosyalar.length) return;
    const yer = DONUS_MAKS_FOTO - fotolar.length;
    if (yer <= 0) return bildir("bilgi", `En fazla ${DONUS_MAKS_FOTO} fotoğraf eklenebilir.`);
    setFotoIsleniyor(true);
    try {
      const yeni: SikistirilmisFoto[] = [];
      for (const d of dosyalar.slice(0, yer)) yeni.push(await fotoSikistir(d));
      setFotolar((l) => [...l, ...yeni]);
    } catch (err) {
      bildir("hata", err instanceof Error ? err.message : "Fotoğraf işlenemedi.");
    } finally {
      setFotoIsleniyor(false);
    }
  }

  function sifirla() {
    setSevkiyatId("");
    setParca("");
    setAdet("1");
    setDurum("");
    setAriza("");
    setSurec("");
    setMakine("");
    setOlayTarihi("");
    setVurus("");
    setNeden("");
    setHikaye("");
    setFotolar([]);
    setDenendi(false);
  }

  async function kaydet() {
    setDenendi(true);
    if (!kimlik) return onKimlikGerekli();
    if (eksik.length || !durum) return bildir("hata", `Eksik: ${eksik.join(", ")}.`);
    setKaydediliyor(true);
    try {
      const d = await donusKaydet({
        kaynak,
        sevkiyatId: kaynak === "sevkiyat" ? Number(sevkiyatId) : null,
        parca,
        olcuGrubu,
        adet: adetSayi,
        durum,
        getiren: kimlik.teslimAlan,
        teslimAlan: kimlik.teslimEden,
        arizaTuru: hasarli ? ariza : "",
        surecAsamasi: hasarli ? surec : "",
        makine: hasarli ? makine : "",
        olayTarihi: hasarli ? olayTarihi : "",
        vurusSayisi: hasarli && /^\d+$/.test(vurus.trim()) ? Number(vurus.trim()) : null,
        olasiNeden: hasarli ? neden : "",
        hikaye: hasarli ? hikaye : "",
        fotolar,
      });
      bildir("basari", `${donusNo(d.id, d.created_at)} kaydedildi (${DONUS_DURUM_ETIKET[d.durum].toLocaleLowerCase("tr-TR")}).`);
      sifirla();
      setSayfa(1);
      onDegisti();
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "Kaydedilemedi.");
    } finally {
      setKaydediliyor(false);
    }
  }

  function guncelle(yeni: Donus) {
    setSatirlar((l) => l.map((x) => (x.id === yeni.id ? yeni : x)));
    onDegisti();
  }

  const toplamSayfa = Math.max(1, Math.ceil(toplam / SAYFA_BOYUTU));
  const prototip = kimlik?.teslimEden ?? "";

  return (
    <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start">
      {/* ---- Form ---- */}
      <section className="rounded-2xl border border-cizgi bg-kart p-4 sm:p-5">
        <h2 className="text-xl font-extrabold text-white">İade ve Uygunsuzluk Kaydı</h2>
        <p className="mt-1 text-sm text-soluk">
          Sıcak Dövme&apos;den iade edilen malzemenin uygunluk durumunu kaydedin. Uygunsuz veya hurda ise uygunsuzluk
          bildirimi (hata türü, proses adımı, ekipman, olay tanımı ve kanıt fotoğrafları) bildiren kişi tarafından
          doldurulur.
        </p>

        <Blok baslik="1 · İade türü">
          <div className="grid grid-cols-2 gap-2">
            <Secenek aktif={kaynak === "sevkiyat"} onClick={() => setKaynak("sevkiyat")} baslik="Geçici tahsis iadesi" alt="Zimmetli sevk edilen malzeme" />
            <Secenek
              aktif={kaynak === "pres"}
              onClick={() => {
                setKaynak("pres");
                if (durum === "saglam") setDurum("");
              }}
              baslik="Ekipman parçası"
              alt="Sıcak Dövme onarım talebi"
            />
          </div>
          {kaynak === "sevkiyat" ? (
            <label className="mt-3 block">
              <span className="mb-1 block text-xs font-semibold text-soluk">Sevk kaydı (zimmette olanlar)</span>
              <select aria-label="Sevkiyat" value={sevkiyatId} onChange={(e) => setSevkiyatId(e.target.value)} className={alan}>
                <option value="">{acikSevkiyatlar.length ? "Seçin…" : "Zimmette malzeme yok"}</option>
                {acikSevkiyatlar.map((s) => (
                  <option key={s.id} value={s.id}>
                    {belgeNo(s.id, s.created_at)} • {s.parca}
                    {s.ring_capi ? ` Ø${s.ring_capi}` : ""} • {s.olcu_grubu} • zimmette {s.disarida}/{s.adet} • {s.teslim_alan}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-soluk">Parça tanımı / kodu</span>
                <input value={parca} onChange={(e) => setParca(e.target.value)} maxLength={120} placeholder="ör. 3 no'lu pres alt kalıp tutucu" className={alan} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-soluk">Ölçü grubu (varsa)</span>
                <select value={olcuGrubu} onChange={(e) => setOlcuGrubu(e.target.value)} className={alan}>
                  <option value="">—</option>
                  {OLCU_GRUPLARI.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <label className="mt-3 block max-w-[220px]">
            <span className="mb-1 block text-xs font-semibold text-soluk">
              Adet {kaynak === "sevkiyat" && secili ? `(en fazla ${secili.disarida})` : ""}
            </span>
            <input aria-label="Dönen adet" inputMode="numeric" value={adet} onChange={(e) => setAdet(e.target.value)} className={`${alan} text-center font-mono text-lg font-bold`} />
          </label>
        </Blok>

        <Blok baslik="2 · Uygunluk durumu">
          <div className="grid grid-cols-3 gap-2">
            {(["saglam", "bozuk", "hurda"] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={durum === d}
                disabled={d === "saglam" && kaynak === "pres"}
                onClick={() => setDurum(d)}
                className={`rounded-xl border px-2 py-3 text-sm font-bold transition disabled:opacity-30 ${
                  durum === d
                    ? d === "saglam"
                      ? "border-basari bg-basari/20 text-basari"
                      : d === "bozuk"
                        ? "border-uyari bg-uyari/20 text-uyari"
                        : "border-red-500 bg-red-600/25 text-red-200"
                    : denendi && !durum
                      ? "border-uyari/60 bg-zemin text-soluk"
                      : "border-cizgi bg-zemin text-soluk hover:text-white"
                }`}
              >
                {d === "saglam" ? "✓ Uygun" : d === "bozuk" ? "⚠ Uygunsuz (onarılabilir)" : "✕ Hurda (ıskarta)"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-soluk">
            {durum === "saglam" && "Uygun iade edilen malzeme kullanılabilir stoğa geri alınır."}
            {durum === "bozuk" && "Uygunsuz ürün depoda “uygunsuz / onarımda” olarak ayrı tutulur (karantina); onarım sonrası kullanılabilir stoğa geçer."}
            {durum === "hurda" && "Hurda (ıskarta) ürün envanterden kalıcı olarak düşülür."}
          </p>
        </Blok>

        {hasarli && (
          <Blok baslik="3 · Uygunsuzluk bildirimi (bildiren doldurur)">
            <div className="grid gap-2 sm:grid-cols-2">
              <Oneri etiket="Hata türü (hata modu) *" deger={ariza} onDegis={setAriza} oneriler={secenekler.ariza} liste="dn-ariza" yer="ör. Çatlak, kırılma, aşınma…" hata={denendi && !ariza.trim()} />
              <Oneri etiket="Proses adımı" deger={surec} onDegis={setSurec} oneriler={surecOnerileri} liste="dn-surec" yer="ör. Presleme (dövme)" />
              <Oneri etiket="Ekipman / pres no" deger={makine} onDegis={setMakine} oneriler={secenekler.makine} liste="dn-makine" yer="ör. Pres-3" />
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-soluk">Tespit tarihi</span>
                <input type="date" value={olayTarihi} onChange={(e) => setOlayTarihi(e.target.value)} className={alan} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-soluk">Çevrim (vuruş) sayısı — biliniyorsa</span>
                <input inputMode="numeric" value={vurus} onChange={(e) => setVurus(e.target.value.replace(/\D/g, ""))} placeholder="ör. 4500" className={alan} />
              </label>
              <Oneri etiket="Olası kök neden (ön değerlendirme)" deger={neden} onDegis={setNeden} oneriler={secenekler.neden} liste="dn-neden" yer="ör. Malzeme yorgunluğu" />
            </div>
            <label className="mt-2 block">
              <span className={`mb-1 block text-xs font-semibold ${denendi && hikaye.trim().length < 10 ? "text-uyari" : "text-soluk"}`}>
                Uygunsuzluk tanımı (olayın açıklaması) *
              </span>
              <textarea
                rows={4}
                value={hikaye}
                onChange={(e) => setHikaye(e.target.value)}
                maxLength={3000}
                placeholder="ör. Gündüz vardiyasında Pres-3'te üretim sırasında anormal ses tespit edildi; gözle kontrolde kalıp kenarında çatlak görüldü…"
                className={`${alan} text-sm`}
              />
            </label>
            <div className="mt-3">
              <span className={`mb-1 block text-xs font-semibold ${denendi && fotolar.length === 0 ? "text-uyari" : "text-soluk"}`}>
                Kanıt fotoğrafları — uygunsuz bölge * (en fazla {DONUS_MAKS_FOTO})
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => kameraRef.current?.click()} disabled={fotoIsleniyor || fotolar.length >= DONUS_MAKS_FOTO} className="rounded-xl bg-vurgu px-3 py-2.5 text-sm font-bold text-white hover:bg-vurgu-acik disabled:opacity-50">
                  📷 Fotoğraf çek
                </button>
                <button type="button" onClick={() => dosyaRef.current?.click()} disabled={fotoIsleniyor || fotolar.length >= DONUS_MAKS_FOTO} className="rounded-xl border border-cizgi bg-zemin px-3 py-2.5 text-sm font-bold text-metin hover:border-vurgu disabled:opacity-50">
                  🖼 Fotoğraf yükle
                </button>
                <input ref={kameraRef} type="file" accept="image/*" capture="environment" hidden onChange={fotoSec} />
                <input ref={dosyaRef} type="file" accept="image/*" multiple hidden onChange={fotoSec} aria-label="Kanıt fotoğrafları" />
              </div>
              {fotoIsleniyor && <p className="mt-2 text-xs text-soluk">Fotoğraf küçültülüyor…</p>}
              {fotolar.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {fotolar.map((f, i) => (
                    <div key={f.url} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.url} alt={`Kanıt fotoğrafı ${i + 1}`} className="h-20 w-20 rounded-lg border border-cizgi object-cover" />
                      <span className="absolute bottom-0.5 left-0.5 rounded bg-gece/80 px-1 text-[10px] text-krem">{boyutYaz(f.blob.size)}</span>
                      <button type="button" onClick={() => setFotolar((l) => l.filter((x) => x !== f))} className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-red-600 text-xs font-bold text-white" aria-label="Fotoğrafı kaldır">
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Blok>
        )}

        <div className="mt-4 rounded-xl border border-cizgi bg-zemin/40 px-3 py-2 text-xs text-soluk">
          Bildiren / iade eden: <strong className="text-metin">{kimlik?.teslimAlan ?? "—"}</strong> (Sıcak Dövme) • Teslim alan:{" "}
          <strong className="text-metin">{kimlik?.teslimEden ?? "—"}</strong> (Prototip)
        </div>
        <button
          type="button"
          onClick={kaydet}
          disabled={kaydediliyor || fotoIsleniyor}
          className={`mt-3 w-full rounded-xl px-4 py-3.5 text-base font-extrabold transition disabled:opacity-60 ${
            eksik.length === 0 ? "bg-gradient-to-r from-vurgu via-mor to-magenta text-white shadow-lg shadow-mor/30 hover:brightness-110" : "border border-cizgi bg-zemin text-soluk"
          }`}
        >
          {kaydediliyor ? "Kaydediliyor…" : "📥 İade kaydını oluştur"}
        </button>
        {eksik.length > 0 && <p className="mt-2 text-center text-xs text-soluk">Eksik adımlar: {eksik.join(" • ")}</p>}
      </section>

      {/* ---- Kayıtlar ---- */}
      <section className="rounded-2xl border border-cizgi bg-kart">
        <div className="border-b border-cizgi px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-soluk">İade ve Uygunsuzluk Kayıtları</h3>
            <span className="text-xs text-soluk">{toplam} kayıt</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FILTRELER.map((f) => (
              <button
                key={f.deger}
                type="button"
                onClick={() => {
                  setFiltre(f.deger);
                  setSayfa(1);
                }}
                aria-pressed={filtre === f.deger}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                  filtre === f.deger ? "border-vurgu bg-lapis text-white" : "border-cizgi bg-zemin text-soluk hover:text-white"
                }`}
              >
                {f.etiket}
              </button>
            ))}
          </div>
        </div>
        {hata && <p className="mx-4 mt-3 rounded-lg border border-uyari/60 bg-uyari/10 px-3 py-2 text-sm text-uyari sm:mx-5">{hata}</p>}
        {satirlar.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-soluk">{yukleniyor ? "Yükleniyor…" : "Kayıt bulunmuyor."}</p>
        ) : (
          <ul className={`divide-y divide-cizgi/60 ${yukleniyor ? "opacity-60" : ""}`}>
            {satirlar.map((d) => (
              <DonusSatiri
                key={d.id}
                d={d}
                fotoUrl={fotoUrl}
                hikayeAcik={acikHikaye.has(d.id)}
                onHikaye={() =>
                  setAcikHikaye((s) => {
                    const y = new Set(s);
                    if (y.has(d.id)) y.delete(d.id);
                    else y.add(d.id);
                    return y;
                  })
                }
                onDegerlendir={() => setDegerlendirilen(d)}
                onTamir={(hedef) => setTamirAdimi({ d, hedef })}
              />
            ))}
          </ul>
        )}
        {toplam > 0 && (
          <div className="flex flex-col items-center gap-3 border-t border-cizgi px-4 py-3 sm:flex-row sm:justify-between sm:px-5">
            <p className="text-xs text-soluk">
              {toplam} kayıt • Sayfa {sayfa} / {toplamSayfa}
            </p>
            <Sayfalama sayfa={sayfa} toplamSayfa={toplamSayfa} onGit={(s) => setSayfa(Math.min(Math.max(1, s), toplamSayfa))} />
          </div>
        )}
      </section>

      {degerlendirilen && (
        <DegerlendirModal
          donus={degerlendirilen}
          personel={prototip}
          nedenOnerileri={secenekler.neden}
          onKapat={() => setDegerlendirilen(null)}
          onKaydet={async (kok, karar, not, kisi) => {
            const y = await donusDegerlendir(degerlendirilen.id, kok, karar, not, kisi);
            guncelle(y);
            bildir("basari", `${donusNo(y.id, y.created_at)} kök neden analizi kaydedildi: ${karar === "tamir" ? "onarım" : "hurda"}.`);
            setDegerlendirilen(null);
          }}
        />
      )}
      {tamirAdimi && (
        <TamirModal
          donus={tamirAdimi.d}
          hedef={tamirAdimi.hedef}
          personel={prototip}
          onKapat={() => setTamirAdimi(null)}
          onKaydet={async (not, kisi) => {
            const y = await donusTamirGuncelle(tamirAdimi.d.id, tamirAdimi.hedef, not, kisi);
            guncelle(y);
            bildir("basari", `${donusNo(y.id, y.created_at)}: ${TAMIR_DURUM_ETIKET[tamirAdimi.hedef]}.`);
            setTamirAdimi(null);
          }}
        />
      )}
    </div>
  );
}

function DonusSatiri({
  d,
  fotoUrl,
  hikayeAcik,
  onHikaye,
  onDegerlendir,
  onTamir,
}: {
  d: Donus;
  fotoUrl: Record<string, string>;
  hikayeAcik: boolean;
  onHikaye: () => void;
  onDegerlendir: () => void;
  onTamir: (hedef: TamirDurumu) => void;
}) {
  const renk =
    d.durum === "saglam" ? "border-basari/60 bg-basari/15 text-basari" : d.durum === "bozuk" ? "border-uyari/60 bg-uyari/15 text-uyari" : "border-red-500/60 bg-red-600/20 text-red-200";
  const adimlar: TamirDurumu[] =
    d.tamir_durumu === "beklemede"
      ? ["tamirde", "tamir_edildi", "hurda"]
      : d.tamir_durumu === "tamirde"
        ? ["tamir_edildi", "hurda"]
        : d.tamir_durumu === "tamir_edildi" && d.kaynak === "pres"
          ? ["teslim_edildi"]
          : [];
  const etiket: Record<string, string> = {
    tamirde: "🔧 Onarıma al",
    tamir_edildi: "✓ Onarım tamamlandı",
    hurda: "✕ Hurdaya ayır",
    teslim_edildi: "↩ Sıcak Dövme'ye iade et",
  };
  return (
    <li className="px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-mono text-xs font-bold text-vurgu-acik">{donusNo(d.id, d.created_at)}</p>
        <p className="font-mono text-xs text-soluk">{tarihYaz(d.created_at)}</p>
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-2">
        <p className="font-bold text-white">
          {d.adet} adet {d.parca}
          {d.ring_capi ? ` • Ø${d.ring_capi}` : ""}
        </p>
        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${renk}`}>{DONUS_DURUM_ETIKET[d.durum]}</span>
        {d.tamir_durumu && d.durum !== "hurda" && (
          <span className="rounded-full border border-cizgi bg-zemin px-2 py-0.5 text-[11px] font-bold text-metin">
            {TAMIR_DURUM_ETIKET[d.tamir_durumu]}
          </span>
        )}
      </div>
      <p className="text-xs text-soluk">
        {d.kaynak === "pres" ? "Ekipman parçası (onarım talebi)" : "Geçici tahsis iadesi"}
        {d.olcu_grubu ? ` • ${d.olcu_grubu}` : ""}
        {d.kategori ? ` / ${d.kategori}` : ""} • {d.getiren} → {d.teslim_alan}
      </p>
      {d.durum !== "saglam" && (
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {[
            ["Hata türü", d.ariza_turu],
            ["Proses", d.surec_asamasi],
            ["Ekipman", d.makine],
            ["Tespit", d.olay_tarihi ? d.olay_tarihi.split("-").reverse().join(".") : null],
            ["Çevrim", d.vurus_sayisi?.toLocaleString("tr-TR")],
            ["Olası kök neden", d.olasi_neden],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <span key={k} className="rounded-md border border-cizgi bg-zemin/70 px-1.5 py-0.5 text-metin">
                <span className="text-soluk">{k}:</span> {v}
              </span>
            ))}
        </div>
      )}
      {d.hikaye && (
        <p className={`mt-2 whitespace-pre-line break-words text-sm text-metin/90 ${hikayeAcik ? "" : "line-clamp-2"}`} onClick={onHikaye} role="button" title="Tamamını göster / gizle">
          “{d.hikaye}”
        </p>
      )}
      {d.fotolar?.length > 0 && (
        <div className="mt-2 flex gap-1.5">
          {d.fotolar.map((y) => (
            <a key={y} href={fotoUrl[y]} target="_blank" rel="noreferrer" className="block h-14 w-14 overflow-hidden rounded-lg border border-cizgi bg-zemin">
              {fotoUrl[y] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotoUrl[y]} alt="Kanıt fotoğrafı" className="h-full w-full object-cover" loading="lazy" />
              )}
            </a>
          ))}
        </div>
      )}
      {d.degerlendiren && (
        <p className="mt-2 rounded-lg border border-vurgu/40 bg-vurgu/10 px-2.5 py-1.5 text-xs text-metin">
          <strong className="text-vurgu-acik">Kök neden analizi:</strong> {d.kok_neden} → {d.karar === "tamir" ? "Onarım" : "Hurda"}
          {d.degerlendirme_notu ? ` • ${d.degerlendirme_notu}` : ""}
          <span className="text-soluk"> ({d.degerlendiren}, {tarihYaz(d.degerlendirme_tarihi)})</span>
        </p>
      )}
      {d.tamir_guncelleyen && d.tamir_tarihi && (
        <p className="mt-1 text-[11px] text-soluk">
          Son onarım adımı: {d.tamir_durumu ? TAMIR_DURUM_ETIKET[d.tamir_durumu] : ""} — {d.tamir_guncelleyen}, {tarihYaz(d.tamir_tarihi)}
          {d.tamir_notu ? ` • ${d.tamir_notu}` : ""}
        </p>
      )}
      {(d.durum !== "saglam" && !d.degerlendiren) || adimlar.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {d.durum !== "saglam" && !d.degerlendiren && (
            <button type="button" onClick={onDegerlendir} className="rounded-lg border border-vurgu/60 bg-vurgu/10 px-2.5 py-1.5 text-xs font-bold text-vurgu-acik hover:bg-vurgu/20">
              🔍 Kök neden analizi
            </button>
          )}
          {adimlar.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => onTamir(a)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                a === "hurda" ? "border-red-500/50 text-red-300 hover:bg-red-600/20" : "border-basari/50 text-basari hover:bg-basari/15"
              }`}
            >
              {etiket[a]}
            </button>
          ))}
        </div>
      ) : null}
    </li>
  );
}

function Blok({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <p className="mb-2 text-sm font-bold uppercase tracking-wider text-metin">{baslik}</p>
      {children}
    </div>
  );
}

function Secenek({ aktif, onClick, baslik, alt }: { aktif: boolean; onClick: () => void; baslik: string; alt: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={`rounded-xl border p-3 text-left transition ${aktif ? "border-vurgu bg-lapis ring-2 ring-mor" : "border-cizgi bg-zemin hover:border-vurgu/60"}`}
    >
      <span className="block text-sm font-bold text-white">{baslik}</span>
      <span className="block text-xs text-soluk">{alt}</span>
    </button>
  );
}

function Oneri({
  etiket,
  deger,
  onDegis,
  oneriler,
  liste,
  yer,
  hata,
}: {
  etiket: string;
  deger: string;
  onDegis: (v: string) => void;
  oneriler: string[];
  liste: string;
  yer: string;
  hata?: boolean;
}) {
  return (
    <label className="block">
      <span className={`mb-1 block text-xs font-semibold ${hata ? "text-uyari" : "text-soluk"}`}>{etiket}</span>
      <input list={liste} value={deger} onChange={(e) => onDegis(e.target.value)} maxLength={80} placeholder={yer} className={alan} />
      <datalist id={liste}>
        {oneriler.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </label>
  );
}
