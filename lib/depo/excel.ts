import type { CellValue } from "exceljs";
import { bicimlendir, dosyaIndir, type Sutun } from "../excel";
import { tarihYaz } from "../format";
import { RING_CAP_MAX, RING_CAP_MIN } from "./sabitler";
import { hareketMetni, kalemDurumu, kalemSirala } from "./yardimci";
import type { DepoHareket, DepoKalem, ExcelDegisiklik } from "./types";

/** Stok şablonunun sabit başlıkları. Yükleme sırasında birebir aranır. */
export const STOK_BASLIKLARI = ["Satır kodu", "Ölçü grubu", "Kategori", "Parça", "Stok", "Minimum stok", "Ring çapı (mm)"];

const XLSX_TURU = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function bugun(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
}

async function kitapOlustur() {
  const ExcelJS = (await import("exceljs")).default;
  const kitap = new ExcelJS.Workbook();
  kitap.creator = "Sinerji Yüksek Teknoloji - Depo ve Bitmiş İş Takip Paneli";
  kitap.created = new Date();
  return kitap;
}

/** Düzenlenip tekrar yüklenebilen stok dosyası */
export async function stokExcelIndir(kalemler: DepoKalem[]): Promise<void> {
  const kitap = await kitapOlustur();
  const sayfa = kitap.addWorksheet("Stok", { views: [{ state: "frozen", ySplit: 1 }] });
  const sutunlar: Sutun[] = [
    { header: STOK_BASLIKLARI[0], key: "kod", width: 12 },
    { header: STOK_BASLIKLARI[1], key: "grup", width: 18 },
    { header: STOK_BASLIKLARI[2], key: "kategori", width: 16 },
    { header: STOK_BASLIKLARI[3], key: "parca", width: 42 },
    { header: STOK_BASLIKLARI[4], key: "stok", width: 10 },
    { header: STOK_BASLIKLARI[5], key: "min", width: 14 },
    { header: STOK_BASLIKLARI[6], key: "cap", width: 15 },
  ];
  sayfa.columns = sutunlar.map(({ header, key, width }) => ({ header, key, width }));
  for (const k of [...kalemler].sort(kalemSirala)) {
    const satir = sayfa.addRow({
      kod: k.id,
      grup: k.olcu_grubu,
      kategori: k.kategori,
      parca: k.parca,
      stok: k.stok ?? "",
      min: k.min_stok ?? "",
      cap: k.ring_mi ? (k.ring_capi ?? "") : "",
    });
    if (kalemDurumu(k) === "kritik") {
      satir.getCell("stok").font = { bold: true, color: { argb: "FFB42318" } };
    }
    if (k.ring_mi) {
      // Ring adları sabit (Ring 1/2/3); çap hücresi düzenlenebilir
      satir.getCell("parca").font = { color: { argb: "FF64748B" } };
    } else {
      satir.getCell("cap").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    }
  }
  bicimlendir(sayfa, sutunlar);
  // Satır kodu, ölçü grubu ve kategori değiştirilmesin diye gri
  for (let r = 2; r <= sayfa.rowCount; r++) {
    for (const c of [1, 2, 3]) sayfa.getRow(r).getCell(c).font = { color: { argb: "FF64748B" } };
  }

  const bilgi = kitap.addWorksheet("Bilgi");
  bilgi.getColumn(1).width = 100;
  [
    "SİNERJİ YÜKSEK TEKNOLOJİ — Depo stok dosyası",
    "",
    "• Yalnızca 'Parça', 'Stok' ve 'Minimum stok' sütunlarını düzenleyin.",
    "• 'Satır kodu', 'Ölçü grubu' ve 'Kategori' sütunlarını değiştirmeyin; satır eklemeyin.",
    "• Boş stok = henüz sayılmamış, boş minimum = minimum tanımlı değil.",
    `• 'Ring çapı (mm)' yalnızca Yatay Kalıplar'daki Ring 1/2/3 satırlarına girilir (${RING_CAP_MIN}–${RING_CAP_MAX}); ring adları değiştirilemez.`,
    "• Dosyayı panelde 'Excel / CSV yükle' ile geri yükleyin; değişiklikler onayınızla uygulanır",
    "  ve her biri işlem geçmişine adınızla kaydedilir.",
  ].forEach((t, i) => {
    bilgi.getCell(i + 1, 1).value = t;
    if (i === 0) bilgi.getCell(1, 1).font = { bold: true, size: 13 };
  });

  const tampon = await kitap.xlsx.writeBuffer();
  dosyaIndir(new Blob([tampon], { type: XLSX_TURU }), `Sinerji_Stok_${bugun()}.xlsx`);
}

