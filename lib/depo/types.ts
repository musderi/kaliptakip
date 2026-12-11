import type { Vardiya } from "./sabitler";

export interface DepoKalem {
  id: number;
  olcu_grubu: string;
  kategori: string;
  sira: number;
  parca: string;
  stok: number | null;
  min_stok: number | null;
  /** Yatay Kalıplar'daki Ring 1/2/3 satırları (şema güncellenmemişse tanımsız gelir) */
  ring_mi?: boolean;
  /** Ring çapı (mm), Ø80–180; seçilmemişse null */
  ring_capi?: number | null;
  /** Dış sevkiyattan bozuk dönen, tamir bekleyen adet (kullanılabilir stoğa dahil değil) */
  bozuk_stok?: number;
  updated_at: string;
}

export type HareketIslem = "giris" | "cikis" | "stok" | "min" | "ad" | "cap" | "bozuk" | "tamir" | "hurda";

export interface DepoHareket {
  id: number;
  created_at: string;
  kalem_id: number | null;
  olcu_grubu: string;
  kategori: string;
  parca: string;
  islem: HareketIslem;
  kaynak: "panel" | "excel" | "sevkiyat";
  miktar: number | null;
  eski_deger: string | null;
  yeni_deger: string | null;
  personel: string;
  vardiya: Vardiya | null;
  aciklama: string | null;
  /** Geçmişte "hatalı işlem" olarak işaretlenmiş mi (şema güncellenmemişse tanımsız) */
  hatali?: boolean;
  hatali_isaretleyen?: string | null;
  hatali_tarih?: string | null;
}

/** İşlem geçmişi filtreleri (boş = filtre yok) */
export interface HareketFiltresi {
  /** "YYYY-MM-DD" (İstanbul saatiyle gün) */
  gun: string;
  personel: string;
  hatali: "" | "evet" | "hayir";
  /** Yalnızca seçili ölçü grubu / kategori */
  grup: string | null;
  kategori: string | null;
}

export interface Secenek {
  deger: string;
  adet: number;
}

/** Depo panelinde işlemi yapan kişi */
export interface DepoKimlik {
  personel: string;
  vardiya: Vardiya;
}

export type KalemDurumu = "sayim" | "minyok" | "kritik" | "normal";

export interface ExcelDegisiklik {
  id: number;
  alan: "ad" | "stok" | "min" | "cap";
  deger: string | number | null;
  /** Onay penceresinde gösterilecek açıklama */
  etiket: string;
}
