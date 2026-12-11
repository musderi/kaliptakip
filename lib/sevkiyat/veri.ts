import { getSupabase } from "../supabase";
import { hataMesaji } from "../veri";
import { FOTO_KOVASI, SOZLESME_SURUMU } from "./sabitler";
import type { Donus, DonusDurumu, DonusSecenekleri, Sevkiyat, SevkiyatListe, SikistirilmisFoto, TamirDurumu } from "./types";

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
export async function sevkiyatSil(id: number, personel?: string): Promise<{ fotoSilindi: boolean }> {
  const { data, error } = await istemci().rpc("sevkiyat_sil", { p_id: id, p_personel: personel ?? null });
  if (error) throw new Error(hataMesaji(error));
  const yol = typeof data === "string" ? data : null;
  if (!yol) return { fotoSilindi: false };
  const { error: depoHatasi } = await istemci().storage.from(FOTO_KOVASI).remove([yol]);
  return { fotoSilindi: !depoHatasi };
}

// ---------------------------------------------------------------------
// Dönüşler, bozuk parçalar, tamir, rapor
// ---------------------------------------------------------------------

function eksikTablo(e: { code?: string; message?: string }): boolean {
  return e.code === "PGRST205" || e.code === "42P01" || /does not exist|schema cache/i.test(e.message ?? "");
}

/** Sevkiyat geçmişi (dönüş özetleriyle); şema güncellenmemişse düz tabloya düşer */
export async function sevkiyatListeSayfasi(
  sayfa: number,
  boyut: number,
): Promise<{ satirlar: SevkiyatListe[]; toplam: number }> {
  const bas = (sayfa - 1) * boyut;
  const sorgu = (tablo: string) =>
    istemci()
      .from(tablo)
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(bas, bas + boyut - 1);
  let { data, error, count } = await sorgu("sevkiyat_listesi");
  if (error && eksikTablo(error)) ({ data, error, count } = await sorgu("sevkiyatlar"));
  if (error) throw new Error(hataMesaji(error));
  return { satirlar: (data ?? []) as SevkiyatListe[], toplam: count ?? 0 };
}

/** Dönüşü tamamlanmamış (dışarıda adedi olan) sevkiyatlar */
export async function acikSevkiyatlarGetir(): Promise<SevkiyatListe[]> {
  const { data, error } = await istemci()
    .from("sevkiyat_listesi")
    .select("*")
    .gt("disarida", 0)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(hataMesaji(error));
  return (data ?? []) as SevkiyatListe[];
}

export type DonusFiltresi = "" | "acik" | "bozuk" | "hurda" | "saglam" | "pres";

export async function donusSayfasiGetir(
  filtre: DonusFiltresi,
  sayfa: number,
  boyut: number,
): Promise<{ satirlar: Donus[]; toplam: number }> {
  let q = istemci().from("sevkiyat_donusleri").select("*", { count: "exact" });
  if (filtre === "acik") q = q.in("tamir_durumu", ["beklemede", "tamirde"]);
  if (filtre === "bozuk" || filtre === "hurda" || filtre === "saglam") q = q.eq("durum", filtre);
  if (filtre === "pres") q = q.eq("kaynak", "pres");
  const bas = (sayfa - 1) * boyut;
  const { data, error, count } = await q
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(bas, bas + boyut - 1);
  if (error) throw new Error(hataMesaji(error));
  return { satirlar: (data ?? []) as Donus[], toplam: count ?? 0 };
}

export async function donusSecenekleriGetir(): Promise<DonusSecenekleri> {
  const { data, error } = await istemci().from("donus_secenekleri").select("alan, deger, adet").limit(2000);
  if (error) throw new Error(hataMesaji(error));
  const sonuc: DonusSecenekleri = { ariza: [], neden: [], makine: [], surec: [] };
  const sirali = [...(data ?? [])].sort((a, b) => Number(b.adet) - Number(a.adet));
  for (const r of sirali) {
    const alan = r.alan as keyof DonusSecenekleri;
    if (sonuc[alan] && !sonuc[alan].includes(String(r.deger))) sonuc[alan].push(String(r.deger));
  }
  return sonuc;
}

