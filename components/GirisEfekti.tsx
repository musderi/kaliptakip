"use client";

import { useEffect, useState } from "react";
import { DEPOLAMA } from "@/lib/sabitler";
import SinerjiLogo from "./SinerjiLogo";

const SURE_MS = 1700; // logonun ekranda kalma süresi
const CIKIS_MS = 550; // kararma / açılma süresi

/**
 * Sinerji giriş efekti: lacivert ekran, dönen ince halkalar, ortada beliren logo.
 * Tarayıcı oturumu başına bir kez gösterilir (dokunarak geçilebilir).
 */
export default function GirisEfekti() {
  const [asama, setAsama] = useState<"goster" | "cikis" | "bitti">("goster");

  useEffect(() => {
    // Bu oturumda zaten gösterildiyse <html> etiketine sınıf eklenmiştir (layout'taki betik).
    if (document.documentElement.classList.contains("giris-goruldu")) {
      setAsama("bitti");
      return;
    }
    try {
      window.sessionStorage.setItem(DEPOLAMA.giris, "1");
    } catch {
      /* yok say */
    }
    const t = setTimeout(() => setAsama("cikis"), SURE_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (asama !== "cikis") return;
    const t = setTimeout(() => setAsama("bitti"), CIKIS_MS);
    return () => clearTimeout(t);
  }, [asama]);

  if (asama === "bitti") return null;

  return (
    <div
      id="giris-efekti"
      aria-hidden
      onClick={() => setAsama("cikis")}
      className={`giris-zemin fixed inset-0 z-[100] flex cursor-pointer items-center justify-center ${
        asama === "cikis" ? "giris-cikis" : ""
      }`}
    >
      <div className="relative grid h-44 w-44 place-items-center sm:h-52 sm:w-52">
        <svg viewBox="0 0 120 120" className="giris-halka absolute inset-0 h-full w-full">
          <circle
            cx="60"
            cy="60"
            r="56"
            fill="none"
            stroke="white"
            strokeWidth="0.9"
            strokeLinecap="round"
            strokeDasharray="110 65.9"
          />
        </svg>
        <SinerjiLogo className="giris-logo h-auto w-[62%] text-white" />
      </div>
    </div>
  );
}
