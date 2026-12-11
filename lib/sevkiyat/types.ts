export interface Sevkiyat {
  id: number;
  created_at: string;
  kalem_id: number | null;
  olcu_grubu: string;
  kategori: string;
  parca: string;
  ring_capi: number | null;
  adet: number;
  teslim_eden_birim: string;
  teslim_alan_birim: string;
  /** Teslim eden Prototip personeli (eski kayıtlarda boş olabilir) */
  teslim_eden: string | null;
  teslim_alan: string;
  aciklama: string | null;
  foto_yolu: string;
  foto_genislik: number | null;
  foto_yukseklik: number | null;
  sozlesme_surumu: string;
  prototip_onay: boolean;
  prototip_onaylayan: string | null;
  prototip_onay_tarihi: string | null;
  /** Çıkışta depo stoğundan düşüldü mü */
  stok_dusuldu?: boolean;
}

/** sevkiyat_listesi görünümü: sevkiyat + dönüş özetleri */
export interface SevkiyatListe extends Sevkiyat {
  iade_saglam?: number;
  iade_bozuk?: number;
  iade_hurda?: number;
  /** Henüz dönmemiş adet */
  disarida?: number;
  son_donus?: string | null;
}

export type DonusDurumu = "saglam" | "bozuk" | "hurda";
export type TamirDurumu = "beklemede" | "tamirde" | "tamir_edildi" | "hurda" | "teslim_edildi";

/** Dönüş / bozuk parça kaydı */
export interface Donus {
  id: number;
  created_at: string;
  kaynak: "sevkiyat" | "pres";
  sevkiyat_id: number | null;
  kalem_id: number | null;
  olcu_grubu: string | null;
  kategori: string | null;
  parca: string;
  ring_capi: number | null;
  adet: number;
  durum: DonusDurumu;
  getiren: string;
  teslim_alan: string;
  ariza_turu: string | null;
  surec_asamasi: string | null;
  makine: string | null;
  olay_tarihi: string | null;
  vurus_sayisi: number | null;
  olasi_neden: string | null;
  hikaye: string | null;
  fotolar: string[];
  stok_islendi: boolean;
  kok_neden: string | null;
  karar: "tamir" | "hurda" | null;
  degerlendirme_notu: string | null;
  degerlendiren: string | null;
  degerlendirme_tarihi: string | null;
  tamir_durumu: TamirDurumu | null;
  tamir_notu: string | null;
  tamir_guncelleyen: string | null;
  tamir_tarihi: string | null;
}

export interface DonusSecenekleri {
  ariza: string[];
  neden: string[];
  makine: string[];
  surec: string[];
}

/** Sevkiyat ekranına girişte sorulan iki taraf */
export interface SevkiyatKimlik {
  /** Prototip Bölümü personeli */
  teslimEden: string;
  /** Sıcak Dövme çalışanı */
  teslimAlan: string;
}

/** Tarayıcıda sıkıştırılmış etiket fotoğrafı */
export interface SikistirilmisFoto {
  blob: Blob;
  genislik: number;
  yukseklik: number;
  /** Önizleme için object URL (işi bitince revoke edilmeli) */
  url: string;
  orijinalBoyut: number;
}
