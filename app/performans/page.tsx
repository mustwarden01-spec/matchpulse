import { requireUser } from "../../lib/supabase";
import { breakdown, performance, type Outcome } from "../../lib/core";

export default async function Page() {
  const { client } = await requireUser();
  const [{ data, error }, member, admin] = await Promise.all([
    client.from("published_picks").select("title, market, odds, kickoff, settled_results(outcome)").order("kickoff", { ascending: false }).limit(1000),
    client.rpc("is_member"), client.rpc("is_admin"),
  ]);
  if (!member.data && !admin.data) return <p>Performans için aktif üyelik gerekir.</p>;
  if (error) return <p role="alert">Veri alınamadı.</p>;
  const picks = data.map((p: any) => ({ ...p, odds: Number(p.odds), outcome: ([p.settled_results].flat()[0]?.outcome ?? null) as Outcome | null }));
  const all = performance(picks);
  const day = (d: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(d));
  const sections = [
    ["Market", breakdown(picks, p => p.market)],
    ["Lig", breakdown(picks, p => p.title.split(", ").pop())],
    ["Ay", breakdown(picks, p => day(p.kickoff).slice(0, 7)).sort((a, b) => b.name.localeCompare(a.name))],
    ["Gün", breakdown(picks, p => day(p.kickoff)).sort((a, b) => b.name.localeCompare(a.name)).slice(0, 14)],
  ] as const;
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Performans</h1>
      <p>Son {picks.length} öneri, sonuçlanan {all.sample}. Net {all.net.toFixed(2)} birim{all.yield !== null && `, yield %${(all.yield * 100).toFixed(1)}`}.</p>
      {all.sample === 0 && <p>Henüz sonuçlanan öneri yok.</p>}
      {all.sample > 0 && all.sample < 100 && <p className="text-mute">Örneklem küçük; oranlar güvenilir bir sonuç göstermez.</p>}
      {all.sample > 0 && sections.map(([label, rows]) => (
        <section key={label}><h2 className="font-semibold">{label} bazında başarı</h2>
          {rows.map(g => (
            <div key={g.name} className="mt-2">
              <p className="text-sm">{g.name}: %{((g.hitRate ?? 0) * 100).toFixed(0)}, n={g.sample}, net {g.net.toFixed(2)}</p>
              <div className="h-2 rounded bg-panel"><div className={`h-2 rounded ${g.net >= 0 ? "bg-up" : "bg-mute"}`} style={{ width: `${(g.hitRate ?? 0) * 100}%` }} /></div>
            </div>))}
        </section>))}
    </div>
  );
}
