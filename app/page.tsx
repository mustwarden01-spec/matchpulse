import Link from "next/link";
import { getDay, LIVE, STATUS } from "../lib/api-football";
import { favorites } from "../lib/favorites";
import Refresh from "./refresh";
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ gun?: string; q?: string; kurulum?: string }> }) {
  const p = await searchParams;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  const day = /^\d{4}-\d{2}-\d{2}$/.test(p.gun ?? "") ? p.gun! : today;
  const q = (p.q ?? "").toLocaleLowerCase("tr");
  const { mode, fixtures, at } = await getDay(day);
  const fav = await favorites();
  const star = (f: (typeof fixtures)[number]) => fav.has(`team:${f.home}`) || fav.has(`team:${f.away}`) || fav.has(`league:${f.league}`) ? 1 : 0;
  const shown = fixtures.filter(f => [f.home, f.away, f.league, f.country].some(s => s.toLocaleLowerCase("tr").includes(q))).sort((a, b) => star(b) - star(a));
  const time = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", timeStyle: "short" });
  return (
    <>
      {p.kurulum && <p role="alert" className="mb-4">Üyelik sistemi henüz kurulmadı. Supabase ayarlarını ekleyin.</p>}
      {mode === "demo" && <p className="mb-4 rounded border border-pulse p-3 text-pulse">DEMO MODU: Maçlar gerçek değildir.</p>}
      <form className="mb-4 space-y-2">
        <input className="field" type="date" name="gun" defaultValue={day} />
        <input className="field" name="q" defaultValue={p.q} placeholder="Takım, lig veya ülke ara" />
        <button className="btn">Maçları göster</button>
      </form>
      {mode === "error" ? <p role="alert">Maç verisi alınamadı. Birazdan tekrar deneyin.</p> : (
        <>
          <h1 className="text-xl font-semibold">{shown.length} maç, {shown.filter(f => LIVE.includes(f.status)).length} canlı</h1>
          {at && <p className="text-sm text-mute">Son güncelleme {at.toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul" })}</p>}
          {shown.length === 0 && <p className="mt-4">Bu seçime uyan maç yok.</p>}
          <ul className="mt-3 divide-y divide-line">
            {shown.map(f => (
              <li key={f.id}>
                <Link href={`/mac/${f.id}`} prefetch={false} className="grid grid-cols-[4rem_1fr_auto] gap-3 py-3">
                  <span className={LIVE.includes(f.status) ? "text-up" : "text-mute"}>{LIVE.includes(f.status) ? `${f.minute ?? ""}'` : time.format(new Date(f.date))}</span>
                  <span>{star(f) ? "★ " : ""}{f.home}<br />{f.away}<br /><small className="text-mute">{f.country}, {f.league}, {STATUS[f.status] ?? f.status}</small></span>
                  <b className="text-right">{f.homeGoals ?? "-"}<br />{f.awayGoals ?? "-"}</b>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {day === today && <Refresh seconds={60} />}
    </>
  );
}
