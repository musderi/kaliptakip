import type { Kalip, Kategori } from "./types";

export const PERSONEL_LISTESI = [
  "Mehmet Aydoğdu",
  "Furkan Dinç",
  "Furkan Kablan",
  "Metehan Küçük",
  "Arda Keyvan",
  "Taha Uzar",
  "Uğur Torlak",
  "Derya Kızan",
] as const;

export const KATEGORI_ETIKET: Record<Kategori, string> = {
  dikey_hamil: "Dikey Hamil",
  agiz_buzme: "Ağız Büzme",
};

export const SEKMELER: { kategori: Kategori; etiket: string }[] = [
  { kategori: "dikey_hamil", etiket: "Dikey Hamiller (A-Z)" },
  { kategori: "agiz_buzme", etiket: "Ağız Büzme (1-20)" },
];

/** Ölçü artış miktarı (mm) */
export const OLCU_ARTISI = 0.1;

const DIKEY_HAMILLER: Kalip[] = Array.from({ length: 26 }, (_, i) => {
  const harf = String.fromCharCode(65 + i);
  return {
    kod: harf,
    ad: `${harf} Hamili`,
    kisaAd: harf,
    kategori: "dikey_hamil",
    sira: i + 1,
  };
});

const AGIZ_BUZMELER: Kalip[] = Array.from({ length: 20 }, (_, i) => ({
  kod: `AB-${i + 1}`,
  ad: `Ağız Büzme ${i + 1}`,
  kisaAd: String(i + 1),
  kategori: "agiz_buzme",
  sira: 101 + i,
}));

/** Veritabanındaki `kaliplar` tablosuyla birebir aynı sabit liste */
export const KALIPLAR: Kalip[] = [...DIKEY_HAMILLER, ...AGIZ_BUZMELER];

export const KALIP_MAP: Record<string, Kalip> = Object.fromEntries(
  KALIPLAR.map((k) => [k.kod, k]),
);

export const DEPOLAMA = {
  personel: "kaliptakip.personel",
  pin: "kaliptakip.pin",
  sekme: "kaliptakip.sekme",
  giris: "kaliptakip.giris",
  vardiya: "kaliptakip.vardiya",
  depoGrup: "kaliptakip.depo.grup",
  depoKategori: "kaliptakip.depo.kategori",
  sevkiyatAd: "kaliptakip.sevkiyat.ad",
} as const;
