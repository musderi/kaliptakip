import type { jsPDF as JsPdfTuru } from "jspdf";
import { tarihYaz } from "../format";
import {
  belgeNo,
  SIRKET_UNVANI,
  SOZLESME_MADDELERI,
  SOZLESME_SONU,
} from "./sabitler";
import type { Sevkiyat } from "./types";

const FONT = "SinerjiPDF";
const LACIVERT: [number, number, number] = [8, 24, 73];
const LAPIS: [number, number, number] = [33, 56, 133];
const GRI: [number, number, number] = [90, 98, 120];
const ACIK: [number, number, number] = [236, 240, 248];

const SAYFA_G = 210;
const SAYFA_Y = 297;
const KENAR = 16;
const ICERIK_G = SAYFA_G - 2 * KENAR;
const ALT_BOSLUK = 16; // alt bilgi alanı

let fontOnbellek: { normal: string; kalin: string } | null = null;
let logoOnbellek: { url: string; oran: number } | null = null;

function base64(tampon: ArrayBuffer): string {
  const baytlar = new Uint8Array(tampon);
  let ikili = "";
  for (let i = 0; i < baytlar.length; i += 0x8000) {
    ikili += String.fromCharCode(...baytlar.subarray(i, i + 0x8000));
  }
  return btoa(ikili);
}

async function fontlariYukle() {
  if (fontOnbellek) return fontOnbellek;
  const [n, k] = await Promise.all(
    ["/fonts/sinerji-pdf-Regular.ttf", "/fonts/sinerji-pdf-Bold.ttf"].map(async (yol) => {
      const yanit = await fetch(yol);
      if (!yanit.ok) throw new Error("PDF yazı tipi yüklenemedi.");
      return base64(await yanit.arrayBuffer());
    }),
  );
  fontOnbellek = { normal: n, kalin: k };
  return fontOnbellek;
}

/** Lacivert Sinerji logosunu (SVG) PDF'e konacak PNG'ye çevirir */
async function logoYukle(): Promise<{ url: string; oran: number } | null> {
  if (logoOnbellek) return logoOnbellek;
  try {
    const svg = await (await fetch("/sinerji-logo.svg")).text();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = await new Promise<HTMLImageElement>((coz, reddet) => {
      const i = new Image();
      i.onload = () => coz(i);
      i.onerror = reddet;
      i.src = url;
    });
    const oran = img.naturalHeight / img.naturalWidth || 0.275;
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = Math.round(720 * oran);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    logoOnbellek = { url: canvas.toDataURL("image/png"), oran };
    return logoOnbellek;
  } catch {
    return null; // logo olmadan da tutanak üretilir
  }
}

function gunSaat(iso: string): { gun: string; saat: string } {
  const d = new Date(iso);
  const gun = new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Istanbul",
  }).format(d);
  const saat = new Intl.DateTimeFormat("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(d);
  return { gun, saat };
}

function ustBilgi(doc: JsPdfTuru, logo: { url: string; oran: number } | null, no: string, kucuk = false) {
  const y = 12;
  const logoG = kucuk ? 26 : 34;
  if (logo) doc.addImage(logo.url, "PNG", KENAR, y, logoG, logoG * logo.oran);
  doc.setFont(FONT, "bold");
  doc.setFontSize(kucuk ? 9 : 10.5);
  doc.setTextColor(...LACIVERT);
  doc.text(SIRKET_UNVANI.toLocaleUpperCase("tr-TR"), SAYFA_G - KENAR, y + 3.5, { align: "right" });
  doc.setFont(FONT, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...GRI);
  doc.text("Prototip Bölümü • Kalıp Dış Sevkiyat", SAYFA_G - KENAR, y + 8, { align: "right" });
  doc.text(`Belge No: ${no}`, SAYFA_G - KENAR, y + 12.5, { align: "right" });
  doc.setDrawColor(...LAPIS);
  doc.setLineWidth(0.6);
  doc.line(KENAR, y + 16, SAYFA_G - KENAR, y + 16);
  return y + 16;
}

/**
 * Teslim tutanağını PDF olarak indirir.
 * fotoDataUrl: sıkıştırılmış JPEG (yeniden sıkıştırılmadan gömülür).
 */
