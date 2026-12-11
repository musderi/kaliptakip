"use client";

import { useCallback, useEffect, useState } from "react";
import { raporOzeti, type Grup, type RaporOzeti, type RaporVerisi } from "@/lib/sevkiyat/rapor";
import { raporVerisiGetir } from "@/lib/sevkiyat/veri";
import ExcelIkon from "../ExcelIkon";

/** İstanbul saatine göre "YYYY-MM-DD" */
function gun(d: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(d);
}
function ayBasi(d: Date, kaydir = 0): string {
  const [y, m] = gun(d).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + kaydir, 1));
  return t.toISOString().slice(0, 10);
}
/** Türkiye sabit UTC+3: [başlangıç günü 00:00, bitiş günü ertesi 00:00) */
function aralik(bas: string, son: string): [string, string] {
  const b = new Date(`${bas}T00:00:00+03:00`);
  const s = new Date(new Date(`${son}T00:00:00+03:00`).getTime() + 24 * 60 * 60 * 1000);
  return [b.toISOString(), s.toISOString()];
}
const gunYaz = (g: string) => g.split("-").reverse().join(".");

export default function RaporSekmesi({ surum, bildir }: { surum: number; bildir: (t: "basari" | "hata" | "bilgi", m: string) => void }) {
  const bugun = gun(new Date());
  const [bas, setBas] = useState(ayBasi(new Date()));
  const [son, setSon] = useState(bugun);
  const [veri, setVeri] = useState<RaporVerisi | null>(null);
  const [ozet, setOzet] = useState<RaporOzeti | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [indiriliyor, setIndiriliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const getir = useCallback(async () => {
    if (!bas || !son || bas > son) return;
    setYukleniyor(true);
    try {
      const [b, s] = aralik(bas, son);
      const v = await raporVerisiGetir(b, s);
      setVeri(v);
      setOzet(raporOzeti(v));
      setHata(null);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Rapor verisi alınamadı.");
    } finally {
      setYukleniyor(false);
    }
  }, [bas, son]);

  useEffect(() => {
    void getir();
  }, [getir, surum]);

  function hazir(b: string, s: string) {
    setBas(b);
    setSon(s);
  }

  async function excel() {
    if (!veri) return;
    setIndiriliyor(true);
    try {
      const { raporExcelIndir } = await import("@/lib/sevkiyat/rapor");
      await raporExcelIndir(veri, bas, son, `${gunYaz(bas)} – ${gunYaz(son)}`);
      bildir("basari", "Excel raporu indirildi.");
    } catch (e) {
      bildir("hata", e instanceof Error ? e.message : "Rapor oluşturulamadı.");
    } finally {
      setIndiriliyor(false);
    }
  }

  const simdi = new Date();
  const yil = gun(simdi).slice(0, 4);
  const hazirlar: [string, string, string][] = [
    ["Bu ay", ayBasi(simdi), bugun],
    ["Geçen ay", ayBasi(simdi, -1), gun(new Date(new Date(`${ayBasi(simdi)}T00:00:00+03:00`).getTime() - 1))],
    ["Son 3 ay", ayBasi(simdi, -2), bugun],
    ["Bu yıl", `${yil}-01-01`, bugun],
    ["Tümü", "2020-01-01", bugun],
  ];
  const yuzde = (x: number | null) => (x === null ? "—" : `%${(Math.round(x * 10) / 10).toLocaleString("tr-TR")}`);

  return (
    <div className="mt-4 grid gap-4">
      <section className="rounded-2xl border border-cizgi bg-kart p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-white">Dış Sevkiyat ve Uygunsuzluk Raporu</h2>
            <p className="mt-1 text-sm text-soluk">
              Sevk, iade ve uygunsuzluk göstergeleri. Excel raporu 6 sayfadır: Özet, Sevk Kayıtları, Malzeme Özeti, İade
              ve Uygunsuzluk Kayıtları, Uygunsuzluk Analizi (Pareto, takım ömrü dahil), Onarım Takibi.
            </p>
          </div>
          <button
            type="button"
            onClick={excel}
            disabled={!veri || indiriliyor || yukleniyor}
            className="flex items-center gap-2 rounded-xl bg-basari px-4 py-3 text-sm font-extrabold text-gece shadow-lg shadow-basari/20 transition hover:brightness-110 disabled:opacity-50"
          >
            <ExcelIkon />
            {indiriliyor ? "Hazırlanıyor…" : "Excel raporu indir"}
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-soluk">Başlangıç</span>
            <input type="date" value={bas} max={son} onChange={(e) => setBas(e.target.value)} className="rounded-xl border border-cizgi bg-zemin px-3 py-2 text-sm text-metin" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-soluk">Bitiş</span>
            <input type="date" value={son} min={bas} max={bugun} onChange={(e) => setSon(e.target.value)} className="rounded-xl border border-cizgi bg-zemin px-3 py-2 text-sm text-metin" />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {hazirlar.map(([e, b, s]) => (
              <button
                key={e}
                type="button"
                onClick={() => hazir(b, s)}
                aria-pressed={bas === b && son === s}
                className={`rounded-lg border px-2.5 py-2 text-xs font-bold ${
                  bas === b && son === s ? "border-vurgu bg-lapis text-white" : "border-cizgi bg-zemin text-soluk hover:text-white"
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
        {hata && <p className="mt-3 rounded-lg border border-uyari/60 bg-uyari/10 px-3 py-2 text-sm text-uyari">{hata}</p>}
      </section>

      {ozet && (
        <div className={yukleniyor ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <Kart baslik="Sevk edilen" deger={`${ozet.gidenAdet}`} alt={`${ozet.sevkiyatSayisi} sevk kaydı`} />
            <Kart baslik="Zimmette" deger={`${ozet.disaridaAdet}`} alt="bu dönemin sevklerinden, iade edilmemiş" />
            <Kart baslik="Uygun iade" deger={`${ozet.saglamAdet}`} renk="text-basari" />
            <Kart baslik="Uygunsuz / Hurda" deger={`${ozet.bozukAdet} / ${ozet.hurdaAdet}`} renk="text-uyari" alt={`ekipman parçası: ${ozet.presParcaAdet}`} />
            <Kart baslik="Uygunsuzluk oranı" deger={yuzde(ozet.hasarOrani)} alt="iade edilen tahsisli malzemede" renk={ozet.hasarOrani && ozet.hasarOrani > 20 ? "text-red-300" : "text-white"} />
            <Kart baslik="Onarım bekleyen" deger={`${ozet.acikTamir}`} alt="güncel (dönemden bağımsız)" />
            <Kart baslik="En sık hata türü" deger={ozet.enSikAriza?.deger ?? "—"} alt={ozet.enSikAriza ? `${ozet.enSikAriza.adet} adet` : undefined} kucuk />
            <Kart baslik="En sık kök neden" deger={ozet.enSikNeden?.deger ?? "—"} alt={ozet.enSikNeden ? `${ozet.enSikNeden.adet} adet` : undefined} kucuk />
          </section>
          <section className="mt-4 grid gap-4 lg:grid-cols-2">
            <Dagilim baslik="Hata türüne göre (Pareto)" gruplar={ozet.arizaDagilimi} />
            <Dagilim baslik="Kök nedene göre (Pareto)" gruplar={ozet.nedenDagilimi} />
          </section>
        </div>
      )}
    </div>
  );
}

function Kart({ baslik, deger, alt, renk = "text-white", kucuk }: { baslik: string; deger: string; alt?: string; renk?: string; kucuk?: boolean }) {
  return (
    <div className="rounded-2xl border border-cizgi bg-kart p-3 sm:p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-soluk sm:text-xs">{baslik}</p>
      <p className={`mt-1 truncate font-extrabold ${kucuk ? "text-lg" : "font-mono text-2xl sm:text-3xl"} ${renk}`} title={deger}>
        {deger}
      </p>
      {alt && <p className="text-xs text-soluk">{alt}</p>}
    </div>
  );
}

function Dagilim({ baslik, gruplar }: { baslik: string; gruplar: Grup[] }) {
  const enCok = Math.max(1, ...gruplar.map((g) => g.adet));
  return (
    <div className="rounded-2xl border border-cizgi bg-kart p-4 sm:p-5">
      <h3 className="text-sm font-bold uppercase tracking-wider text-soluk">{baslik}</h3>
      {gruplar.length === 0 ? (
        <p className="mt-3 text-sm text-soluk">Bu dönemde uygunsuzluk kaydı bulunmuyor.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {gruplar.slice(0, 8).map((g) => (
            <li key={g.deger}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-semibold text-metin">{g.deger}</span>
                <span className="shrink-0 font-mono text-xs text-soluk">
                  {g.adet} adet • %{Math.round(g.yuzde)}
                  {g.ortVurus !== null ? ` • ort. ${g.ortVurus.toLocaleString("tr-TR")} çevrim` : ""}
                  {g.ortGun !== null ? ` • ${g.ortGun} gün` : ""}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-zemin">
                <div className="h-2 rounded-full bg-gradient-to-r from-uyari to-magenta" style={{ width: `${(g.adet / enCok) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
