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
  teslim_alan: string;
  aciklama: string | null;
  foto_yolu: string;
  foto_genislik: number | null;
  foto_yukseklik: number | null;
  sozlesme_surumu: string;
  prototip_onay: boolean;
  prototip_onaylayan: string | null;
  prototip_onay_tarihi: string | null;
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
