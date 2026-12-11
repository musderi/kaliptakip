import type { Workbook, Worksheet } from "exceljs";
import { bicimlendir, dosyaIndir, type Sutun } from "../excel";
import { tarihYaz } from "../format";
import { belgeNo, DONUS_DURUM_ETIKET, donusNo, TAMIR_DURUM_ETIKET } from "./sabitler";
import type { Donus, SevkiyatListe } from "./types";

export interface RaporVerisi {
  sevkiyatlar: SevkiyatListe[];
  donusler: Donus[];
  bagliSevkiyatlar: SevkiyatListe[];
  acikTamirler: Donus[];
}

export interface RaporOzeti {
  sevkiyatSayisi: number;
  gidenAdet: number;
  donenAdet: number;
  saglamAdet: number;
  bozukAdet: number;
  hurdaAdet: number;
  presParcaAdet: number;
  disaridaAdet: number;
  /** Dönen (ödünç) malzemede bozuk + hurda oranı, % */
  hasarOrani: number | null;
  acikTamir: number;
  enSikAriza: { deger: string; adet: number } | null;
  enSikNeden: { deger: string; adet: number } | null;
  arizaDagilimi: Grup[];
  nedenDagilimi: Grup[];
}

export interface Grup {
  deger: string;
  kayit: number;
  adet: number;
  yuzde: number;
  kumulatif: number;
  ortVurus: number | null;
  ortGun: number | null;
}

const GUN_MS = 24 * 60 * 60 * 1000;

function kullanimGunu(d: Donus, sevkiyat: Map<number, SevkiyatListe>): number | null {
  if (!d.sevkiyat_id) return null;
  const s = sevkiyat.get(d.sevkiyat_id);
  if (!s) return null;
  return Math.max(0, Math.round((Date.parse(d.created_at) - Date.parse(s.created_at)) / GUN_MS));
}

function ortalama(sayilar: number[]): number | null {
  return sayilar.length ? Math.round(sayilar.reduce((a, b) => a + b, 0) / sayilar.length) : null;
}

/** Hasarlı (bozuk + hurda) kayıtları bir alana göre gruplar, adet sırasına dizer (Pareto) */
export function grupla(
  hasarlar: Donus[],
  anahtar: (d: Donus) => string | null,
  sevkiyat: Map<number, SevkiyatListe>,
): Grup[] {
  const m = new Map<string, { kayit: number; adet: number; vurus: number[]; gun: number[] }>();
  for (const d of hasarlar) {
    const k = anahtar(d)?.trim() || "Belirtilmemiş";
    const g = m.get(k) ?? { kayit: 0, adet: 0, vurus: [], gun: [] };
    g.kayit++;
    g.adet += d.adet;
    if (d.vurus_sayisi !== null && d.vurus_sayisi !== undefined) g.vurus.push(d.vurus_sayisi);
    const gun = kullanimGunu(d, sevkiyat);
    if (gun !== null) g.gun.push(gun);
    m.set(k, g);
  }
  const toplam = [...m.values()].reduce((a, g) => a + g.adet, 0) || 1;
  let kum = 0;
  return [...m.entries()]
    .sort((a, b) => b[1].adet - a[1].adet || a[0].localeCompare(b[0], "tr"))
    .map(([deger, g]) => {
      const yuzde = (g.adet / toplam) * 100;
      kum += yuzde;
      return { deger, kayit: g.kayit, adet: g.adet, yuzde, kumulatif: kum, ortVurus: ortalama(g.vurus), ortGun: ortalama(g.gun) };
    });
}

function sevkiyatHaritasi(v: RaporVerisi) {
  return new Map([...v.bagliSevkiyatlar, ...v.sevkiyatlar].map((s) => [s.id, s]));
}

