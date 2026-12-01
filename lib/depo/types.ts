import type { Vardiya } from "./sabitler";

export interface DepoKalem {
  id: number;
  olcu_grubu: string;
  kategori: string;
  sira: number;
  parca: string;
  stok: number | null;
  min_stok: number | null;
  updated_at: string;
}

export type HareketIslem = "giris" | "cikis" | "stok" | "min" | "ad";

export interface DepoHareket {
  id: number;
  created_at: string;
  kalem_id: number | null;
  olcu_grubu: string;
  kategori: string;
  parca: string;
  islem: HareketIslem;
  kaynak: "panel" | "excel";
  miktar: number | null;
  eski_deger: string | null;
  yeni_deger: string | null;
  personel: string;
  vardiya: Vardiya | null;
  aciklama: string | null;
}

/** Depo panelinde işlemi yapan kişi */
export interface DepoKimlik {
  personel: string;
  vardiya: Vardiya;
}

export type KalemDurumu = "sayim" | "minyok" | "kritik" | "normal";

export interface ExcelDegisiklik {
  id: number;
  alan: "ad" | "stok" | "min";
  deger: string | number | null;
  /** Onay penceresinde gösterilecek açıklama */
  etiket: string;
}