/** Tüm depo hareketleri */
export async function hareketExcelIndir(hareketler: DepoHareket[]): Promise<void> {
  const kitap = await kitapOlustur();
  const sayfa = kitap.addWorksheet("Hareketler", { views: [{ state: "frozen", ySplit: 1 }] });
  const sutunlar: Sutun[] = [
    { header: "Tarih", key: "tarih", width: 18 },
    { header: "Ölçü grubu", key: "grup", width: 16 },
    { header: "Kategori", key: "kategori", width: 16 },
    { header: "Parça", key: "parca", width: 34 },
    { header: "İşlem", key: "islem", width: 34 },
    { header: "Miktar", key: "miktar", width: 9 },
    { header: "Eski değer", key: "eski", width: 12 },
    { header: "Yeni değer", key: "yeni", width: 12 },
    { header: "Personel", key: "personel", width: 20 },
    { header: "Vardiya", key: "vardiya", width: 10 },
    { header: "Açıklama", key: "aciklama", width: 40 },
    { header: "Hatalı işlem", key: "hatali", width: 13 },
    { header: "Hatalı işaretleyen", key: "isaretleyen", width: 20 },
  ];
  sayfa.columns = sutunlar.map(({ header, key, width }) => ({ header, key, width }));
  const sayiMi = (v: string | null) => (v !== null && /^\d+$/.test(v) ? Number(v) : (v ?? ""));
  for (const h of hareketler) {
    const satir = sayfa.addRow({
      tarih: tarihYaz(h.created_at),
      grup: h.olcu_grubu,
      kategori: h.kategori,
      parca: h.parca,
      islem: hareketMetni(h),
      miktar: h.miktar ?? "",
      eski: sayiMi(h.eski_deger),
      yeni: sayiMi(h.yeni_deger),
      personel: h.personel,
      vardiya: h.vardiya ?? "",
      aciklama: h.aciklama ?? "",
      hatali: h.hatali ? "HATALI" : "",
      isaretleyen: h.hatali ? (h.hatali_isaretleyen ?? "") : "",
    });
    if (h.hatali) satir.eachCell((c) => (c.font = { color: { argb: "FFB42318" } }));
  }
  bicimlendir(sayfa, sutunlar);
  const tampon = await kitap.xlsx.writeBuffer();
  dosyaIndir(new Blob([tampon], { type: XLSX_TURU }), `Sinerji_Tum_Hareketler_${bugun()}.xlsx`);
}

// ---------------------------------------------------------------------
// İçe aktarma
// ---------------------------------------------------------------------

type Hucre = string | number;

function hucreDegeri(v: CellValue | undefined): Hucre {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return v;
  if (typeof v === "string") return v;
  if (typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") {
    if ("richText" in v && Array.isArray(v.richText)) return v.richText.map((p) => p.text).join("");
    if ("result" in v) return hucreDegeri(v.result as CellValue);
    if ("text" in v && typeof v.text === "string") return v.text;
  }
  return "";
}

/** Prototipteki CSV ayrıştırıcının aynısı (; veya , ayraç, tırnaklı alanlar) */
export function csvAyristir(metin: string): string[][] {
  const t = metin.replace(/^﻿/, "");
  const ayrac = t.split(/\r?\n/)[0].includes(";") ? ";" : ",";
  const satirlar: string[][] = [];
  let satir: string[] = [];
  let deger = "";
  let tirnak = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '"') {
      if (tirnak && t[i + 1] === '"') {
        deger += '"';
        i++;
      } else tirnak = !tirnak;
    } else if (!tirnak && c === ayrac) {
      satir.push(deger);
      deger = "";
    } else if (!tirnak && (c === "\n" || c === "\r")) {
      if (c === "\r" && t[i + 1] === "\n") i++;
      satir.push(deger);
      satirlar.push(satir);
      satir = [];
      deger = "";
    } else deger += c;
  }
  if (deger || satir.length) {
    satir.push(deger);
    satirlar.push(satir);
  }
  if (tirnak) throw new Error("CSV biçimi hatalı (kapanmamış tırnak).");
  return satirlar;
}