export function raporOzeti(v: RaporVerisi): RaporOzeti {
  const harita = sevkiyatHaritasi(v);
  const odunc = v.donusler.filter((d) => d.kaynak === "sevkiyat");
  const top = (l: Donus[], f: (d: Donus) => boolean) => l.filter(f).reduce((a, d) => a + d.adet, 0);
  const saglam = top(odunc, (d) => d.durum === "saglam");
  const bozuk = top(v.donusler, (d) => d.durum === "bozuk");
  const hurda = top(v.donusler, (d) => d.durum === "hurda");
  const oduncHasar = top(odunc, (d) => d.durum !== "saglam");
  const donen = top(odunc, () => true);
  const hasarlar = v.donusler.filter((d) => d.durum !== "saglam");
  const arizaDagilimi = grupla(hasarlar, (d) => d.ariza_turu, harita);
  const nedenDagilimi = grupla(hasarlar, (d) => d.kok_neden ?? d.olasi_neden, harita);
  return {
    sevkiyatSayisi: v.sevkiyatlar.length,
    gidenAdet: v.sevkiyatlar.reduce((a, s) => a + s.adet, 0),
    donenAdet: donen,
    saglamAdet: saglam,
    bozukAdet: bozuk,
    hurdaAdet: hurda,
    presParcaAdet: top(v.donusler, (d) => d.kaynak === "pres"),
    disaridaAdet: v.sevkiyatlar.reduce((a, s) => a + (s.disarida ?? s.adet), 0),
    hasarOrani: donen ? (oduncHasar / donen) * 100 : null,
    acikTamir: v.acikTamirler.reduce((a, d) => a + d.adet, 0),
    enSikAriza: arizaDagilimi[0] ? { deger: arizaDagilimi[0].deger, adet: arizaDagilimi[0].adet } : null,
    enSikNeden: nedenDagilimi[0] ? { deger: nedenDagilimi[0].deger, adet: nedenDagilimi[0].adet } : null,
    arizaDagilimi,
    nedenDagilimi,
  };
}

// ---------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------

function sayfaEkle(kitap: Workbook, ad: string, sutunlar: Sutun[], satirlar: Record<string, unknown>[]) {
  const s = kitap.addWorksheet(ad, { views: [{ state: "frozen", ySplit: 1 }] });
  s.columns = sutunlar.map(({ header, key, width }) => ({ header, key, width }));
  for (const r of satirlar) s.addRow(r);
  bicimlendir(s, sutunlar);
  s.eachRow((row, i) => {
    if (i > 1) row.alignment = { vertical: "top", wrapText: true };
  });
  return s;
}

function baslikSatiri(s: Worksheet, metin: string) {
  const r = s.addRow([metin]);
  r.font = { bold: true, size: 12, color: { argb: "FF213885" } };
  return r;
}

function grupTablosu(s: Worksheet, baslik: string, gruplar: Grup[], etiket: string) {
  s.addRow([]);
  baslikSatiri(s, baslik);
  const h = s.addRow([etiket, "Kayıt", "Adet", "Pay (%)", "Kümülatif (%)", "Ort. çevrim (vuruş)", "Ort. kullanım süresi (gün)"]);
  h.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF213885" } };
  });
  if (gruplar.length === 0) s.addRow(["Kayıt yok"]);
  for (const g of gruplar) {
    s.addRow([
      g.deger,
      g.kayit,
      g.adet,
      Math.round(g.yuzde * 10) / 10,
      Math.round(g.kumulatif * 10) / 10,
      g.ortVurus ?? "",
      g.ortGun ?? "",
    ]);
  }
}

