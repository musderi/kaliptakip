"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { DEPOLAMA } from "@/lib/sabitler";
import SinerjiLogo from "./SinerjiLogo";

const PIN = (process.env.NEXT_PUBLIC_ATOLYE_PIN ?? "").trim();

function depoOku(anahtar: string): string | null {
  try {
    return window.localStorage.getItem(anahtar);
  } catch {
    return null;
  }
}

function depoYaz(anahtar: string, deger: string) {
  try {
    window.localStorage.setItem(anahtar, deger);
  } catch {
    /* gizli sekme vb. */
  }
}

export default function PinKapisi({ children }: { children: ReactNode }) {
  const [durum, setDurum] = useState<"kontrol" | "kilitli" | "acik">(PIN ? "kontrol" : "acik");
  const [girdi, setGirdi] = useState("");
  const [hata, setHata] = useState(false);

  useEffect(() => {
    if (!PIN) return;
    setDurum(depoOku(DEPOLAMA.pin) === PIN ? "acik" : "kilitli");
  }, []);

  function gonder(e: FormEvent) {
    e.preventDefault();
    if (girdi.trim() === PIN) {
      depoYaz(DEPOLAMA.pin, PIN);
      setDurum("acik");
    } else {
      setHata(true);
      setGirdi("");
    }
  }

  if (durum === "acik") return <>{children}</>;
  if (durum === "kontrol") return <div className="min-h-dvh bg-sayfa" />;

  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <form
        onSubmit={gonder}
        className="animasyon-giris w-full max-w-sm rounded-2xl border border-cizgi bg-kart p-6 shadow-2xl"
      >
        <div className="flex flex-col items-center text-center">
          <SinerjiLogo className="h-12 w-auto text-white" />
          <h1 className="mt-4 text-lg font-extrabold tracking-wide text-white">SİNERJİ YÜKSEK TEKNOLOJİ</h1>
          <p className="text-sm text-soluk">Üretim • Torna Hattı — Kalıp Yönetim Paneli</p>
        </div>
        <div className="mt-8">
          <label htmlFor="pin" className="mb-2 block text-sm font-medium text-soluk">
            Atölye PIN Kodu
          </label>
          <input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            value={girdi}
            onChange={(e) => {
              setGirdi(e.target.value);
              setHata(false);
            }}
            className={`w-full rounded-xl border bg-zemin px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none transition focus:ring-2 ${
              hata ? "border-hata focus:ring-hata/40" : "border-cizgi focus:border-vurgu focus:ring-vurgu/40"
            }`}
            placeholder="••••"
          />
          {hata && <p className="mt-2 text-sm text-hata">PIN hatalı, tekrar deneyin.</p>}
        </div>
        <button
          type="submit"
          disabled={!girdi}
          className="mt-5 w-full rounded-xl bg-vurgu py-3 font-semibold text-white transition hover:bg-vurgu-acik disabled:opacity-50"
        >
          Giriş Yap
        </button>
      </form>
    </main>
  );
}
