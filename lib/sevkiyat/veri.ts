import { getSupabase } from "../supabase";
import { hataMesaji } from "../veri";
import { FOTO_KOVASI, SOZLESME_SURUMU } from "./sabitler";
import type { Sevkiyat, SikistirilmisFoto } from "./types";

function istemci() {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase bağlantı bilgileri tanımlı değil.");
  return sb;
}

function depolamaHatasi(m: string): string {
  if (/bucket not found/i.test(m) || /row-level security|policy|unauthorized|403/i.test(m))
    return "Fotoğraf deposu hazır değil. Supabase SQL Editor'de supabase/schema.sql dosyasını yeniden çalıştırın.";
  if (/failed to fetch|network/i.test(m)) return "Fotoğraf yüklenemedi: internet bağlantısını kontrol edin.";
  return `Fotoğraf yüklenemedi: ${m}`;
}

export async function sevkiyatSayfasiGetir(
  sayfa: number,
  boyut: number,
): Promise<{ satirlar: Sevkiyat[]; toplam: number }> {
  const bas = (sayfa - 1) * boyut;
  const { data, error, count } = await istemci()
    .from("sevkiyatlar")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(bas, bas + boyut - 1);
  if (error) throw new Error(hataMesaji(error));
  return { satirlar: (data ?? []) as Sevkiyat[], toplam: count ?? 0 };
}

/** Fotoğrafı yükler, sonra kaydı oluşturur */
export async function sevkiyatOlustur(girdi: {
  kalemId: number;
  adet: number;
  teslimEden: string;
  teslimAlan: string;
  aciklama: string;
  foto: SikistirilmisFoto;
}): Promise<Sevkiyat> {
  const simdi = new Date();
  const yol = `${simdi.getFullYear()}/${String(simdi.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.jpg`;
  const { error: yuklemeHatasi } = await istemci()
    .storage.from(FOTO_KOVASI)
    .upload(yol, girdi.foto.blob, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
  if (yuklemeHatasi) throw new Error(depolamaHatasi(yuklemeHatasi.message));

  const { data, error } = await istemci().rpc("sevkiyat_olustur", {
    p_kalem_id: girdi.kalemId,
    p_adet: girdi.adet,
    p_teslim_eden: girdi.teslimEden,
    p_teslim_alan: girdi.teslimAlan,
    p_aciklama: girdi.aciklama.trim() || null,
    p_foto_yolu: yol,
    p_foto_genislik: girdi.foto.genislik,
    p_foto_yukseklik: girdi.foto.yukseklik,
    p_sozlesme_surumu: SOZLESME_SURUMU,
  });
  if (error) throw new Error(hataMesaji(error));
  return data as Sevkiyat;
}

export async function sevkiyatOnayla(id: number, personel: string): Promise<Sevkiyat> {
  const { data, error } = await istemci().rpc("sevkiyat_onayla", { p_id: id, p_personel: personel });
  if (error) throw new Error(hataMesaji(error));
  return data as Sevkiyat;
}

/** Küçük resimler için süreli bağlantılar (yol → url) */
export async function fotoBaglantilari(yollar: string[]): Promise<Record<string, string>> {
  if (yollar.length === 0) return {};
  const { data, error } = await istemci().storage.from(FOTO_KOVASI).createSignedUrls(yollar, 60 * 60);
  if (error) throw new Error(depolamaHatasi(error.message));
  const sonuc: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) sonuc[d.path] = d.signedUrl;
  return sonuc;
}

export async function fotoIndir(yol: string): Promise<Blob> {
  const { data, error } = await istemci().storage.from(FOTO_KOVASI).download(yol);
  if (error || !data) throw new Error(depolamaHatasi(error?.message ?? "Fotoğraf bulunamadı"));
  return data;
}

/**
 * Sevkiyat kaydını kalıcı olarak siler, ardından etiket fotoğrafını depodan kaldırır.
 * Fotoğraf silinemezse kayıt yine de silinmiş olur; dönüş değeri bunu bildirir.
 */
export async function sevkiyatSil(id: number): Promise<{ fotoSilindi: boolean }> {
  const { data, error } = await istemci().rpc("sevkiyat_sil", { p_id: id });
  if (error) throw new Error(hataMesaji(error));
  const yol = typeof data === "string" ? data : null;
  if (!yol) return { fotoSilindi: false };
  const { error: depoHatasi } = await istemci().storage.from(FOTO_KOVASI).remove([yol]);
  return { fotoSilindi: !depoHatasi };
}