export async function raporExcelIndir(v: RaporVerisi, bas: string, son: string, donemEtiketi: string) {
  const ExcelJS = (await import("exceljs")).default;
  const kitap = new ExcelJS.Workbook();
  kitap.creator = "Sinerji Yüksek Teknoloji - Kalıp Dış Sevkiyat ve Uygunsuzluk Yönetimi";
  kitap.created = new Date();
  const harita = sevkiyatHaritasi(v);
  const oz = raporOzeti(v);
  const yuzde = (x: number | null) => (x === null ? "—" : `%${Math.round(x * 10) / 10}`);

  // 1) Özet
  const ozet = kitap.addWorksheet("Özet");
  ozet.getColumn(1).width = 40;
  ozet.getColumn(2).width = 40;
  const b = ozet.addRow(["SİNERJİ YÜKSEK TEKNOLOJİ — Kalıp Dış Sevkiyat ve Uygunsuzluk Raporu"]);
  b.font = { bold: true, size: 14, color: { argb: "FF081849" } };
  ozet.addRow([`Dönem: ${donemEtiketi}`]);
  ozet.addRow([`Oluşturma: ${tarihYaz(new Date().toISOString())}`]);
  ozet.addRow([]);
  const satirlar: [string, string | number][] = [
    ["Sevk kaydı sayısı (Prototip → Sıcak Dövme)", oz.sevkiyatSayisi],
    ["Sevk edilen toplam adet", oz.gidenAdet],
    ["Bu sevklerden zimmette kalan (iade edilmemiş) adet", oz.disaridaAdet],
    ["İade edilen geçici tahsisli malzeme (adet)", oz.donenAdet],
    ["  • Uygun", oz.saglamAdet],
    ["  • Uygunsuz (onarılabilir)", oz.bozukAdet],
    ["  • Hurda (ıskarta)", oz.hurdaAdet],
    ["Sıcak Dövme ekipman parçası onarım talepleri (adet)", oz.presParcaAdet],
    ["Uygunsuzluk oranı (tahsisli malzemede uygunsuz + hurda / iade)", yuzde(oz.hasarOrani)],
    ["Güncel onarım bekleyen / onarımda (adet)", oz.acikTamir],
    ["En sık hata türü", oz.enSikAriza ? `${oz.enSikAriza.deger} (${oz.enSikAriza.adet} adet)` : "—"],
    ["En sık kök neden", oz.enSikNeden ? `${oz.enSikNeden.deger} (${oz.enSikNeden.adet} adet)` : "—"],
  ];
  for (const [a, d] of satirlar) {
    const r = ozet.addRow([a, d]);
    r.getCell(1).font = { bold: !a.startsWith("  ") };
  }

  // 2) Sevkiyatlar
  sayfaEkle(
    kitap,
    "Sevk Kayıtları",
    [
      { header: "Belge No", key: "no", width: 16 },
      { header: "Tarih", key: "tarih", width: 17 },
      { header: "Teslim Eden (Prototip)", key: "eden", width: 20 },
      { header: "Teslim Alan (Sıcak Dövme)", key: "alan", width: 22 },
      { header: "Ölçü Grubu", key: "grup", width: 15 },
      { header: "Kategori", key: "kategori", width: 15 },
      { header: "Malzeme", key: "parca", width: 26 },
      { header: "Ring Çapı", key: "cap", width: 10 },
      { header: "Sevk Adedi", key: "adet", width: 11 },
      { header: "Uygun İade", key: "saglam", width: 12 },
      { header: "Uygunsuz İade", key: "bozuk", width: 13 },
      { header: "Hurda", key: "hurda", width: 8 },
      { header: "Zimmette", key: "disarida", width: 10 },
      { header: "İade Durumu", key: "durum", width: 16 },
      { header: "Prototip Onayı", key: "onay", width: 24 },
      { header: "Açıklama", key: "aciklama", width: 30 },
    ],
    v.sevkiyatlar.map((s) => {
      const disarida = s.disarida ?? s.adet;
      return {
        no: belgeNo(s.id, s.created_at),
        tarih: tarihYaz(s.created_at),
        eden: s.teslim_eden ?? "",
        alan: s.teslim_alan,
        grup: s.olcu_grubu,
        kategori: s.kategori,
        parca: s.parca,
        cap: s.ring_capi ? `Ø${s.ring_capi}` : "",
        adet: s.adet,
        saglam: s.iade_saglam ?? 0,
        bozuk: s.iade_bozuk ?? 0,
        hurda: s.iade_hurda ?? 0,
        disarida,
        durum: disarida === 0 ? "İade tamamlandı" : disarida === s.adet ? "Zimmette" : "Kısmi iade",
        onay: s.prototip_onay ? `${s.prototip_onaylayan ?? ""}, ${tarihYaz(s.prototip_onay_tarihi)}` : "Bekliyor",
        aciklama: s.aciklama ?? "",
      };
    }),
  );

  // 3) Malzeme özeti
  const malzeme = new Map<string, Record<string, string | number>>();
  for (const s of v.sevkiyatlar) {
    const k = `${s.olcu_grubu}|${s.kategori}|${s.parca}`;
    const m = malzeme.get(k) ?? { grup: s.olcu_grubu, kategori: s.kategori, parca: s.parca, sevkiyat: 0, giden: 0, saglam: 0, bozuk: 0, hurda: 0, disarida: 0 };
    (m.sevkiyat as number)++;
    m.giden = (m.giden as number) + s.adet;
    m.saglam = (m.saglam as number) + (s.iade_saglam ?? 0);
    m.bozuk = (m.bozuk as number) + (s.iade_bozuk ?? 0);
    m.hurda = (m.hurda as number) + (s.iade_hurda ?? 0);
    m.disarida = (m.disarida as number) + (s.disarida ?? s.adet);
    malzeme.set(k, m);
  }
  sayfaEkle(
    kitap,
    "Malzeme Özeti",
    [
      { header: "Ölçü Grubu", key: "grup", width: 15 },
      { header: "Kategori", key: "kategori", width: 15 },
      { header: "Malzeme", key: "parca", width: 28 },
      { header: "Sevk Kaydı", key: "sevkiyat", width: 11 },
      { header: "Sevk Adedi", key: "giden", width: 11 },
      { header: "Uygun İade", key: "saglam", width: 12 },
      { header: "Uygunsuz İade", key: "bozuk", width: 13 },
      { header: "Hurda", key: "hurda", width: 8 },
      { header: "Zimmette", key: "disarida", width: 10 },
      { header: "Uygunsuzluk Oranı", key: "oran", width: 17 },
    ],
    [...malzeme.values()]
      .sort((a, b) => (b.giden as number) - (a.giden as number))
      .map((m) => {
        const donen = (m.saglam as number) + (m.bozuk as number) + (m.hurda as number);
        return { ...m, oran: donen ? yuzde((((m.bozuk as number) + (m.hurda as number)) / donen) * 100) : "—" };
      }),
  );

  // 4) Dönüş ve bozuk kayıtları
  sayfaEkle(
    kitap,
    "İade ve Uygunsuzluk Kayıtları",
    [
      { header: "Kayıt No", key: "no", width: 16 },
      { header: "Tarih", key: "tarih", width: 17 },
      { header: "İade Türü / Sevk No", key: "kaynak", width: 20 },
      { header: "Malzeme / Parça", key: "parca", width: 26 },
      { header: "Ölçü Grubu", key: "grup", width: 14 },
      { header: "Adet", key: "adet", width: 7 },
      { header: "Uygunluk", key: "durum", width: 10 },
      { header: "Bildiren (Sıcak Dövme)", key: "getiren", width: 20 },
      { header: "Teslim Alan (Prototip)", key: "alan", width: 20 },
      { header: "Hata Türü (Hata Modu)", key: "ariza", width: 20 },
      { header: "Proses Adımı", key: "surec", width: 16 },
      { header: "Ekipman / Pres No", key: "makine", width: 15 },
      { header: "Tespit Tarihi", key: "olay", width: 12 },
      { header: "Çevrim (Vuruş) Sayısı", key: "vurus", width: 13 },
      { header: "Kullanım Süresi (gün)", key: "gun", width: 12 },
      { header: "Olası Kök Neden (Ön Değerlendirme)", key: "neden", width: 24 },
      { header: "Uygunsuzluk Tanımı", key: "hikaye", width: 60 },
      { header: "Kök Neden (Prototip Analizi)", key: "kok", width: 22 },
      { header: "Uygunsuz Ürün Kararı", key: "karar", width: 14 },
      { header: "Analizi Yapan", key: "degerlendiren", width: 18 },
      { header: "Onarım Durumu", key: "tamir", width: 20 },
      { header: "Kanıt Fotoğrafı", key: "foto", width: 10 },
    ],
    v.donusler.map((d) => ({
      no: donusNo(d.id, d.created_at),
      tarih: tarihYaz(d.created_at),
      kaynak:
        d.kaynak === "pres"
          ? "Ekipman parçası (onarım talebi)"
          : d.sevkiyat_id && harita.get(d.sevkiyat_id)
            ? belgeNo(d.sevkiyat_id, harita.get(d.sevkiyat_id)!.created_at)
            : "Geçici tahsis iadesi",
      parca: `${d.parca}${d.ring_capi ? ` (Ø${d.ring_capi})` : ""}`,
      grup: d.olcu_grubu ?? "",
      adet: d.adet,
      durum: DONUS_DURUM_ETIKET[d.durum],
      getiren: d.getiren,
      alan: d.teslim_alan,
      ariza: d.ariza_turu ?? "",
      surec: d.surec_asamasi ?? "",
      makine: d.makine ?? "",
      olay: d.olay_tarihi ? d.olay_tarihi.split("-").reverse().join(".") : "",
      vurus: d.vurus_sayisi ?? "",
      gun: kullanimGunu(d, harita) ?? "",
      neden: d.olasi_neden ?? "",
      hikaye: d.hikaye ?? "",
      kok: d.kok_neden ?? "",
      karar: d.karar === "tamir" ? "Onarım" : d.karar === "hurda" ? "Hurda" : "",
      degerlendiren: d.degerlendiren ?? "",
      tamir: d.tamir_durumu ? TAMIR_DURUM_ETIKET[d.tamir_durumu] : "",
      foto: d.fotolar?.length ?? 0,
    })),
  );

  // 5) Bozulma analizi (Pareto + ömür)
  const hasarlar = v.donusler.filter((d) => d.durum !== "saglam");
  const analiz = kitap.addWorksheet("Uygunsuzluk Analizi");
  [34, 9, 9, 10, 13, 18, 18].forEach((w, i) => (analiz.getColumn(i + 1).width = w));
  const a1 = analiz.addRow(["Uygunsuzluk Analizi (Pareto) — uygunsuz ve hurda kayıtları"]);
  a1.font = { bold: true, size: 14, color: { argb: "FF081849" } };
  analiz.addRow([
    `Dönem: ${donemEtiketi} • ${hasarlar.length} kayıt, ${hasarlar.reduce((x, d) => x + d.adet, 0)} adet. ` +
      "Ort. çevrim: bildirilen çevrim (vuruş) sayılarının ortalaması; Ort. kullanım süresi: sevkten iadeye kadar geçen gün (takım ömrü göstergesi).",
  ]);
  grupTablosu(analiz, "Hata türüne göre (hata modu)", grupla(hasarlar, (d) => d.ariza_turu, harita), "Hata türü");
  grupTablosu(analiz, "Kök nedene göre (Prototip analizi; yoksa ön değerlendirme)", grupla(hasarlar, (d) => d.kok_neden ?? d.olasi_neden, harita), "Kök neden");
  grupTablosu(analiz, "Ön değerlendirmeye göre (bildirenin olası kök nedeni)", grupla(hasarlar, (d) => d.olasi_neden, harita), "Olası kök neden");
  grupTablosu(analiz, "Proses adımına göre", grupla(hasarlar, (d) => d.surec_asamasi, harita), "Proses adımı");
  grupTablosu(analiz, "Ekipmana göre", grupla(hasarlar, (d) => d.makine, harita), "Ekipman");
  grupTablosu(analiz, "Parçaya göre", grupla(hasarlar, (d) => `${d.parca}${d.olcu_grubu ? ` — ${d.olcu_grubu}` : ""}`, harita), "Parça");
  grupTablosu(
    analiz,
    "Aya göre",
    grupla(hasarlar, (d) => new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(d.created_at)), harita).sort((x, y) => x.deger.localeCompare(y.deger, "tr")),
    "Ay",
  );

  // 6) Tamir takibi (şu an açık olanlar, dönem dışı dahil)
  sayfaEkle(
    kitap,
    "Onarım Takibi",
    [
      { header: "Kayıt No", key: "no", width: 16 },
      { header: "Geliş Tarihi", key: "tarih", width: 17 },
      { header: "Bekleme (gün)", key: "gun", width: 12 },
      { header: "Parça", key: "parca", width: 28 },
      { header: "Adet", key: "adet", width: 7 },
      { header: "Kaynak", key: "kaynak", width: 18 },
      { header: "Hata Türü", key: "ariza", width: 20 },
      { header: "Onarım Durumu", key: "durum", width: 18 },
      { header: "Son Güncelleyen", key: "guncelleyen", width: 18 },
      { header: "Not", key: "not", width: 40 },
    ],
    v.acikTamirler.map((d) => ({
      no: donusNo(d.id, d.created_at),
      tarih: tarihYaz(d.created_at),
      gun: Math.round((Date.now() - Date.parse(d.created_at)) / GUN_MS),
      parca: `${d.parca}${d.ring_capi ? ` (Ø${d.ring_capi})` : ""}`,
      adet: d.adet,
      kaynak: d.kaynak === "pres" ? "Ekipman parçası" : "Geçici tahsis iadesi",
      ariza: d.ariza_turu ?? "",
      durum: d.tamir_durumu ? TAMIR_DURUM_ETIKET[d.tamir_durumu] : "",
      guncelleyen: d.tamir_guncelleyen ?? "",
      not: d.tamir_notu ?? "",
    })),
  );

  const tampon = await kitap.xlsx.writeBuffer();
  dosyaIndir(
    new Blob([tampon], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `Sinerji_Dis_Sevkiyat_Uygunsuzluk_Raporu_${bas}_${son}.xlsx`,
  );
}
