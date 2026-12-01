import { getSupabase } from "./supabase";
import type { Islem, IslemDuzeltme, KalipDurum, YeniIslem } from "./types";

function istemci() {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase bağlantı bilgileri tanımlı değil.");
  return sb;
}

export function hataMesaji(hata: { message?: string; code?: string } | null): string {
  if (!hata) return "Bilinmeyen hata";
  const m = hata.message ?? "";
  if (m.includes("Failed to fetch") || m.includes("NetworkError"))
    return "Sunucuya ulaşılamadı. İnternet bağlantısını kontrol edin.";
  if (hata.code === "PGRST202" || hata.code === "PGRST205" || hata.code === "42883")
    return "Veritabanında gerekli tablo/fonksiyon yok. supabase/schema.sql dosyasını yeniden çalıştırın.";
  if (hata.code === "42P01" || m.includes("does not exist"))
    return "Veritabanı tabloları bulunamadı. supabase/schema.sql dosyasını çalıştırın.";
  if (hata.code === "23503") return "Kalıp veritabanında bulunamadı.";
  if (hata.code === "42501") return "Bu işlem için yetki yok.";
  return m || "Bilinmeyen hata";
}

function sayiyaCevir<T extends { olcu_mm?: unknown; son_olcu_mm?: unknown }>(satir: T): T {
  const s = { ...satir } as Record<string, unknown>;
  if ("olcu_mm" in s && s.olcu_mm !== null) s.olcu_mm = Number(s.olcu_mm);
  if ("son_olcu_mm" in s && s.son_olcu_mm !== null) s.son_olcu_mm = Number(s.son_olcu_mm);
  return s as T;
}

export async function durumlariGetir(): Promise<KalipDurum[]> {
  const { data, error } = await istemci()
    .from("kalip_durum")
    .select("*")
    .order("sira", { ascending: true });
  if (error) throw new Error(hataMesaji(error));
  return (data ?? []).map((d) => sayiyaCevir(d as KalipDurum));
}

export async function gecmisGetir(kalipKod: string): Promise<Islem[]> {
  const { data, error } = await istemci()
    .from("islemler")
    .select("*")
    .eq("kalip_kod", kalipKod)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1000);
  if (error) throw new Error(hataMesaji(error));
  return (data ?? []).map((d) => sayiyaCevir(d as Islem));
}

/** Tüm işlem geçmişi (Excel için). 1000'lik sayfalarla çeker. */
export async function tumIslemleriGetir(): Promise<Islem[]> {
  const sayfa = 1000;
  const sonuc: Islem[] = [];
  for (let bas = 0; ; bas += sayfa) {
    const { data, error } = await istemci()
      .from("islemler")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(bas, bas + sayfa - 1);
    if (error) throw new Error(hataMesaji(error));
    const satirlar = (data ?? []).map((d) => sayiyaCevir(d as Islem));
    sonuc.push(...satirlar);
    if (satirlar.length < sayfa) break;
  }
  return sonuc;
}

export async function sonIslemIdGetir(kalipKod: string): Promise<number | null> {
  const { data, error } = await istemci()
    .from("islemler")
    .select("id")
    .eq("kalip_kod", kalipKod)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1);
  if (error) throw new Error(hataMesaji(error));
  return data && data.length > 0 ? (data[0].id as number) : null;
}

export async function islemEkle(yeni: YeniIslem): Promise<Islem> {
  const { data, error } = await istemci().from("islemler").insert(yeni).select().single();
  if (error) throw new Error(hataMesaji(error));
  return sayiyaCevir(data as Islem);
}

export async function islemDuzelt(id: number, degisiklik: IslemDuzeltme): Promise<Islem> {
  const { data, error } = await istemci()
    .from("islemler")
    .update(degisiklik)
    .eq("id", id)
    .select();
  if (error) throw new Error(hataMesaji(error));
  if (!data || data.length === 0)
    throw new Error("Sadece kalıbın en son kaydı düzeltilebilir. Liste yenilendi.");
  return sayiyaCevir(data[0] as Islem);
}

export async function islemSil(id: number): Promise<void> {
  const { data, error } = await istemci().from("islemler").delete().eq("id", id).select("id");
  if (error) throw new Error(hataMesaji(error));
  if (!data || data.length === 0)
    throw new Error("Sadece kalıbın en son kaydı silinebilir. Liste yenilendi.");
}