async function fotoYukle(blob: Blob): Promise<string> {
  const simdi = new Date();
  const yol = `${simdi.getFullYear()}/${String(simdi.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.jpg`;
  const { error } = await istemci()
    .storage.from(FOTO_KOVASI)
    .upload(yol, blob, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
  if (error) throw new Error(depolamaHatasi(error.message));
  return yol;
}

export interface DonusGirdisi {
  kaynak: "sevkiyat" | "pres";
  sevkiyatId: number | null;
  parca: string;
  olcuGrubu: string;
  adet: number;
  durum: DonusDurumu;
  getiren: string;
  teslimAlan: string;
  arizaTuru: string;
  surecAsamasi: string;
  makine: string;
  olayTarihi: string;
  vurusSayisi: number | null;
  olasiNeden: string;
  hikaye: string;
  fotolar: SikistirilmisFoto[];
}

export async function donusKaydet(g: DonusGirdisi): Promise<Donus> {
  const yollar: string[] = [];
  for (const f of g.fotolar) yollar.push(await fotoYukle(f.blob));
  const bos = (t: string) => t.trim() || null;
  const { data, error } = await istemci().rpc("donus_kaydet", {
    p_kaynak: g.kaynak,
    p_sevkiyat_id: g.sevkiyatId,
    p_parca: bos(g.parca),
    p_olcu_grubu: bos(g.olcuGrubu),
    p_adet: g.adet,
    p_durum: g.durum,
    p_getiren: g.getiren,
    p_teslim_alan: g.teslimAlan,
    p_ariza_turu: bos(g.arizaTuru),
    p_surec_asamasi: bos(g.surecAsamasi),
    p_makine: bos(g.makine),
    p_olay_tarihi: g.olayTarihi || null,
    p_vurus_sayisi: g.vurusSayisi,
    p_olasi_neden: bos(g.olasiNeden),
    p_hikaye: bos(g.hikaye),
    p_fotolar: yollar,
  });
  if (error) {
    // Kayıt oluşmadıysa yüklenen fotoğrafları geri al
    if (yollar.length) await istemci().storage.from(FOTO_KOVASI).remove(yollar);
    throw new Error(hataMesaji(error));
  }
  return data as Donus;
}

export async function donusTamirGuncelle(id: number, durum: TamirDurumu, not: string, personel: string): Promise<Donus> {
  const { data, error } = await istemci().rpc("donus_tamir_guncelle", {
    p_id: id,
    p_durum: durum,
    p_not: not.trim() || null,
    p_personel: personel,
  });
  if (error) throw new Error(hataMesaji(error));
  return data as Donus;
}

export async function donusDegerlendir(
  id: number,
  kokNeden: string,
  karar: "tamir" | "hurda",
  not: string,
  personel: string,
): Promise<Donus> {
  const { data, error } = await istemci().rpc("donus_degerlendir", {
    p_id: id,
    p_kok_neden: kokNeden,
    p_karar: karar,
    p_not: not.trim() || null,
    p_personel: personel,
  });
  if (error) throw new Error(hataMesaji(error));
  return data as Donus;
}

async function hepsiniGetir<T>(tablo: string, bas: string, son: string): Promise<T[]> {
  const sayfa = 1000;
  const sonuc: T[] = [];
  for (let i = 0; ; i += sayfa) {
    const { data, error } = await istemci()
      .from(tablo)
      .select("*")
      .gte("created_at", bas)
      .lt("created_at", son)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(i, i + sayfa - 1);
    if (error) throw new Error(hataMesaji(error));
    sonuc.push(...((data ?? []) as T[]));
    if ((data ?? []).length < sayfa) break;
  }
  return sonuc;
}

/** Rapor verisi: aralıktaki sevkiyatlar ve dönüşler (+ dönüşlerin bağlı olduğu sevkiyatlar) */
export async function raporVerisiGetir(bas: string, son: string) {
  const [sevkiyatlar, donusler] = await Promise.all([
    hepsiniGetir<SevkiyatListe>("sevkiyat_listesi", bas, son),
    hepsiniGetir<Donus>("sevkiyat_donusleri", bas, son),
  ]);
  const bilinen = new Set(sevkiyatlar.map((s) => s.id));
  const eksik = [...new Set(donusler.map((d) => d.sevkiyat_id).filter((x): x is number => !!x && !bilinen.has(x)))];
  let bagli: SevkiyatListe[] = [];
  if (eksik.length) {
    const { data, error } = await istemci().from("sevkiyat_listesi").select("*").in("id", eksik.slice(0, 900));
    if (error) throw new Error(hataMesaji(error));
    bagli = (data ?? []) as SevkiyatListe[];
  }
  const { data: acik, error: acikHata } = await istemci()
    .from("sevkiyat_donusleri")
    .select("*")
    .in("tamir_durumu", ["beklemede", "tamirde"])
    .order("created_at", { ascending: true })
    .limit(2000);
  if (acikHata) throw new Error(hataMesaji(acikHata));
  return { sevkiyatlar, donusler, bagliSevkiyatlar: bagli, acikTamirler: (acik ?? []) as Donus[] };
}