export async function tutanakPdfIndir(s: Sevkiyat, fotoDataUrl: string, fotoG: number, fotoY: number) {
  const [{ jsPDF }, { default: autoTable }, fontlar, logo] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    fontlariYukle(),
    logoYukle(),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.addFileToVFS("SinerjiPDF-Regular.ttf", fontlar.normal);
  doc.addFont("SinerjiPDF-Regular.ttf", FONT, "normal");
  doc.addFileToVFS("SinerjiPDF-Bold.ttf", fontlar.kalin);
  doc.addFont("SinerjiPDF-Bold.ttf", FONT, "bold");

  const no = belgeNo(s.id, s.created_at);
  const { gun, saat } = gunSaat(s.created_at);
  doc.setProperties({
    title: `Kalıp Dış Sevkiyat Zimmet Teslim Tutanağı ${no}`,
    subject: "Prototip Bölümü → Sıcak Dövme geçici tahsis (zimmet) teslimi",
    author: SIRKET_UNVANI,
    creator: "kaliptakip.site",
  });

  // ---- Başlık ----
  let y = ustBilgi(doc, logo, no) + 10;
  doc.setFont(FONT, "bold");
  doc.setFontSize(15);
  doc.setTextColor(...LACIVERT);
  doc.text("KALIP DIŞ SEVKİYAT ZİMMET TESLİM TUTANAĞI", SAYFA_G / 2, y, { align: "center" });
  y += 5.5;
  doc.setFont(FONT, "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRI);
  doc.text(`${gun} — Saat ${saat}`, SAYFA_G / 2, y, { align: "center" });

  // ---- Beyan ----
  y += 8;
  const beyan =
    `${SIRKET_UNVANI} bünyesinde, ${s.teslim_alan_birim} biriminden ${s.teslim_alan}, ${gun} tarihinde ` +
    `saat ${saat} itibarıyla ${s.teslim_eden_birim}nden${s.teslim_eden ? ` ${s.teslim_eden} tarafından teslim edilen,` : ""} ` +
    `aşağıda bilgileri yer alan malzemeyi geçici tahsis kapsamında zimmetine teslim aldığını, malzeme üzerindeki ` +
    `izlenebilirlik etiketinin fotoğrafını bu tutanağa eklediğini ve zimmet ve kullanım şartlarını okuyup ` +
    `onayladığını beyan etmiştir.`;
  doc.setFontSize(10);
  doc.setTextColor(20, 24, 40);
  const satirlar = doc.splitTextToSize(beyan, ICERIK_G) as string[];
  doc.text(satirlar, KENAR, y, { align: "justify", maxWidth: ICERIK_G, lineHeightFactor: 1.35 });
  y += satirlar.length * 10 * 0.3528 * 1.35 + 2;

  // ---- Bilgi tablosu ----
  const onayMetni = s.prototip_onay
    ? `Onaylandı — ${s.prototip_onaylayan ?? ""}, ${tarihYaz(s.prototip_onay_tarihi)}`
    : "Onay bekliyor";
  // Resmi form düzeni: her satırda iki "başlık | değer" çifti
  type Hucre = string | { content: string; colSpan?: number; styles?: Record<string, unknown> };
  const B = (t: string): Hucre => ({ content: t, styles: { fontStyle: "bold", fillColor: ACIK, textColor: LACIVERT } });
  const genis = (t: string, stil: Record<string, unknown> = {}): Hucre => ({ content: t, colSpan: 3, styles: stil });
  const govde: Hucre[][] = [
    [B("Belge No"), no, B("Teslim Tarihi / Saati"), `${gun} ${saat}`],
    [
      B("Teslim Eden"),
      s.teslim_eden ? `${s.teslim_eden}\n${s.teslim_eden_birim}` : s.teslim_eden_birim,
      B("Teslim Alan"),
      `${s.teslim_alan}\n${s.teslim_alan_birim}`,
    ],
    [B("Ölçü Grubu"), s.olcu_grubu, B("Kategori"), s.kategori],
    [B("Malzeme"), { content: s.parca, styles: { fontStyle: "bold" } }, B("Ring Çapı"), s.ring_capi ? `Ø${s.ring_capi} mm` : "—"],
    [B("Adet"), { content: `${s.adet}`, styles: { fontStyle: "bold" } }, B("Açıklama"), s.aciklama || "—"],
    [B("Zimmet Şartları"), genis(`Okudum, onaylıyorum — ${s.teslim_alan}, ${gun} ${saat}`)],
    [
      B("Prototip Birimi Onayı"),
      genis(onayMetni, {
        fontStyle: "bold",
        textColor: s.prototip_onay ? [21, 128, 61] : [180, 83, 9],
      }),
    ],
  ];
  autoTable(doc, {
    startY: y,
    body: govde,
    theme: "grid",
    margin: { left: KENAR, right: KENAR, bottom: ALT_BOSLUK + 4 },
    styles: {
      font: FONT,
      fontSize: 9,
      cellPadding: { top: 1.6, bottom: 1.6, left: 2.2, right: 2.2 },
      lineColor: [190, 198, 215],
      lineWidth: 0.2,
      textColor: [20, 24, 40],
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: 37 },
      1: { cellWidth: "auto" },
      2: { cellWidth: 37 },
      3: { cellWidth: "auto" },
    },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = ((doc as any).lastAutoTable?.finalY ?? y) + 6;

  // ---- Teslim şartları ----
  const maddeler = SOZLESME_MADDELERI[s.sozlesme_surumu] ?? SOZLESME_MADDELERI.v1;
  doc.setFont(FONT, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...LACIVERT);
  doc.text(`ZİMMET VE KULLANIM ŞARTLARI (${s.sozlesme_surumu})`, KENAR, y);
  y += 4.5;
  doc.setFont(FONT, "normal");
  doc.setFontSize(8.3);
  doc.setTextColor(40, 44, 60);
  maddeler.forEach((m, i) => {
    const l = doc.splitTextToSize(`${i + 1}. ${m}`, ICERIK_G - 4) as string[];
    doc.text(l, KENAR + 2, y);
    y += l.length * 8.3 * 0.3528 * 1.2 + 0.8;
  });
  doc.setFont(FONT, "bold");
  doc.text(`Yukarıdaki maddeleri ${SOZLESME_SONU}`, KENAR + 2, y + 0.5);
  y += 6;

  // ---- İmza kutuları ----
  const kutuG = (ICERIK_G - 8) / 2;
  const kutuY = 22;
  const imza = (x: number, baslik: string, ad: string, alt: string) => {
    doc.setDrawColor(190, 198, 215);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, kutuG, kutuY, 1.5, 1.5);
    doc.setFont(FONT, "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...LAPIS);
    doc.text(baslik, x + 3, y + 5);
    doc.setFont(FONT, "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(20, 24, 40);
    doc.text(ad || "Ad Soyad: ____________________", x + 3, y + 11);
    doc.setFontSize(8);
    doc.setTextColor(...GRI);
    doc.text(alt, x + 3, y + 15.5);
    doc.text("İmza: ______________________", x + 3, y + 20);
  };
  imza(
    KENAR,
    `TESLİM EDEN — ${s.teslim_eden_birim.toLocaleUpperCase("tr-TR")}`,
    s.teslim_eden ?? s.prototip_onaylayan ?? "",
    !s.prototip_onay
      ? "Prototip onayı bekliyor"
      : !s.teslim_eden || s.prototip_onaylayan === s.teslim_eden
        ? `Elektronik onay: ${tarihYaz(s.prototip_onay_tarihi)}`
        : `Onaylayan: ${s.prototip_onaylayan}, ${tarihYaz(s.prototip_onay_tarihi)}`,
  );
  imza(
    KENAR + kutuG + 8,
    `TESLİM ALAN — ${s.teslim_alan_birim.toLocaleUpperCase("tr-TR")}`,
    s.teslim_alan,
    `Elektronik onay: ${gun} ${saat}`,
  );
  y += kutuY + 7;

  // ---- Etiket fotoğrafı: dikey/yatay fark etmeksizin kalan alana sığdır ----
  const baslikPayi = 7;
  const sinir = SAYFA_Y - ALT_BOSLUK - 2;
  let alanY = sinir - y - baslikPayi;
  const oran = fotoY / fotoG;
  const sigdir = (maksG: number, maksY: number) => {
    let g = maksG;
    let h = g * oran;
    if (h > maksY) {
      h = maksY;
      g = h / oran;
    }
    return { g, h };
  };
  let boyut = sigdir(ICERIK_G, alanY);
  // Yatay fotoğraf ilk sayfanın altına sığıyorsa orada kalır; dikey fotoğraf ancak
  // yeterince büyük gösterilebiliyorsa kalır, aksi halde 2. sayfaya tam boy konur.
  const yatay = fotoG >= fotoY;
  const yeterli = yatay ? boyut.h >= 70 && boyut.g >= 95 : boyut.h >= 100;
  if (!yeterli) {
    doc.addPage();
    y = ustBilgi(doc, logo, no, true) + 9;
    alanY = sinir - y - baslikPayi;
    boyut = sigdir(ICERIK_G, alanY);
  }
  doc.setFont(FONT, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...LACIVERT);
  doc.text(`İZLENEBİLİRLİK ETİKETİ FOTOĞRAFI${doc.getNumberOfPages() > 1 ? ` (Ek — ${no})` : ""}`, KENAR, y);
  y += 3;
  const x = KENAR + (ICERIK_G - boyut.g) / 2;
  doc.setDrawColor(190, 198, 215);
  doc.setLineWidth(0.3);
  doc.rect(x - 0.8, y - 0.8, boyut.g + 1.6, boyut.h + 1.6);
  doc.addImage(fotoDataUrl, "JPEG", x, y, boyut.g, boyut.h, undefined, "NONE");

  // ---- Alt bilgi (her sayfa) ----
  const toplam = doc.getNumberOfPages();
  for (let i = 1; i <= toplam; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LAPIS);
    doc.setLineWidth(0.3);
    doc.line(KENAR, SAYFA_Y - ALT_BOSLUK + 3, SAYFA_G - KENAR, SAYFA_Y - ALT_BOSLUK + 3);
    doc.setFont(FONT, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...GRI);
    doc.text(
      "Bu tutanak kaliptakip.site üzerinden elektronik olarak oluşturulmuştur.",
      KENAR,
      SAYFA_Y - ALT_BOSLUK + 7.5,
    );
    doc.text(`${no} • Sayfa ${i} / ${toplam}`, SAYFA_G - KENAR, SAYFA_Y - ALT_BOSLUK + 7.5, { align: "right" });
  }

  doc.save(`Zimmet_Teslim_Tutanagi_${no}.pdf`);
}
