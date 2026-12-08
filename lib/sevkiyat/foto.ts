import { FOTO_KALITE, FOTO_MAKS_KENAR } from "./sabitler";
import type { SikistirilmisFoto } from "./types";

function resimYukle(dosya: Blob): Promise<HTMLImageElement> {
  return new Promise((coz, reddet) => {
    const url = URL.createObjectURL(dosya);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      coz(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reddet(new Error("Bu fotoğraf okunamadı. JPEG veya PNG biçiminde bir fotoğraf deneyin."));
    };
    img.src = url;
  });
}

function canvasBlob(canvas: HTMLCanvasElement, kalite: number): Promise<Blob> {
  return new Promise((coz, reddet) =>
    canvas.toBlob((b) => (b ? coz(b) : reddet(new Error("Fotoğraf sıkıştırılamadı."))), "image/jpeg", kalite),
  );
}

/**
 * Fotoğrafı tarayıcıda küçültür ve JPEG'e çevirir (boyut sınırı yok; 4K bir
 * fotoğraf da birkaç yüz KB'a iner). Telefonun yatay/dikey çekim bilgisi
 * (EXIF yönü) uygulanır, böylece fotoğraf her zaman doğru yönde kaydedilir.
 */
export async function fotoSikistir(dosya: File): Promise<SikistirilmisFoto> {
  let kaynak: ImageBitmap | HTMLImageElement;
  try {
    kaynak = await createImageBitmap(dosya, { imageOrientation: "from-image" });
  } catch {
    kaynak = await resimYukle(dosya);
  }
  const gw = "naturalWidth" in kaynak ? kaynak.naturalWidth : kaynak.width;
  const gh = "naturalHeight" in kaynak ? kaynak.naturalHeight : kaynak.height;
  if (!gw || !gh) throw new Error("Fotoğraf okunamadı.");

  const oran = Math.min(1, FOTO_MAKS_KENAR / Math.max(gw, gh));
  const genislik = Math.max(1, Math.round(gw * oran));
  const yukseklik = Math.max(1, Math.round(gh * oran));

  const canvas = document.createElement("canvas");
  canvas.width = genislik;
  canvas.height = yukseklik;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tarayıcı fotoğraf işlemeyi desteklemiyor.");
  ctx.fillStyle = "#ffffff"; // saydam PNG'ler siyah olmasın
  ctx.fillRect(0, 0, genislik, yukseklik);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(kaynak, 0, 0, genislik, yukseklik);
  if ("close" in kaynak) kaynak.close();

  let blob = await canvasBlob(canvas, FOTO_KALITE);
  // Çok detaylı fotoğraflarda bir kademe daha sıkıştır
  if (blob.size > 600 * 1024) blob = await canvasBlob(canvas, 0.6);

  return { blob, genislik, yukseklik, url: URL.createObjectURL(blob), orijinalBoyut: dosya.size };
}

export function boyutYaz(bayt: number): string {
  if (bayt < 1024) return `${bayt} B`;
  if (bayt < 1024 * 1024) return `${Math.round(bayt / 1024)} KB`;
  return `${(bayt / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

export function blobDataUrl(blob: Blob): Promise<string> {
  return new Promise((coz, reddet) => {
    const r = new FileReader();
    r.onload = () => coz(String(r.result));
    r.onerror = () => reddet(new Error("Fotoğraf okunamadı."));
    r.readAsDataURL(blob);
  });
}
