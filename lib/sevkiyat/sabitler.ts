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
export const SOZLESME_SURUMU = "v2";
export const SOZLESME_MADDELERI: Record<string, string[]> = {
  v1: [
    "Teslim aldığım malzemeyi yalnızca Sıcak Dövme biriminin üretim faaliyetlerinde, amacına uygun şekilde kullanacağımı,",
    "Malzeme bende kaldığı süre boyunca muhafazasından; oluşabilecek hasar, kayıp veya eksiklikten Sıcak Dövme biriminin sorumlu olduğunu,",
    "Malzemeyi işim bittiğinde ya da Prototip bölümü talep ettiğinde aynı adette ve teslim aldığım hâliyle iade edeceğimi, üzerindeki etiketi sökmeyeceğimi,",
    "Bu formdaki bilgilerin ve eklediğim etiket fotoğrafının doğru olduğunu ve bu onayın elektronik olarak kayıt altına alındığını",
  ],
  v2: [
    "Geçici tahsis kapsamında zimmetime aldığım kalıp / malzemeyi yalnızca Sıcak Dövme biriminin üretim faaliyetlerinde, teknik şartlarına ve kullanım talimatlarına uygun şekilde kullanacağımı,",
    "Malzeme zimmetimde kaldığı süre boyunca muhafazasından; oluşabilecek hasar, kayıp veya uygunsuzluklardan Sıcak Dövme biriminin sorumlu olduğunu ve tespit edilen her uygunsuzluğun Prototip bölümüne gecikmeksizin bildirileceğini,",
    "Malzemeyi kullanım tamamlandığında ya da Prototip bölümünün talebi üzerine aynı adette ve teslim alındığı koşulda iade edeceğimi, üzerindeki izlenebilirlik etiketini sökmeyeceğimi,",
    "Bu formdaki bilgilerin ve eklediğim izlenebilirlik etiketi fotoğrafının doğru olduğunu ve bu onayın elektronik kayıt olarak saklandığını",
  ],
};
export const SOZLESME_SONU = "okudum, anladım ve kabul ediyorum.";

export function belgeNo(id: number, tarih: string): string {
  const yil = new Intl.DateTimeFormat("tr-TR", { year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(tarih));
  return `SVK-${yil}-${String(id).padStart(5, "0")}`;
}

/** İade / uygunsuzluk kayıt numarası */
export function donusNo(id: number, tarih: string): string {
  const yil = new Intl.DateTimeFormat("tr-TR", { year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(tarih));
  return `İAD-${yil}-${String(id).padStart(5, "0")}`;
}

export const DONUS_DURUM_ETIKET = { saglam: "Uygun", bozuk: "Uygunsuz", hurda: "Hurda" } as const;

export const TAMIR_DURUM_ETIKET = {
  beklemede: "Onarım bekliyor",
  tamirde: "Onarımda",
  tamir_edildi: "Onarıldı",
  hurda: "Hurdaya ayrıldı",
  teslim_edildi: "Sıcak Dövme'ye iade edildi",
} as const;

/** "Proses adımı" için başlangıç önerileri (yazılanlar da öneriye eklenir) */
export const SUREC_ONERILERI = ["Presleme (dövme)", "Kalıp bağlama / ayar", "Kalıp söküm", "Elleçleme / taşıma", "Isıl işlem", "Depolama"];

/** Dönüş formunda en fazla fotoğraf */
export const DONUS_MAKS_FOTO = 4;
