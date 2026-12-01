import SinerjiLogo from "./SinerjiLogo";

export default function Marka({ kucuk = false }: { kucuk?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3 sm:gap-4">
      <SinerjiLogo className={`shrink-0 text-sinerji-logo ${kucuk ? "h-7 sm:h-9" : "h-9"} w-auto`} />
      <div aria-hidden className={`w-px shrink-0 bg-sayfa-cizgi ${kucuk ? "h-9 sm:h-11" : "h-11"}`} />
      <div className="min-w-0">
        <h1
          className={`font-extrabold tracking-wide text-sayfa-metin ${kucuk ? "text-sm sm:text-lg" : "text-base"}`}
        >
          SİNERJİ YÜKSEK TEKNOLOJİ
        </h1>
        <p className="text-[11px] leading-snug text-sayfa-soluk sm:text-sm">
          Üretim • Torna Hattı — Kalıp Yönetim Paneli
        </p>
      </div>
    </div>
  );
}
