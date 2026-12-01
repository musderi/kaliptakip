import { OLCU_ARTISI } from "./sabitler";

/** Kayan nokta hatalarını önlemek için 3 ondalığa yuvarlar */
export function yuvarla(deger: number): number {
  return Math.round(deger * 1000) / 1000;
}

/** Mevcut ölçünün +0.1 mm fazlası */
export function sonrakiOlcu(mevcut: number): number {
  return yuvarla(mevcut + OLCU_ARTISI);
}

/**
 * Kullanıcının yazdığı ölçüyü sayıya çevirir. Virgül veya nokta kabul eder.
 * Geçersizse `null` döner.
 */
export function olcuCozumle(girdi: string): number | null {
  const temiz = girdi.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,3})?$/.test(temiz)) return null;
  const sayi = Number(temiz);
  if (!Number.isFinite(sayi) || sayi <= 0) return null;
  return yuvarla(sayi);
}

/** Pozitif tam sayı (çekirdek no) çözümler */
export function tamSayiCozumle(girdi: string): number | null {
  const temiz = girdi.trim();
  if (!/^\d{1,5}$/.test(temiz)) return null;
  const sayi = Number(temiz);
  return sayi > 0 ? sayi : null;
}

/** 42 → "42.0", 42.1 → "42.1", 42.15 → "42.15" */
export function olcuYaz(deger: number | string | null | undefined): string {
  if (deger === null || deger === undefined || deger === "") return "—";
  const sayi = Number(deger);
  if (!Number.isFinite(sayi)) return "—";
  let metin = sayi.toFixed(3).replace(/0+$/, "");
  if (metin.endsWith(".")) metin += "0";
  return metin;
}

/** Fark gösterimi: +0.1 / −0.05 */
export function farkYaz(fark: number): string {
  const y = yuvarla(fark);
  if (y === 0) return "±0";
  return `${y > 0 ? "+" : "−"}${olcuYaz(Math.abs(y))}`;
}

const tarihFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

export function tarihYaz(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return tarihFormat.format(d);
}

/** "5 dk önce", "2 sa önce", "3 gün önce" */
export function gorecelZaman(iso: string | null | undefined): string {
  if (!iso) return "";
  const fark = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(fark)) return "";
  const dk = Math.floor(fark / 60000);
  if (dk < 1) return "az önce";
  if (dk < 60) return `${dk} dk önce`;
  const sa = Math.floor(dk / 60);
  if (sa < 24) return `${sa} sa önce`;
  const gun = Math.floor(sa / 24);
  if (gun < 30) return `${gun} gün önce`;
  const ay = Math.floor(gun / 30);
  if (ay < 12) return `${ay} ay önce`;
  return `${Math.floor(ay / 12)} yıl önce`;
}
