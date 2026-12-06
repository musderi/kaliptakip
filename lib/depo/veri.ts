import { getSupabase } from "../supabase";
import { hataMesaji } from "../veri";
import type { DepoHareket, DepoKalem, DepoKimlik, ExcelDegisiklik, HareketFiltresi, Secenek } from "./types";

function istemci() {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase bağlantı bilgileri tanımlı değil.");
  return sb;
}

const temizNot = (aciklama: string) => aciklama.trim() || null;

export async function kalemleriGetir(): Promise<DepoKalem[]> {
  const { data, error } = await istemci().from("depo_kalemler").select("*").order("id").limit(5000);
  if (error) throw new Error(hataMesaji(error));
  return (data ?? []) as DepoKalem[];
}

export async function hareketleriGetir(adet = 300): Promise<DepoHareket[]> {
  const { data, error } = await istemci()
    .from("depo_hareketler")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(adet);
  if (error) throw new Error(hataMesaji(error));
  return (data ?? []) as DepoHareket[];
}

/** Tüm hareketler (Excel için), 1000'lik sayfalarla */
export async function tumHareketleriGetir(): Promise<DepoHareket[]> {
  const sayfa = 1000;
  const sonuc: DepoHareket[] = [];
  for (let bas = 0; ; bas += sayfa) {
    const { data, error } = await istemci()
      .from("depo_hareketler")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(bas, bas + sayfa - 1);
    if (error) throw new Error(hataMesaji(error));
    const satirlar = (data ?? []) as DepoHareket[];
    sonuc.push(...satirlar);
    if (satirlar.length < sayfa) break;
  }
  return sonuc;
}

export async function stokHareketi(
  kalemId: number,
  yon: "giris" | "cikis",
  miktar: number,
  kimlik: DepoKimlik,
  aciklama: string,
): Promise<DepoKalem> {
  const { data, error } = await istemci().rpc("depo_stok_hareketi", {
    p_kalem_id: kalemId,
    p_yon: yon,
    p_miktar: miktar,
    p_personel: kimlik.personel,
    p_vardiya: kimlik.vardiya,
    p_aciklama: temizNot(aciklama),
  });
  if (error) throw new Error(hataMesaji(error));
  return data as DepoKalem;
}

export async function degerAyarla(
  kalemId: number,
  alan: "stok" | "min" | "cap",
  deger: number | null,
  kimlik: DepoKimlik,
  aciklama: string,
): Promise<DepoKalem> {
  const { data, error } = await istemci().rpc("depo_deger_ayarla", {
    p_kalem_id: kalemId,
    p_alan: alan,
    p_deger: deger,
    p_personel: kimlik.personel,
    p_vardiya: kimlik.vardiya,
    p_aciklama: temizNot(aciklama),
  });
  if (error) throw new Error(hataMesaji(error));
  return data as DepoKalem;
}

export async function excelUygula(
  degisiklikler: ExcelDegisiklik[],
  kimlik: DepoKimlik,
  aciklama: string,
): Promise<number> {
  const { data, error } = await istemci().rpc("depo_excel_uygula", {
    p_degisiklikler: degisiklikler.map(({ id, alan, deger }) => ({ id, alan, deger })),
    p_personel: kimlik.personel,
    p_vardiya: kimlik.vardiya,
    p_aciklama: temizNot(aciklama),
  });
  if (error) throw new Error(hataMesaji(error));
  return Number(data ?? 0);
}

/** Türkiye sabit UTC+3: seçilen günün İstanbul saatine göre başlangıç / bitişi */
function gunAraligi(gun: string): [string, string] {
  const bas = new Date(`${gun}T00:00:00+03:00`);
  const son = new Date(bas.getTime() + 24 * 60 * 60 * 1000);
  return [bas.toISOString(), son.toISOString()];
}

/** Filtrelenmiş, sayfalı işlem geçmişi + toplam kayıt sayısı */
export async function hareketSayfasiGetir(
  filtre: HareketFiltresi,
  sayfa: number,
  boyut: number,
): Promise<{ satirlar: DepoHareket[]; toplam: number }> {
  let q = istemci().from("depo_hareketler").select("*", { count: "exact" });
  if (filtre.gun) {
    const [bas, son] = gunAraligi(filtre.gun);
    q = q.gte("created_at", bas).lt("created_at", son);
  }
  if (filtre.personel) q = q.eq("personel", filtre.personel);
  if (filtre.hatali === "evet") q = q.eq("hatali", true);
  if (filtre.hatali === "hayir") q = q.eq("hatali", false);
  if (filtre.grup) q = q.eq("olcu_grubu", filtre.grup);
  if (filtre.kategori) q = q.eq("kategori", filtre.kategori);
  const bas = (sayfa - 1) * boyut;
  const { data, error, count } = await q
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(bas, bas + boyut - 1);
  if (error) throw new Error(hataMesaji(error));
  return { satirlar: (data ?? []) as DepoHareket[], toplam: count ?? 0 };
}

/** Kaydı olan günler (yeniden eskiye) */
export async function hareketGunleriGetir(): Promise<Secenek[]> {
  const { data, error } = await istemci()
    .from("depo_hareket_gunleri")
    .select("gun, adet")
    .order("gun", { ascending: false })
    .limit(3660);
  if (error) throw new Error(hataMesaji(error));
  return (data ?? []).map((d) => ({ deger: String(d.gun), adet: Number(d.adet) }));
}

/** Kaydı olan personeller (alfabetik) */
export async function hareketPersonelleriGetir(): Promise<Secenek[]> {
  const { data, error } = await istemci().from("depo_hareket_personelleri").select("personel, adet").limit(1000);
  if (error) throw new Error(hataMesaji(error));
  return (data ?? [])
    .map((d) => ({ deger: String(d.personel), adet: Number(d.adet) }))
    .sort((a, b) => a.deger.localeCompare(b.deger, "tr"));
}

export async function hareketHataliIsaretle(
  hareketId: number,
  hatali: boolean,
  kimlik: DepoKimlik,
): Promise<DepoHareket> {
  const { data, error } = await istemci().rpc("depo_hareket_hatali", {
    p_hareket_id: hareketId,
    p_hatali: hatali,
    p_personel: kimlik.personel,
    p_vardiya: kimlik.vardiya,
  });
  if (error) throw new Error(hataMesaji(error));
  return data as DepoHareket;
}
