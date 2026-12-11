/** Supabase Storage kovası (özel) */
export const FOTO_KOVASI = "sevkiyat-fotograflari";

export const TESLIM_EDEN_BIRIM = "Prototip Bölümü";
export const TESLIM_ALAN_BIRIM = "Sıcak Dövme";
export const SIRKET_UNVANI = "Sinerji Yüksek Teknoloji A.Ş.";

/** Fotoğraf sıkıştırma: en uzun kenar ve JPEG kalitesi */
export const FOTO_MAKS_KENAR = 1600;
export const FOTO_KALITE = 0.72;

/**
 * Teslim şartları. Metin değişirse SURUM da artırılmalı; her kayıtta hangi
 * sürümün onaylandığı saklanır ve PDF'te o sürümün maddeleri basılır.
 */
export const SOZLESME_SURUMU = "v1";
export const SOZLESME_MADDELERI: Record<string, string[]> = {
  v1: [
    "Teslim aldığım malzemeyi yalnızca Sıcak Dövme biriminin üretim faaliyetlerinde, amacına uygun şekilde kullanacağımı,",
    "Malzeme bende kaldığı süre boyunca muhafazasından; oluşabilecek hasar, kayıp veya eksiklikten Sıcak Dövme biriminin sorumlu olduğunu,",
    "Malzemeyi işim bittiğinde ya da Prototip bölümü talep ettiğinde aynı adette ve teslim aldığım hâliyle iade edeceğimi, üzerindeki etiketi sökmeyeceğimi,",
    "Bu formdaki bilgilerin ve eklediğim etiket fotoğrafının doğru olduğunu ve bu onayın elektronik olarak kayıt altına alındığını",
  ],
};
export const SOZLESME_SONU = "okudum, anladım ve kabul ediyorum.";

export function belgeNo(id: number, tarih: string): string {
  const yil = new Intl.DateTimeFormat("tr-TR", { year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(tarih));
  return `SVK-${yil}-${String(id).padStart(5, "0")}`;
}

export function donusNo(id: number, tarih: string): string {
  const yil = new Intl.DateTimeFormat("tr-TR", { year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(tarih));
  return `DÖN-${yil}-${String(id).padStart(5, "0")}`;
}

export const DONUS_DURUM_ETIKET = { saglam: "Sağlam", bozuk: "Bozuk", hurda: "Hurda" } as const;

export const TAMIR_DURUM_ETIKET = {
  beklemede: "Tamir bekliyor",
  tamirde: "Tamirde",
  tamir_edildi: "Tamir edildi",
  hurda: "Hurda",
  teslim_edildi: "Prese teslim edildi",
} as const;

/** "Nerede oldu?" için başlangıç önerileri (yazılanlar da öneriye eklenir) */
export const SUREC_ONERILERI = ["Pres sırasında", "Kalıp bağlama", "Kalıp söküm", "Taşıma", "Isıl işlem", "Depolama"];

/** Dönüş formunda en fazla fotoğraf */
export const DONUS_MAKS_FOTO = 4;
