export type Kategori = "dikey_hamil" | "agiz_buzme";

export interface Kalip {
  kod: string;
  ad: string;
  kisaAd: string;
  kategori: Kategori;
  sira: number;
}

/** `kalip_durum` görünümünden gelen satır */
export interface KalipDurum {
  kod: string;
  ad: string;
  kategori: Kategori;
  sira: number;
  son_islem_id: number | null;
  son_cekirdek_no: number | null;
  son_olcu_mm: number | null;
  son_personel: string | null;
  son_aciklama: string | null;
  son_islem_tarihi: string | null;
  islem_sayisi: number;
}

/** `islemler` tablosu satırı */
export interface Islem {
  id: number;
  kalip_kod: string;
  cekirdek_no: number | null;
  olcu_mm: number;
  personel: string;
  aciklama: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface YeniIslem {
  kalip_kod: string;
  cekirdek_no: number | null;
  olcu_mm: number;
  personel: string;
  aciklama: string | null;
}

export interface IslemDuzeltme {
  cekirdek_no: number | null;
  olcu_mm: number;
  aciklama: string | null;
}
