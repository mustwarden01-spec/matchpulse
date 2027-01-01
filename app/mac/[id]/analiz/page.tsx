import { notFound, redirect } from "next/navigation";
import { api, getMatch } from "../../../../lib/api-football";
import { requireUser } from "../../../../lib/supabase";
import { devig, evaluate } from "../../../../lib/core";
import { expectedGoals, form, group, probabilities, type Past } from "../../../../lib/model";
export const dynamic = "force-dynamic";

const past = (r: any[] | null, before: string): Past[] => (r ?? [])
  .filter(x => ["FT", "AET", "PEN"].includes(x.fixture.status.short) && x.score.fulltime.home != null && new Date(x.fixture.date) < new Date(before))
  .sort((a, b) => b.fixture.timestamp - a.fixture.timestamp)
  .map(x => ({ date: x.fixture.date, homeId: x.teams.home.id, awayId: x.teams.away.id, homeGoals: x.score.fulltime.home, awayGoals: x.score.fulltime.away }));
const pct = (x: number) => `%${(x * 100).toFixed(1)}`;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { client } = await requireUser();
  const [member, admin] = await Promise.all([client.rpc("is_member"), client.rpc("is_admin")]);
  if (!member.data && !admin.data) return <p>Analiz için aktif üyelik gerekir. <a className="text-pulse" href="/hesap">Kodunuzu etkinleştirin.</a></p>;
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const { mode, match: m, raw } = await getMatch(Number(id));
  if (mode === "demo") return <p>DEMO MODU: Gerçek veri olmadığı için analiz üretilmez.</p>;
  if (!m) return <p role="alert">Maç bilgisi alınamadı.</p>;
  const h = raw.teams.home.id, a = raw.teams.away.id;
  const [hr, ar, h2hr, injuries, oddsr] = await Promise.all([
    api(`fixtures?team=${h}&last=20`, 3600), api(`fixtures?team=${a}&last=20`, 3600),
    api(`fixtures/headtohead?h2h=${h}-${a}&last=10`, 3600), api(`injuries?fixture=${id}`, 3600), api(`odds?fixture=${id}`, 900),
  ]);
  const hg = past(hr, m.date), ag = past(ar, m.date), h2h = past(h2hr, m.date);
  const xg = expectedGoals(hg, ag, h, a);
  const model = xg ? probabilities(xg) : null;
  const updated = new Date(oddsr?.[0]?.update ?? 0), now = new Date();
  const open = m.status === "NS" && new Date(m.date) > now;

  // Her market için, o marketi sunan ilk sağlayıcı
  const markets = new Map<string, { bookmaker: string; values: { value: string; odd: number }[] }>();
  for (const b of oddsr?.[0]?.bookmakers ?? [])
    for (const bet of b.bets)
      if (!markets.has(bet.name)) markets.set(bet.name, { bookmaker: b.name, values: bet.values.map((v: any) => ({ value: String(v.value), odd: Number(v.odd) })) });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">{m.home} - {m.away}</h1>
      <p className="text-mute">Model henüz geçmiş sonuçlarla kalibre edilmedi. Rakip gücü, sakatlık ve kadro hesaba katılmaz. Sonuçlar öneri garantisi değildir.</p>
      <section><h2 className="font-semibold">Form</h2>
        {([[m.home, hg, h], [m.away, ag, a]] as const).map(([name, games, team]) => (
          <div key={team} className="mt-2">{name}
            {games.length === 0 ? <p className="text-mute">Veri yok</p> : <>
              {[5, 10].map(n => { const f = form(games.slice(0, n), team); return <p key={n} className="text-sm">Son {f.n}: {f.w}G {f.d}B {f.l}M, gol {f.scored}-{f.conceded}</p>; })}
              <p className="text-sm">Dinlenme: {Math.floor((+new Date(m.date) - +new Date(games[0].date)) / 864e5)} gün</p></>}
          </div>))}
      </section>
      <section><h2 className="font-semibold">İkili rekabet</h2>
        {h2h.length === 0 ? <p className="text-mute">Veri yok</p> : <p>{h2h.length} maç, ortalama {(h2h.reduce((s, x) => s + x.homeGoals + x.awayGoals, 0) / h2h.length).toFixed(2)} gol, karşılıklı gol {h2h.filter(x => x.homeGoals && x.awayGoals).length}/{h2h.length}</p>}
      </section>
      <section><h2 className="font-semibold">Eksik oyuncular</h2>
        {!injuries?.length ? <p className="text-mute">Sağlayıcıdan bilgi gelmedi; eksik olmadığı anlamına gelmez.</p> : <ul>{injuries.map((x: any, i: number) => <li key={i}>{x.player.name} ({x.team.name}): {x.player.reason}</li>)}</ul>}
      </section>
      <section><h2 className="font-semibold">Marketler</h2>
        {xg ? <p>Model gol beklentisi: {xg[0].toFixed(2)} - {xg[1].toFixed(2)}</p> : <p>Veri yetersiz: iç saha ve deplasmanda en az 5'er maç gerekli.</p>}
        {!markets.size && <p className="text-mute">Bu maç için oran yok.</p>}
        {markets.size > 0 && <p className="text-sm text-mute">Oran güncellemesi: {updated.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</p>}
        {[...markets].map(([name, mk]) => (
          <details key={name} className="border-b border-line py-2"><summary>{name} <small className="text-mute">({mk.bookmaker})</small></summary>
            {mk.values.map(v => {
              const p = model?.[name]?.[v.value] ?? null;
              const g = group(name, v.value);
              const odds = g?.map(s => mk.values.find(x => x.value === s)?.odd ?? 0);
              const full = g && odds && odds.every(o => o > 1);
              const pick = open && full && p !== null ? evaluate({ prob: p, marketOdds: odds, index: g.indexOf(v.value), updatedAt: updated, now, maxAgeMin: 240 }) : null;
              async function publish() {
                "use server";
                const { client } = await requireUser();
                if (!pick || p === null) return;
                const { error } = await client.from("published_picks").insert({ fixture_id: Number(id), title: `${m!.home} - ${m!.away}, ${m!.league}`, market: name, selection: v.value, odds: v.odd, bookmaker: mk.bookmaker, probability: p.toFixed(4), analysis_version: "poisson-1", kickoff: m!.date });
                if (error) console.error("yayın", error.message);
                redirect("/oneriler");
              }
              return (
                <div key={v.value} className="py-2">
                  <p className="flex justify-between"><span>{v.value}</span><b>{v.odd.toFixed(2)}</b></p>
                  {p === null ? <p className="text-sm text-mute">Bu seçim için model yok</p> : <p className="text-sm">Model {pct(p)}{full && `, piyasa ${pct(devig(odds)[g.indexOf(v.value)])}`}</p>}
                  <p className={pick ? "text-sm text-up" : "text-sm text-mute"}>{pick ? `Model değer görüyor: fark ${pct(pick.edge)}, beklenen değer ${pct(pick.ev)}` : "SONUÇ: ÖNERİ YOK"}</p>
                  {pick && admin.data && <form action={publish}><button className="text-pulse underline">Öneri olarak yayınla</button></form>}
                </div>);
            })}
          </details>))}
      </section>
    </div>
  );
}
