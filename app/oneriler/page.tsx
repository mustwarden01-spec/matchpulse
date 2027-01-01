import { redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase";
import { getMatch } from "../../lib/api-football";
import { performance, risk, settle, type Outcome } from "../../lib/core";

const LABEL = { won: "Kazandı", lost: "Kaybetti", push: "İade", void: "İptal" };
async function add(f: FormData) {
  "use server";
  const { client } = await requireUser();
  const { error } = await client.rpc("place_bet", { p_pick: String(f.get("pick")) });
  redirect(error ? "/kasa?m=hata" : "/kasa");
}
async function check() {
  "use server";
  const { client } = await requireUser();
  if (!(await client.rpc("is_admin")).data) return;
  const { data } = await client.from("published_picks").select("*, settled_results(pick_id)").lt("kickoff", new Date().toISOString()).order("kickoff", { ascending: false }).limit(100);
  for (const p of data ?? []) {
    if ([p.settled_results].flat().filter(Boolean).length) continue;
    const { match, raw } = await getMatch(p.fixture_id);
    const score = raw.score?.fulltime;
    const outcome: Outcome | null = match?.status === "CANC" ? "void" : ["FT", "AET", "PEN"].includes(match?.status ?? "") && score?.home != null ? settle(p.market, p.selection, score.home, score.away) : null;
    if (outcome) await client.from("settled_results").insert({ pick_id: p.id, outcome });
  }
  redirect("/oneriler");
}
export default async function Page() {
  const { client } = await requireUser();
  const [{ data, error }, admin, member] = await Promise.all([
    client.from("published_picks").select("*, settled_results(outcome)").order("kickoff", { ascending: false }).limit(1000),
    client.rpc("is_admin"), client.rpc("is_member"),
  ]);
  if (!member.data && !admin.data) return <p>Öneriler için aktif üyelik gerekir.</p>;
  if (error) return <p role="alert">Öneriler alınamadı.</p>;
  const picks = data.map(p => ({ ...p, odds: Number(p.odds), outcome: ([p.settled_results].flat()[0]?.outcome ?? null) as Outcome | null }));
  const s = performance(picks);
  const pct = (x: number | null) => x === null ? "-" : `%${(x * 100).toFixed(1)}`;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Öneriler</h1>
      <p>Son {picks.length} öneri. Sonuçlanan {s.sample}, başarı {pct(s.hitRate)}, yield {pct(s.yield)}, net {s.net.toFixed(2)} birim.</p>
      {admin.data && <form action={check}><button className="btn">Sonuçları kontrol et</button></form>}
      <form id="kupon" action="/kupon"><button className="btn">Seçilenlerle kupon oluştur</button></form>
      {picks.length === 0 && <p>Henüz yayınlanan öneri yok.</p>}
      {picks.map(p => (
        <article key={p.id} className="rounded border border-line bg-panel p-3">
          <p>{p.title}</p>
          <p><b>{p.market}: {p.selection}</b> @ {p.odds.toFixed(2)} <small>({p.bookmaker})</small></p>
          <p className="text-sm text-mute">{new Date(p.kickoff).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}, model {pct(Number(p.probability))}, risk {risk(Number(p.probability))}</p>
          {p.outcome ? <p>{LABEL[p.outcome as Outcome]}</p> : new Date(p.kickoff) > new Date() && <div className="flex justify-between">
            <label><input form="kupon" type="checkbox" name="s" value={p.id} /> Kupona seç</label>
            <form action={add}><input type="hidden" name="pick" value={p.id} /><button className="text-pulse">Sanal kasaya ekle</button></form>
          </div>}
        </article>))}
    </div>
  );
}