/** .xlsx veya .csv dosyasını satır dizisine çevirir */
export async function dosyaSatirlariniOku(dosya: File): Promise<Hucre[][]> {
  if (dosya.name.toLowerCase().endsWith(".csv")) return csvAyristir(await dosya.text());
  if (!dosya.name.toLowerCase().endsWith(".xlsx"))
    throw new Error("Yalnızca .xlsx veya .csv dosyası yükleyebilirsiniz.");
  const ExcelJS = (await import("exceljs")).default;
  const kitap = new ExcelJS.Workbook();
  try {
    await kitap.xlsx.load(await dosya.arrayBuffer());
  } catch {
    throw new Error("Excel dosyası okunamadı. Dosyanın bozuk olmadığından emin olun.");
  }
  const sayfa = kitap.worksheets[0];
  if (!sayfa) throw new Error("Excel dosyasında sayfa bulunamadı.");
  const satirlar: Hucre[][] = [];
  sayfa.eachRow({ includeEmpty: false }, (row) => {
    const hucreler: Hucre[] = [];
    for (let c = 1; c <= STOK_BASLIKLARI.length; c++) hucreler.push(hucreDegeri(row.getCell(c).value));
    satirlar.push(hucreler);
  });
  return satirlar;
}

/**
 * Yüklenen satırları güncel kalemlerle karşılaştırır.
 * Kurallar prototiple aynı: başlıklar birebir, satır kodları geçerli ve tekrarsız,
 * ölçü grubu / kategori değişmemiş, parça adı boş değil, stoklar pozitif tam sayı.
 */
export function degisiklikleriHesapla(satirlar: Hucre[][], kalemler: DepoKalem[]): ExcelDegisiklik[] {
  const baslik = satirlar[0] ?? [];
  if (STOK_BASLIKLARI.some((b, i) => String(baslik[i] ?? "").trim() !== b))
    throw new Error("Panelden indirilen stok şablonunu kullanın (başlıklar değiştirilmiş).");

  const harita = new Map(kalemler.map((k) => [k.id, k]));
  const gorulen = new Set<string>();
  const sonuc: ExcelDegisiklik[] = [];

  for (const a of satirlar.slice(1)) {
    if (a.every((v) => String(v).trim() === "")) continue;
    const kod = String(a[0]).trim();
    if (!/^\d+$/.test(kod) || gorulen.has(kod)) throw new Error(`Geçersiz veya tekrarlanan satır kodu: ${kod || "(boş)"}`);
    gorulen.add(kod);
    const k = harita.get(Number(kod));
    if (!k || String(a[1]).trim() !== k.olcu_grubu || String(a[2]).trim() !== k.kategori)
      throw new Error(`Satır grubu hatalı: ${kod}`);

    const parca = String(a[3] ?? "").trim();
    if (!parca) throw new Error(`Parça adı boş: ${kod}`);
    if (parca.length > 120) throw new Error(`Parça adı çok uzun: ${kod}`);

    const sayi = (v: Hucre): number | null => {
      const t = String(v ?? "").trim();
      if (t === "") return null;
      const x = Number(t);
      if (!Number.isSafeInteger(x) || x < 0 || x > 10_000_000) throw new Error(`Stok değeri hatalı: ${kod}`);
      return x;
    };
    const stok = sayi(a[4]);
    const min = sayi(a[5]);

    // Ring çapı: yalnızca ring satırlarında, 80–180; ring adları değiştirilemez
    const capHucre = String(a[6] ?? "").trim();
    let cap: number | null = null;
    if (k.ring_mi) {
      cap = sayi(a[6]);
      if (cap !== null && (cap < RING_CAP_MIN || cap > RING_CAP_MAX))
        throw new Error(`Ring çapı ${RING_CAP_MIN}–${RING_CAP_MAX} olmalı: ${kod}`);
    } else if (capHucre !== "") {
      throw new Error(`Ring olmayan satıra çap girilemez: ${kod}`);
    }

    const yer = `${k.olcu_grubu} / ${k.kategori} / ${k.parca}`;
    const goster = (v: number | null) => (v === null ? "—" : String(v));
    if (k.ring_mi && cap !== (k.ring_capi ?? null))
      sonuc.push({
        id: k.id,
        alan: "cap",
        deger: cap,
        etiket: `${yer}: Ring çapı ${k.ring_capi ? `Ø${k.ring_capi}` : "—"} → ${cap ? `Ø${cap}` : "—"}`,
      });
    if (parca !== k.parca && !k.ring_mi)
      sonuc.push({ id: k.id, alan: "ad", deger: parca, etiket: `${yer}: Parça adı → ${parca}` });
    if (stok !== k.stok)
      sonuc.push({ id: k.id, alan: "stok", deger: stok, etiket: `${yer}: Stok ${goster(k.stok)} → ${goster(stok)}` });
    if (min !== k.min_stok)
      sonuc.push({
        id: k.id,
        alan: "min",
        deger: min,
        etiket: `${yer}: Minimum ${goster(k.min_stok)} → ${goster(min)}`,
      });
  }
  return sonuc;
}

