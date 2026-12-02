import { getSupabase } from "../supabase";
import { hataMesaji } from "../veri";
import type { DepoHareket, DepoKalem, DepoKimlik, ExcelDegisiklik } from "./types";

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
