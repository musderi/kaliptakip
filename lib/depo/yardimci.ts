import { DEPO_KATEGORILERI, OLCU_GRUPLARI } from "./sabitler";
import type { DepoHareket, DepoKalem, KalemDurumu } from "./types";

export function kalemDurumu(k: Pick<DepoKalem, "stok" | "min_stok">): KalemDurumu {
  if (k.stok === null) return "sayim";
  if (k.min_stok === null) return "minyok";
  return k.stok < k.min_stok ? "kritik" : "normal";
}

export const DURUM_ETIKET: Record<KalemDurumu, string> = {
  sayim: "Sayım bekliyor",
  minyok: "Min. yok",
  kritik: "Kritik",
  normal: "Normal",
};

/** Ölçü grubu → kategori → sıra düzeninde sıralar */
export function kalemSirala(a: DepoKalem, b: DepoKalem): number {
  const g =
    (OLCU_GRUPLARI as readonly string[]).indexOf(a.olcu_grubu) -
    (OLCU_GRUPLARI as readonly string[]).indexOf(b.olcu_grubu);
  if (g !== 0) return g;
  const k =
    (DEPO_KATEGORILERI as readonly string[]).indexOf(a.kategori) -
    (DEPO_KATEGORILERI as readonly string[]).indexOf(b.kategori);
  if (k !== 0) return k;
  return a.sira - b.sira;
}

const bos = (v: string | null) => (v === null || v === "" ? "—" : v);

/** Hareket geçmişinde "İşlem" sütununun metni */
export function hareketMetni(h: DepoHareket): string {
  const on = h.kaynak === "excel" ? "Excel · " : h.kaynak === "sevkiyat" ? "Sevkiyat · " : "";
  switch (h.islem) {
    case "giris":
      return `${on}Giriş +${h.miktar} (${bos(h.eski_deger)} → ${bos(h.yeni_deger)})`;
    case "cikis":
      return `${on}Çıkış −${h.miktar} (${bos(h.eski_deger)} → ${bos(h.yeni_deger)})`;
    case "stok":
      return `${on}Stok: ${bos(h.eski_deger)} → ${bos(h.yeni_deger)}`;
    case "min":
      return `${on}Minimum: ${bos(h.eski_deger)} → ${bos(h.yeni_deger)}`;
    case "ad":
      return `${on}Parça adı: ${bos(h.eski_deger)} → ${bos(h.yeni_deger)}`;
    case "cap":
      return `${on}Ring çapı: ${capYaz(h.eski_deger)} → ${capYaz(h.yeni_deger)}`;
    case "bozuk":
      return `${on}Uygunsuz iade +${h.miktar} (uygunsuz stok ${bos(h.eski_deger)} → ${bos(h.yeni_deger)})`;
    case "tamir":
      return `${on}Onarıldı +${h.miktar} (stok ${bos(h.eski_deger)} → ${bos(h.yeni_deger)})`;
    case "hurda":
      return `${on}Hurda −${h.miktar}${h.eski_deger !== null ? ` (${bos(h.eski_deger)} → ${bos(h.yeni_deger)})` : ""}`;
  }
}

const capYaz = (v: string | null) => (v === null || v === "" ? "—" : `Ø${v}`);

/**
 * Komple ring seti: bir ölçü grubundaki tüm ringlerin stoğu sayılmış ve çapı seçilmişse
 * en az stoklu ring kadar set; aksi halde null ("Ölçü / sayım bekliyor").
 * Grupta ring yoksa undefined.
 */
export function ringSetiSayisi(ringler: DepoKalem[]): number | null | undefined {
  if (ringler.length === 0) return undefined;
  if (ringler.some((r) => r.stok === null || r.ring_capi === null || r.ring_capi === undefined)) return null;
  return Math.min(...ringler.map((r) => r.stok as number));
}

/** Boş → null, geçerli pozitif tam sayı → sayı, aksi halde undefined (geçersiz) */
export function adetCozumle(girdi: string): number | null | undefined {
  const t = girdi.trim();
  if (t === "") return null;
  if (!/^\d{1,8}$/.test(t)) return undefined;
  return Number(t);
}
