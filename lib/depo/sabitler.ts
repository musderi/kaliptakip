export const OLCU_GRUPLARI = [
  "Uzun 155 MM BT",
  "Uzun 155 MM BB",
  "155 MM",
  "152 MM",
  "122 MM",
  "105 MM",
  "81 MM",
  "60 MM",
] as const;

export const DEPO_KATEGORILERI = ["Dikey Kalıplar", "Yatay Kalıplar", "Ağız Büzme"] as const;

export const VARDIYALAR = ["Gündüz", "Gece"] as const;

/** Ring çapı seçim aralığı (mm) */
export const RING_CAP_MIN = 80;
export const RING_CAP_MAX = 180;
export const RING_KATEGORISI = "Yatay Kalıplar";

export type DepoKategori = (typeof DEPO_KATEGORILERI)[number];
export type Vardiya = (typeof VARDIYALAR)[number];

/** Saat 08:00–19:59 arası Gündüz, diğer saatler Gece */
export function varsayilanVardiya(): Vardiya {
  const saat = Number(
    new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", hour12: false, timeZone: "Europe/Istanbul" }).format(
      new Date(),
    ),
  );
  return saat >= 8 && saat < 20 ? "Gündüz" : "Gece";
}
