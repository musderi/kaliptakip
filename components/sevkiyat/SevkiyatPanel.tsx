"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { depoOku, depoYaz } from "@/lib/depolama";
import { DEPO_KATEGORILERI, OLCU_GRUPLARI } from "@/lib/depo/sabitler";
import type { DepoKalem } from "@/lib/depo/types";
import { kalemleriGetir } from "@/lib/depo/veri";
import { DURUM_ETIKET, kalemDurumu, kalemSirala } from "@/lib/depo/yardimci";
import { tarihYaz } from "@/lib/format";
import { DEPOLAMA } from "@/lib/sabitler";
import { blobDataUrl, boyutYaz, fotoSikistir } from "@/lib/sevkiyat/foto";
import { belgeNo, TESLIM_ALAN_BIRIM, TESLIM_EDEN_BIRIM } from "@/lib/sevkiyat/sabitler";
import type { Sevkiyat, SevkiyatKimlik, SevkiyatListe, SikistirilmisFoto } from "@/lib/sevkiyat/types";
import { fotoBaglantilari, fotoIndir, sevkiyatListeSayfasi, sevkiyatOlustur, sevkiyatOnayla, sevkiyatSil } from "@/lib/sevkiyat/veri";
import { getSupabase } from "@/lib/supabase";
import Bildirimler, { useBildirimler } from "../Bildirim";
import { SAYFA_BOYUTU, Sayfalama } from "../depo/DepoGecmis";
import { SEVKIYAT_ALT_BASLIK } from "../Marka";
import UstBilgi from "../UstBilgi";
import DonusSekmesi from "./DonusSekmesi";
import RaporSekmesi from "./RaporSekmesi";
import { PrototipOnayModal, SevkiyatKimlikModal, SilmeOnayModal, SozlesmeModal } from "./SevkiyatModallari";

const secimSinifi =
  "w-full rounded-xl border border-cizgi bg-zemin px-3 py-3 text-base font-semibold text-metin outline-none transition focus:border-vurgu focus:ring-2 focus:ring-vurgu/40 disabled:opacity-50";

