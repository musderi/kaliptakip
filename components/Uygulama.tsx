"use client";

import { useState } from "react";
import { supabaseHazir } from "@/lib/supabase";
import DepoPanel from "./depo/DepoPanel";
import Marka from "./Marka";
import Panel from "./Panel";
import SevkiyatPanel from "./sevkiyat/SevkiyatPanel";
import PanelSecici, { type PanelTuru } from "./PanelSecici";

/**
 * Uygulamanın kökü. Panel seçimi bilerek saklanmaz: site her açıldığında ve
 * yenilendiğinde çapraz bölünmüş seçim ekranı gelir.
 */
export default function Uygulama() {
  const [panel, setPanel] = useState<PanelTuru | null>(null);

  if (!supabaseHazir) return <AyarEksik />;

  const sec = (p: PanelTuru | null) => {
    setPanel(p);
    window.scrollTo({ top: 0 });
  };

  if (panel === null) return <PanelSecici onSec={sec} />;
  if (panel === "depo") return <DepoPanel onPanelDegistir={() => sec(null)} />;
  if (panel === "sevkiyat") return <SevkiyatPanel onPanelDegistir={() => sec(null)} />;
  return <Panel onPanelDegistir={() => sec(null)} />;
}

function AyarEksik() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-2xl border border-cizgi bg-kart p-6">
        <Marka />
        <h2 className="mt-6 text-lg font-bold text-uyari">Supabase bağlantısı yapılandırılmamış</h2>
        <p className="mt-2 text-sm text-soluk">
          Aşağıdaki ortam değişkenlerini <code className="text-metin">.env.local</code> dosyasına (yerel) veya
          Vercel → Project Settings → Environment Variables bölümüne ekleyip yeniden deploy edin:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-zemin p-3 font-mono text-xs text-metin">
          {`NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_ATOLYE_PIN=...`}
        </pre>
      </div>
    </main>
  );
}
