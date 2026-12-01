export default function Marka({ kucuk = false }: { kucuk?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div
        aria-hidden
        className={`grid shrink-0 place-items-center rounded-xl border-2 border-vurgu bg-zemin ${
          kucuk ? "h-10 w-10" : "h-12 w-12"
        }`}
      >
        <div className="h-5 w-5 rounded-full border-4 border-vurgu" />
      </div>
      <div className="min-w-0">
        <h1
          className={`font-extrabold tracking-wide text-white ${kucuk ? "text-base sm:text-lg" : "text-lg"}`}
        >
          SİNERJİ YÜKSEK TEKNOLOJİ
        </h1>
        <p className="truncate text-xs text-soluk sm:text-sm">
          Üretim • Torna Hattı — Kalıp Yönetim Paneli
        </p>
      </div>
    </div>
  );
}
