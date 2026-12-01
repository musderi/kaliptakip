import type { Cell, Worksheet } from "exceljs";
import { KALIP_MAP, KATEGORI_ETIKET } from "./sabitler";
import { tarihYaz } from "./format";
import type { Islem, KalipDurum } from "./types";

export type Sutun = { header: string; key: string; width: number; numFmt?: string };

const BASLIK_RENGI = "FF213885"; // Lapis

/**
 * İki sayfalı .xlsx dosyası oluşturup indirir:
 *  1) "Güncel Durum"   – tüm kalıpların son durumu
 *  2) "İşlem Geçmişi"  – tüm tarihli işlemler (yeniden eskiye)
 */
export async function excelIndir(durumlar: KalipDurum[], islemler: Islem[]): Promise<void> {
  const ExcelJS = (await import("exceljs")).default;
  const kitap = new ExcelJS.Workbook();
  kitap.creator = "Sinerji Yüksek Teknoloji - Kalıp Yönetim Paneli";
  kitap.created = new Date();

  // ---- 1) Güncel Durum ----
  const durumSayfa = kitap.addWorksheet("Güncel Durum", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const durumSutunlari: Sutun[] = [
    { header: "Kalıp Adı", key: "ad", width: 18 },
    { header: "Kategori", key: "kategori", width: 14 },
    { header: "Son Çekirdek No", key: "cekirdek", width: 16 },
    { header: "Güncel Ölçü (mm)", key: "olcu", width: 17, numFmt: "0.0##" },
    { header: "Son İşlem Tarihi", key: "tarih", width: 19 },
    { header: "İşlemi Yapan", key: "personel", width: 20 },
    { header: "Açıklama", key: "aciklama", width: 40 },
    { header: "Toplam İşlem", key: "adet", width: 13 },
  ];
  durumSayfa.columns = durumSutunlari.map(({ header, key, width }) => ({ header, key, width }));
  for (const d of [...durumlar].sort((a, b) => a.sira - b.sira)) {
    durumSayfa.addRow({
      ad: d.ad,
      kategori: KATEGORI_ETIKET[d.kategori] ?? d.kategori,
      cekirdek: d.son_cekirdek_no ?? "",
      olcu: d.son_olcu_mm ?? "",
      tarih: d.son_islem_tarihi ? tarihYaz(d.son_islem_tarihi) : "",
      personel: d.son_personel ?? "",
      aciklama: d.son_aciklama ?? "",
      adet: d.islem_sayisi ?? 0,
    });
  }
  bicimlendir(durumSayfa, durumSutunlari);

  // ---- 2) İşlem Geçmişi ----
  const gecmisSayfa = kitap.addWorksheet("İşlem Geçmişi", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const gecmisSutunlari: Sutun[] = [
    { header: "Tarih / Saat", key: "tarih", width: 19 },
    { header: "Kalıp Adı", key: "ad", width: 18 },
    { header: "Kategori", key: "kategori", width: 14 },
    { header: "Çekirdek No", key: "cekirdek", width: 13 },
    { header: "İşlenen Ölçü (mm)", key: "olcu", width: 18, numFmt: "0.0##" },
    { header: "İşlemi Yapan", key: "personel", width: 20 },
    { header: "Açıklama", key: "aciklama", width: 40 },
    { header: "Düzeltilme", key: "duzeltme", width: 19 },
  ];
  gecmisSayfa.columns = gecmisSutunlari.map(({ header, key, width }) => ({ header, key, width }));
  for (const i of islemler) {
    const kalip = KALIP_MAP[i.kalip_kod];
    gecmisSayfa.addRow({
      tarih: tarihYaz(i.created_at),
      ad: kalip?.ad ?? i.kalip_kod,
      kategori: kalip ? KATEGORI_ETIKET[kalip.kategori] : "",
      cekirdek: i.cekirdek_no ?? "",
      olcu: i.olcu_mm,
      personel: i.personel,
      aciklama: i.aciklama ?? "",
      duzeltme: i.updated_at ? tarihYaz(i.updated_at) : "",
    });
  }
  bicimlendir(gecmisSayfa, gecmisSutunlari);

  const tampon = await kitap.xlsx.writeBuffer();
  const blob = new Blob([tampon], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const bugun = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
  dosyaIndir(blob, `kalip-takip-${bugun}.xlsx`);
}

export function bicimlendir(sayfa: Worksheet, sutunlar: Sutun[]) {
  const baslik = sayfa.getRow(1);
  baslik.height = 22;
  baslik.eachCell((hucre: Cell) => {
    hucre.font = { bold: true, color: { argb: "FFFFFFFF" } };
    hucre.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BASLIK_RENGI } };
    hucre.alignment = { vertical: "middle", horizontal: "center" };
  });
  sutunlar.forEach((s, idx) => {
    if (s.numFmt) sayfa.getColumn(idx + 1).numFmt = s.numFmt;
  });
  sayfa.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sutunlar.length } };
}

export function dosyaIndir(blob: Blob, ad: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