export default function SevkiyatPanel({ onPanelDegistir }: { onPanelDegistir: () => void }) {
  const { liste: bildirimler, bildir, kapat } = useBildirimler();

  // ---- Teslim eden (Prototip) + teslim alan (Sıcak Dövme) ----
  const [kimlik, setKimlik] = useState<SevkiyatKimlik | null>(null);
  const [kimlikTaslak, setKimlikTaslak] = useState<SevkiyatKimlik | null>(null);
  const ad = kimlik?.teslimAlan ?? null;
  const [kimlikAcik, setKimlikAcik] = useState(true);

  // ---- Malzeme kataloğu (depo kalemleri) ----
  const [kalemler, setKalemler] = useState<DepoKalem[]>([]);
  const [katalogHata, setKatalogHata] = useState<string | null>(null);

  // ---- Form ----
  const [grup, setGrup] = useState("");
  const [kategori, setKategori] = useState("");
  const [kalemId, setKalemId] = useState("");
  const [adet, setAdet] = useState("1");
  const [aciklama, setAciklama] = useState("");
  const [foto, setFoto] = useState<SikistirilmisFoto | null>(null);
  const [fotoIsleniyor, setFotoIsleniyor] = useState(false);
  const [sozlesmeOnay, setSozlesmeOnay] = useState(false);
  const [sozlesmeAcik, setSozlesmeAcik] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [denendi, setDenendi] = useState(false);
  const kameraRef = useRef<HTMLInputElement>(null);
  const dosyaRef = useRef<HTMLInputElement>(null);

  // ---- Geçmiş ----
  const [satirlar, setSatirlar] = useState<SevkiyatListe[]>([]);
  const [toplam, setToplam] = useState(0);
  const [sayfa, setSayfa] = useState(1);
  const [gecmisYukleniyor, setGecmisYukleniyor] = useState(true);
  const [gecmisHata, setGecmisHata] = useState<string | null>(null);
  const [fotoUrl, setFotoUrl] = useState<Record<string, string>>({});
  const [surum, setSurum] = useState(0);
  // Sekmeler: teslim (çıkış) / dönüş ve bozuk parça / raporlar
  const [sekme, setSekme] = useState<"teslim" | "donus" | "rapor">("teslim");
  const [donusSecim, setDonusSecim] = useState<number | null>(null);
  const donusSecimKullanildi = useCallback(() => setDonusSecim(null), []);
  const [onaylanan, setOnaylanan] = useState<Sevkiyat | null>(null);
  const [silinen, setSilinen] = useState<Sevkiyat | null>(null);
  const [pdfMesgul, setPdfMesgul] = useState<number | null>(null);
  const istekNo = useRef(0);
  const gecmisRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setKimlikTaslak({
      teslimEden: depoOku(DEPOLAMA.personel) ?? "",
      teslimAlan: depoOku(DEPOLAMA.sevkiyatAd) ?? "",
    });
    kalemleriGetir()
      .then((k) => setKalemler(k))
      .catch((e) => setKatalogHata(e instanceof Error ? e.message : "Malzeme listesi alınamadı."));
  }, []);

  // Önizleme URL'sini temizle
  useEffect(() => () => {
    if (foto) URL.revokeObjectURL(foto.url);
  }, [foto]);

  // ---- Geçmiş yükleme + canlı güncelleme ----
  const gecmisGetir = useCallback(async () => {
    const no = ++istekNo.current;
    setGecmisYukleniyor(true);
    try {
      const sonuc = await sevkiyatListeSayfasi(sayfa, SAYFA_BOYUTU);
      if (no !== istekNo.current) return;
      setSatirlar(sonuc.satirlar);
      setToplam(sonuc.toplam);
      setGecmisHata(null);
      const son = Math.max(1, Math.ceil(sonuc.toplam / SAYFA_BOYUTU));
      if (sayfa > son) setSayfa(son);
      fotoBaglantilari(sonuc.satirlar.map((s) => s.foto_yolu))
        .then((m) => no === istekNo.current && setFotoUrl((o) => ({ ...o, ...m })))
        .catch(() => undefined);
    } catch (e) {
      if (no === istekNo.current) setGecmisHata(e instanceof Error ? e.message : "Sevkiyat geçmişi alınamadı.");
    } finally {
      if (no === istekNo.current) setGecmisYukleniyor(false);
    }
  }, [sayfa]);

  useEffect(() => {
    void gecmisGetir();
  }, [gecmisGetir, surum]);

  useEffect(() => {
    const sb = getSupabase();
    let t: ReturnType<typeof setTimeout> | undefined;
    const tazele = () => {
      clearTimeout(t);
      t = setTimeout(() => setSurum((n) => n + 1), 300);
    };
    const kanal = sb
      ?.channel("sevkiyat-canli")
      .on("postgres_changes", { event: "*", schema: "public", table: "sevkiyatlar" }, tazele)
      .on("postgres_changes", { event: "*", schema: "public", table: "sevkiyat_donusleri" }, tazele)
      .subscribe();
    const gorunur = () => document.visibilityState === "visible" && tazele();
    document.addEventListener("visibilitychange", gorunur);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", gorunur);
      if (kanal) void sb?.removeChannel(kanal);
    };
  }, []);

  // ---- Malzeme seçimi (Ölçü grubu → Kategori → Malzeme) ----
  const kategoriler = useMemo(
    () => DEPO_KATEGORILERI.filter((k) => kalemler.some((x) => x.olcu_grubu === grup && x.kategori === k)),
    [kalemler, grup],
  );
  const malzemeler = useMemo(
    () => kalemler.filter((k) => k.olcu_grubu === grup && k.kategori === kategori).sort(kalemSirala),
    [kalemler, grup, kategori],
  );
  const secili = kalemler.find((k) => String(k.id) === kalemId) ?? null;
  const adetSayi = /^\d{1,6}$/.test(adet.trim()) ? Number(adet.trim()) : 0;

  const eksikler: string[] = [];
  if (!secili) eksikler.push("malzeme seçin");
  if (adetSayi <= 0) eksikler.push("adet girin");
  if (!foto) eksikler.push("izlenebilirlik etiketi fotoğrafını ekleyin");
  if (!sozlesmeOnay) eksikler.push("zimmet ve kullanım şartlarını onaylayın");

  async function fotoSec(e: ChangeEvent<HTMLInputElement>) {
    const dosya = e.target.files?.[0];
    e.target.value = "";
    if (!dosya) return;
    setFotoIsleniyor(true);
    try {
      const yeni = await fotoSikistir(dosya);
      setFoto(yeni);
    } catch (err) {
      bildir("hata", err instanceof Error ? err.message : "Fotoğraf işlenemedi.");
    } finally {
      setFotoIsleniyor(false);
    }
  }

  function formuSifirla() {
    setKalemId("");
    setAdet("1");
    setAciklama("");
    setFoto(null);
    setSozlesmeOnay(false);
    setDenendi(false);
  }

  async function kaydet() {
    setDenendi(true);
    if (!kimlik) return setKimlikAcik(true);
    if (eksikler.length > 0 || !secili || !foto) {
      bildir("hata", `Eksik: ${eksikler.join(", ")}.`);
      return;
    }
    setKaydediliyor(true);
    let kayit: Sevkiyat;
    try {
      kayit = await sevkiyatOlustur({
        kalemId: secili.id,
        adet: adetSayi,
        teslimEden: kimlik.teslimEden,
        teslimAlan: kimlik.teslimAlan,
        aciklama,
        foto,
      });
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "Sevkiyat kaydedilemedi.");
      setKaydediliyor(false);
      return;
    }
    try {
      const { tutanakPdfIndir } = await import("@/lib/sevkiyat/pdf");
      await tutanakPdfIndir(kayit, await blobDataUrl(foto.blob), foto.genislik, foto.yukseklik);
      bildir("basari", `${belgeNo(kayit.id, kayit.created_at)} kaydedildi, zimmet tutanağı (PDF) indirildi.`);
    } catch {
      bildir("hata", "Sevk kaydı oluşturuldu ancak PDF üretilemedi. Sevk kayıtlarından tekrar indirebilirsiniz.");
    }
    formuSifirla();
    setSayfa(1);
    setSurum((n) => n + 1);
    setKaydediliyor(false);
    setTimeout(() => gecmisRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }

  async function pdfIndir(s: Sevkiyat) {
    setPdfMesgul(s.id);
    try {
      const [{ tutanakPdfIndir }, blob] = await Promise.all([import("@/lib/sevkiyat/pdf"), fotoIndir(s.foto_yolu)]);
      const url = await blobDataUrl(blob);
      let g = s.foto_genislik ?? 0;
      let h = s.foto_yukseklik ?? 0;
      if (!g || !h) {
        const bmp = await createImageBitmap(blob);
        g = bmp.width;
        h = bmp.height;
        bmp.close();
      }
      await tutanakPdfIndir(s, url, g, h);
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "PDF oluşturulamadı.");
    } finally {
      setPdfMesgul(null);
    }
  }

  async function onayla(personel: string) {
    if (!onaylanan) return;
    const yeni = await sevkiyatOnayla(onaylanan.id, personel);
    setSatirlar((l) => l.map((x) => (x.id === yeni.id ? yeni : x)));
    depoYaz(DEPOLAMA.personel, personel);
    bildir("basari", `${belgeNo(yeni.id, yeni.created_at)} Prototip birimi tarafından onaylandı.`);
    setOnaylanan(null);
  }

  async function sil() {
    if (!silinen) return;
    const { fotoSilindi } = await sevkiyatSil(silinen.id, kimlik?.teslimEden);
    const no = belgeNo(silinen.id, silinen.created_at);
    setSatirlar((l) => l.filter((x) => x.id !== silinen.id));
    setSilinen(null);
    setSurum((n) => n + 1);
    if (fotoSilindi) bildir("basari", `${no} ve izlenebilirlik etiketi fotoğrafı silindi.`);
    else bildir("bilgi", `${no} silindi. Etiket fotoğrafı depolamadan kaldırılamadı.`);
  }

  function sayfayaGit(s: number) {
    const hedef = Math.min(Math.max(1, s), Math.max(1, Math.ceil(toplam / SAYFA_BOYUTU)));
    setSayfa(hedef);
    const el = gecmisRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const toplamSayfa = Math.max(1, Math.ceil(toplam / SAYFA_BOYUTU));
  const durum = secili ? kalemDurumu(secili) : null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1500px] flex-col px-3 pb-24 sm:px-5 lg:px-8">
      <UstBilgi altBaslik={SEVKIYAT_ALT_BASLIK} onPanelDegistir={onPanelDegistir} />

      {/* Teslim eden → teslim alan */}
      <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cizgi bg-kart p-3 sm:p-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3">
          <Taraf
            harf={kimlik?.teslimEden}
            renk="from-vurgu to-lapis"
            baslik={TESLIM_EDEN_BIRIM}
            ad={kimlik?.teslimEden}
          />
          <span aria-hidden className="text-2xl font-black text-soluk">⇄</span>
          <Taraf
            harf={kimlik?.teslimAlan}
            renk="from-mor to-magenta"
            baslik={TESLIM_ALAN_BIRIM}
            ad={kimlik?.teslimAlan}
          />
        </div>
        <button
          type="button"
          onClick={() => setKimlikAcik(true)}
          className="rounded-lg border border-cizgi px-3 py-1.5 text-xs font-semibold text-metin transition hover:border-vurgu hover:text-white"
        >
          Değiştir
        </button>
      </section>

      {/* Sekmeler */}
      <nav className="mt-4 grid grid-cols-3 gap-1 rounded-2xl border border-cizgi bg-kart p-1" aria-label="Dış sevkiyat bölümleri">
        {(
          [
            ["teslim", "📤 Sevk (Zimmet)", "Prototip → Sıcak Dövme"],
            ["donus", "📥 İade / Uygunsuzluk", "Sıcak Dövme → Prototip"],
            ["rapor", "📊 Raporlar", "Göstergeler ve analiz"],
          ] as const
        ).map(([k, e, alt]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSekme(k)}
            aria-current={sekme === k ? "page" : undefined}
            className={`rounded-xl px-2 py-2.5 text-sm font-bold transition sm:text-base ${
              sekme === k ? "bg-gradient-to-r from-vurgu to-lapis text-white shadow-lg shadow-vurgu/25" : "text-soluk hover:bg-kart-acik hover:text-white"
            }`}
          >
            {e}
            <span className={`hidden text-xs font-medium sm:block ${sekme === k ? "text-krem/80" : "text-soluk"}`}>{alt}</span>
          </button>
        ))}
      </nav>

      {sekme === "donus" && (
        <DonusSekmesi
          kimlik={kimlik}
          onSecim={donusSecim}
          onSecimKullanildi={donusSecimKullanildi}
          surum={surum}
          onDegisti={() => setSurum((n) => n + 1)}
          onKimlikGerekli={() => setKimlikAcik(true)}
          bildir={bildir}
        />
      )}
      {sekme === "rapor" && <RaporSekmesi surum={surum} bildir={bildir} />}

      <div className={`mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start ${sekme === "teslim" ? "" : "hidden"}`}>
        {/* ---- Yeni sevkiyat ---- */}
        <section className="rounded-2xl border border-cizgi bg-kart p-4 sm:p-5">
          <h2 className="text-xl font-extrabold text-white">Yeni Sevk Kaydı (Zimmet Çıkışı)</h2>
          <p className="mt-1 text-sm text-soluk">
            Malzemeyi ve adedi seçin, Prototip biriminin iliştirdiği izlenebilirlik etiketinin fotoğrafını ekleyin ve
            zimmet ve kullanım şartlarını onaylayın.
          </p>
          {katalogHata && (
            <p className="mt-3 rounded-lg border border-hata/60 bg-hata/10 px-3 py-2 text-sm text-hata">{katalogHata}</p>
          )}

          <Adim no={1} baslik="Malzeme" tamam={!!secili} hata={denendi && !secili}>
            <div className="grid gap-2 sm:grid-cols-3">
              <Secim etiket="Ölçü grubu">
                <select
                  aria-label="Ölçü grubu"
                  value={grup}
                  onChange={(e) => {
                    setGrup(e.target.value);
                    setKategori("");
                    setKalemId("");
                  }}
                  className={secimSinifi}
                >
                  <option value="">Seçin…</option>
                  {OLCU_GRUPLARI.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </Secim>
              <Secim etiket="Kategori">
                <select
                  aria-label="Kategori"
                  value={kategori}
                  disabled={!grup}
                  onChange={(e) => {
                    setKategori(e.target.value);
                    setKalemId("");
                  }}
                  className={secimSinifi}
                >
                  <option value="">{grup ? "Seçin…" : "Önce ölçü grubu"}</option>
                  {kategoriler.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </Secim>
              <Secim etiket="Malzeme">
                <select
                  aria-label="Malzeme"
                  value={kalemId}
                  disabled={!kategori}
                  onChange={(e) => setKalemId(e.target.value)}
                  className={secimSinifi}
                >
                  <option value="">{kategori ? "Seçin…" : "Önce kategori"}</option>
                  {malzemeler.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.parca}
                      {k.ring_mi && k.ring_capi ? ` (Ø${k.ring_capi})` : ""}
                    </option>
                  ))}
                </select>
              </Secim>
            </div>
            {secili && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-lapis bg-lapis/30 px-3 py-2.5 text-sm">
                <span className="font-bold text-white">
                  {secili.parca}
                  {secili.ring_mi && secili.ring_capi ? ` • Ø${secili.ring_capi} mm` : ""}
                </span>
                <span className="text-soluk">
                  {secili.olcu_grubu} / {secili.kategori}
                </span>
                <span className="text-soluk">
                  Depoda kayıtlı stok:{" "}
                  <strong className={durum === "kritik" ? "text-red-300" : "text-metin"}>
                    {secili.stok ?? "—"}
                  </strong>{" "}
                  ({DURUM_ETIKET[durum!]})
                </span>
              </div>
            )}
          </Adim>

          <Adim no={2} baslik="Adet ve not" tamam={adetSayi > 0} hata={denendi && adetSayi <= 0}>
            <div className="grid gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
              <Secim etiket="Adet">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Adet"
                  value={adet}
                  onChange={(e) => setAdet(e.target.value)}
                  className={`${secimSinifi} text-center font-mono text-xl`}
                />
              </Secim>
              <Secim etiket="Açıklama (isteğe bağlı)">
                <input
                  type="text"
                  maxLength={500}
                  value={aciklama}
                  onChange={(e) => setAciklama(e.target.value)}
                  placeholder="ör. 3. hat dövme presi için"
                  className={`${secimSinifi} font-normal`}
                />
              </Secim>
            </div>
            {secili && secili.stok !== null && adetSayi > secili.stok && (
              <p className="mt-2 text-sm text-uyari">
                Kayıtlı stok ({secili.stok}) talep edilen adetten az. Kayıt yapılabilir; stoktan düşüm yapılmaz.
              </p>
            )}
          </Adim>

          <Adim no={3} baslik="İzlenebilirlik etiketi" tamam={!!foto} hata={denendi && !foto}>
            <p className="mb-3 text-sm text-soluk">
              Prototip birimi malzemeye izlenebilirlik etiketini iliştirdikten sonra etiketin okunaklı göründüğü bir
              fotoğraf çekin. Fotoğraf yüklenmeden önce otomatik olarak sıkıştırılır.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => kameraRef.current?.click()}
                disabled={fotoIsleniyor}
                className="rounded-xl bg-vurgu px-3 py-3 text-sm font-bold text-white transition hover:bg-vurgu-acik disabled:opacity-60"
              >
                📷 Fotoğraf çek
              </button>
              <button
                type="button"
                onClick={() => dosyaRef.current?.click()}
                disabled={fotoIsleniyor}
                className="rounded-xl border border-cizgi bg-zemin px-3 py-3 text-sm font-bold text-metin transition hover:border-vurgu hover:text-white disabled:opacity-60"
              >
                🖼 Fotoğraf yükle
              </button>
              <input ref={kameraRef} type="file" accept="image/*" capture="environment" hidden onChange={fotoSec} />
              <input ref={dosyaRef} type="file" accept="image/*" hidden onChange={fotoSec} aria-label="Fotoğraf dosyası" />
            </div>
            {fotoIsleniyor && <p className="mt-3 text-sm text-soluk">Fotoğraf küçültülüyor…</p>}
            {foto && !fotoIsleniyor && (
              <div className="mt-3 flex items-start gap-3 rounded-xl border border-cizgi bg-zemin/50 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={foto.url}
                  alt="İzlenebilirlik etiketi fotoğrafı önizleme"
                  className="max-h-48 max-w-[55%] rounded-lg border border-cizgi object-contain"
                />
                <div className="min-w-0 text-xs text-soluk">
                  <p className="font-semibold text-basari">✓ Fotoğraf hazır</p>
                  <p className="mt-1">
                    {foto.genislik}×{foto.yukseklik} px • {foto.genislik >= foto.yukseklik ? "yatay" : "dikey"}
                  </p>
                  <p>
                    {boyutYaz(foto.blob.size)}{" "}
                    <span className="text-soluk/70">(orijinal {boyutYaz(foto.orijinalBoyut)})</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setFoto(null)}
                    className="mt-2 rounded-lg border border-cizgi px-2.5 py-1 font-semibold text-metin hover:border-hata hover:text-hata"
                  >
                    Kaldır
                  </button>
                </div>
              </div>
            )}
          </Adim>

          <Adim no={4} baslik="Zimmet ve kullanım şartları" tamam={sozlesmeOnay} hata={denendi && !sozlesmeOnay} son>
            {sozlesmeOnay ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-basari/50 bg-basari/10 px-3 py-2.5 text-sm">
                <span className="font-semibold text-basari">✓ Okudum, onaylıyorum — {ad}</span>
                <button type="button" onClick={() => setSozlesmeAcik(true)} className="text-xs font-semibold text-soluk underline">
                  Şartları göster
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => (ad ? setSozlesmeAcik(true) : setKimlikAcik(true))}
                className="w-full rounded-xl border border-dashed border-vurgu/70 bg-vurgu/10 px-3 py-3 text-sm font-bold text-vurgu-acik transition hover:bg-vurgu/20"
              >
                Zimmet ve kullanım şartlarını oku ve onayla
              </button>
            )}
          </Adim>

          <button
            type="button"
            onClick={kaydet}
            disabled={kaydediliyor || fotoIsleniyor}
            className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-base font-extrabold transition disabled:opacity-60 ${
              eksikler.length === 0
                ? "bg-gradient-to-r from-vurgu via-mor to-magenta text-white shadow-lg shadow-mor/30 hover:brightness-110"
                : "border border-cizgi bg-zemin text-soluk"
            }`}
          >
            {kaydediliyor ? "Kaydediliyor, PDF hazırlanıyor…" : "📄 Kaydet ve zimmet tutanağını oluştur (PDF)"}
          </button>
          {eksikler.length > 0 && (
            <p className="mt-2 text-center text-xs text-soluk">Eksik adımlar: {eksikler.join(" • ")}</p>
          )}
        </section>

        {/* ---- Geçmiş ---- */}
        <section ref={gecmisRef} className="scroll-mt-4 rounded-2xl border border-cizgi bg-kart">
          <div className="flex items-center justify-between gap-2 border-b border-cizgi px-4 py-3 sm:px-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-soluk">Sevk Kayıtları</h3>
            <span className="text-xs text-soluk">{toplam} kayıt</span>
          </div>
          {gecmisHata && (
            <p className="mx-4 mt-3 rounded-lg border border-uyari/60 bg-uyari/10 px-3 py-2 text-sm text-uyari sm:mx-5">
              {gecmisHata}
            </p>
          )}
          {satirlar.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-soluk">
              {gecmisYukleniyor ? "Yükleniyor…" : "Henüz sevkiyat kaydı yok."}
            </p>
          ) : (
            <ul className={`divide-y divide-cizgi/60 ${gecmisYukleniyor ? "opacity-60" : ""}`}>
              {satirlar.map((s) => (
                <li key={s.id} className="flex gap-3 px-4 py-3.5 sm:px-5">
                  <a
                    href={fotoUrl[s.foto_yolu] ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-cizgi bg-zemin"
                    title="İzlenebilirlik etiketi fotoğrafını aç"
                  >
                    {fotoUrl[s.foto_yolu] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={fotoUrl[s.foto_yolu]} alt={`${s.parca} izlenebilirlik etiketi fotoğrafı`} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <span className="text-xs text-soluk">foto</span>
                    )}
                  </a>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="font-mono text-xs font-bold text-vurgu-acik">{belgeNo(s.id, s.created_at)}</p>
                      <p className="font-mono text-xs text-soluk">{tarihYaz(s.created_at)}</p>
                    </div>
                    <p className="mt-0.5 font-bold text-white">
                      {s.adet} adet {s.parca}
                      {s.ring_capi ? ` • Ø${s.ring_capi}` : ""}
                    </p>
                    <p className="text-xs text-soluk">
                      {s.olcu_grubu} / {s.kategori}
                    </p>
                    <p className="mt-1 text-sm text-metin">
                      <span className="text-soluk">Teslim eden:</span> {s.teslim_eden ?? "—"}{" "}
                      <span className="text-soluk">({s.teslim_eden_birim})</span>
                    </p>
                    <p className="text-sm text-metin">
                      <span className="text-soluk">Teslim alan:</span> {s.teslim_alan}{" "}
                      <span className="text-soluk">({s.teslim_alan_birim})</span>
                    </p>
                    {s.aciklama && <p className="mt-0.5 break-words text-sm text-soluk">{s.aciklama}</p>}
                    <DonusDurumRozeti s={s} />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => pdfIndir(s)}
                        disabled={pdfMesgul === s.id}
                        className="rounded-lg border border-cizgi bg-zemin px-3 py-1.5 text-xs font-bold text-metin transition hover:border-vurgu hover:text-white disabled:opacity-60"
                      >
                        {pdfMesgul === s.id ? "Hazırlanıyor…" : "📄 Zimmet tutanağı"}
                      </button>
                      {(s.disarida ?? s.adet) > 0 && s.disarida !== undefined && (
                        <button
                          type="button"
                          onClick={() => {
                            setDonusSecim(s.id);
                            setSekme("donus");
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="rounded-lg border border-mor/70 bg-mor/20 px-3 py-1.5 text-xs font-bold text-krem transition hover:bg-mor/35"
                        >
                          📥 İade kaydı
                        </button>
                      )}
                      {s.prototip_onay ? (
                        <span className="rounded-lg border border-basari/60 bg-basari/15 px-3 py-1.5 text-xs font-bold text-basari">
                          ✓ Prototip birimi tarafından onaylandı
                          <span className="ml-1 font-medium text-soluk">
                            · {s.prototip_onaylayan}, {tarihYaz(s.prototip_onay_tarihi)}
                          </span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setOnaylanan(s)}
                          className="rounded-lg border border-uyari/70 bg-uyari/10 px-3 py-1.5 text-xs font-bold text-uyari transition hover:bg-uyari/20"
                        >
                          Prototip birimi tarafından onayla
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSilinen(s)}
                        className="ml-auto rounded-lg border border-red-500/50 px-3 py-1.5 text-xs font-bold text-red-300 transition hover:bg-red-600/20"
                        aria-label={`${belgeNo(s.id, s.created_at)} sevkiyatını sil`}
                      >
                        🗑 Sil
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {toplam > 0 && (
            <div className="flex flex-col items-center gap-3 border-t border-cizgi px-4 py-3 sm:flex-row sm:justify-between sm:px-5">
              <p className="text-xs text-soluk">
                {toplam} sevkiyat • Sayfa {sayfa} / {toplamSayfa}
              </p>
              <Sayfalama sayfa={sayfa} toplamSayfa={toplamSayfa} onGit={sayfayaGit} />
            </div>
          )}
        </section>
      </div>

      <footer className="zemin-yazi mt-10 text-center text-xs text-sayfa-soluk">
        Kalıp Dış Sevkiyat • {TESLIM_EDEN_BIRIM} → {TESLIM_ALAN_BIRIM} • © {new Date().getFullYear()} Sinerji Yüksek
        Teknoloji
      </footer>

      {kimlikAcik && (kimlik || kimlikTaslak) && (
        <SevkiyatKimlikModal
          baslangic={(kimlik ?? kimlikTaslak)!}
          kapatilabilir={kimlik !== null}
          onOnayla={(yeni) => {
            if (yeni.teslimAlan !== ad) setSozlesmeOnay(false); // şartları onaylayan kişi değişti
            setKimlik(yeni);
            depoYaz(DEPOLAMA.sevkiyatAd, yeni.teslimAlan);
            depoYaz(DEPOLAMA.personel, yeni.teslimEden);
            setKimlikAcik(false);
          }}
          onKapat={() => setKimlikAcik(false)}
          onPanelSecimi={onPanelDegistir}
        />
      )}
      {sozlesmeAcik && ad && (
        <SozlesmeModal
          ad={ad}
          onOnayla={() => {
            setSozlesmeOnay(true);
            setSozlesmeAcik(false);
          }}
          onKapat={() => setSozlesmeAcik(false)}
        />
      )}
      {onaylanan && (
        <PrototipOnayModal
          sevkiyat={onaylanan}
          baslangic={onaylanan.teslim_eden ?? kimlik?.teslimEden ?? depoOku(DEPOLAMA.personel) ?? ""}
          onOnayla={onayla}
          onKapat={() => setOnaylanan(null)}
        />
      )}

      {silinen && <SilmeOnayModal sevkiyat={silinen} onSil={sil} onKapat={() => setSilinen(null)} />}

      <Bildirimler liste={bildirimler} onKapat={kapat} />
    </div>
  );
}

function Adim({
  no,
  baslik,
  tamam,
  hata,
  son,
  children,
}: {
  no: number;
  baslik: string;
  tamam: boolean;
  hata: boolean;
  son?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`relative mt-5 pl-11 ${son ? "" : "pb-1"}`}>
      {!son && <span aria-hidden className="absolute left-[15px] top-9 bottom-[-14px] w-px bg-cizgi" />}
      <span
        className={`absolute left-0 top-0 grid h-8 w-8 place-items-center rounded-full border-2 text-sm font-black ${
          tamam
            ? "border-basari bg-basari text-gece"
            : hata
              ? "border-uyari bg-uyari/15 text-uyari"
              : "border-cizgi bg-zemin text-soluk"
        }`}
      >
        {tamam ? "✓" : no}
      </span>
      <p className={`mb-2 pt-1 text-sm font-bold uppercase tracking-wider ${hata ? "text-uyari" : "text-metin"}`}>{baslik}</p>
      {children}
    </div>
  );
}

function Secim({ etiket, children }: { etiket: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-soluk">{etiket}</span>
      {children}
    </label>
  );
}

function Taraf({ harf, renk, baslik, ad }: { harf?: string; renk: string; baslik: string; ad?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${renk} text-lg font-black text-white`}
      >
        {(harf || "?").charAt(0).toLocaleUpperCase("tr-TR")}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-soluk">{baslik}</p>
        <p className="truncate text-base font-bold text-white">{ad || "—"}</p>
      </div>
    </div>
  );
}

function DonusDurumRozeti({ s }: { s: SevkiyatListe }) {
  if (s.disarida === undefined) return null;
  const donen = s.adet - s.disarida;
  const parcalar = [
    s.iade_saglam ? `${s.iade_saglam} uygun` : null,
    s.iade_bozuk ? `${s.iade_bozuk} uygunsuz` : null,
    s.iade_hurda ? `${s.iade_hurda} hurda` : null,
  ].filter(Boolean);
  const renk =
    s.disarida === 0
      ? "border-basari/50 bg-basari/10 text-basari"
      : donen > 0
        ? "border-uyari/50 bg-uyari/10 text-uyari"
        : "border-mor/60 bg-mor/20 text-krem";
  return (
    <p className={`mt-1.5 inline-block rounded-lg border px-2 py-1 text-xs font-bold ${renk}`}>
      {s.disarida === 0 ? "İade tamamlandı" : donen > 0 ? `Kısmi iade • zimmette ${s.disarida}` : `Zimmette: ${s.disarida} adet`}
      {parcalar.length > 0 && <span className="font-medium"> ({parcalar.join(", ")})</span>}
    </p>
  );
}
