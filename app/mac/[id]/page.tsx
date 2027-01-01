import { notFound } from "next/navigation";
import { getMatch, LIVE, STATUS } from "../../../lib/api-football";
import { favorites, toggleFavorite } from "../../../lib/favorites";
import Refresh from "../../refresh";
export const dynamic = "force-dynamic";

const STATS = [["Ball Possession", "Topla oynama"], ["expected_goals", "Gol beklentisi (xG)"], ["Shots on Goal", "İsabetli şut"], ["Total Shots", "Toplam şut"], ["Corner Kicks", "Korner"], ["Fouls", "Faul"], ["Offsides", "Ofsayt"], ["Yellow Cards", "Sarı kart"], ["Red Cards", "Kırmızı kart"], ["Goalkeeper Saves", "Kaleci kurtarışı"], ["Passes %", "Pas başarısı"]];
const EVENTS: Record<string, string> = { Goal: "Gol", Card: "Kart", subst: "Oyuncu değişikliği", Var: "VAR" };
const DETAILS: Record<string, string> = { "Normal Goal": "", "Own Goal": "kendi kalesine", Penalty: "penaltı", "Missed Penalty": "kaçan penaltı", "Yellow Card": "sarı", "Red Card": "kırmızı" };
const Empty = () => <p className="text-mute">Bu maç için veri sağlayıcıdan bilgi gelmedi.</p>;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) notFound();
  const { mode, match: m, raw, at } = await getMatch(Number(id));
  if (mode === "error") return <><p role="alert">Maç bilgisi alınamadı. Birazdan tekrar deneyin.</p><Refresh seconds={60} /></>;
  if (!m) notFound();
  const fav = await favorites();
  const stat = (side: number, key: string) => raw.statistics?.[side]?.statistics?.find((s: any) => s.type === key)?.value ?? "Veri yok";
  const ht = raw.score?.halftime, pen = raw.score?.penalty;
  return (
    <div className="space-y-6">
      {mode === "demo" && <p className="rounded border border-pulse p-3 text-pulse">DEMO MODU: Bu maç gerçek değildir.</p>}
      <a className="block text-pulse" href={`/mac/${m.id}/analiz`}>Maç analizini aç</a>
      <section className="text-center">
        <p className="text-mute">{m.league}</p>
        {at && <p className="text-sm text-mute">Son güncelleme {at.toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul" })}</p>}
        <h1 className="text-xl">{m.home} <b>{m.homeGoals ?? "-"} : {m.awayGoals ?? "-"}</b> {m.away}</h1>
        <p className="text-up">{STATUS[m.status] ?? m.status}{LIVE.includes(m.status) && m.minute != null && `, ${m.minute}'`}</p>
        {ht?.home != null && <p className="text-mute">İlk yarı {ht.home} : {ht.away}</p>}
        {pen?.home != null && <p className="text-mute">Penaltılar {pen.home} : {pen.away}</p>}
      </section>
      <div className="flex flex-wrap justify-center gap-2">{([["team", m.home], ["team", m.away], ["league", m.league]] as const).map(([kind, name]) => {
        const on = fav.has(`${kind}:${name}`);
        return <form key={kind + name} action={toggleFavorite}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="name" value={name} /><input type="hidden" name="on" value={on ? "1" : ""} /><button className="rounded border border-line px-3 py-1 text-sm">{on ? "★" : "☆"} {name}</button></form>;
      })}</div>
      <section><h2 className="mb-2 font-semibold">İstatistikler</h2>
        {!raw.statistics?.length ? <Empty /> : <table className="w-full text-center"><tbody>{STATS.map(([k, label]) =>
          <tr key={k} className="border-b border-line"><td className="py-2">{stat(0, k)}</td><th className="font-normal text-mute">{label}</th><td>{stat(1, k)}</td></tr>)}</tbody></table>}
      </section>
      <section><h2 className="mb-2 font-semibold">Olay akışı</h2>
        {!raw.events?.length ? <Empty /> : <ol className="space-y-2">{raw.events.map((e: any, i: number) =>
          <li key={i}><b>{e.time.elapsed}{e.time.extra ? `+${e.time.extra}` : ""}&apos;</b> {EVENTS[e.type] ?? e.type} {DETAILS[e.detail] ?? ""}: {[e.player?.name, e.assist?.name].filter(Boolean).join(", ")} <span className="text-mute">({e.team.name})</span></li>)}</ol>}
      </section>
      <section><h2 className="mb-2 font-semibold">Kadrolar</h2>
        {!raw.lineups?.length ? <Empty /> : <div className="grid grid-cols-2 gap-4">{raw.lineups.map((l: any) =>
          <div key={l.team.id}><h3>{l.team.name} {l.formation}</h3><ol className="text-sm">{l.startXI.map((x: any) => <li key={x.player.id}>{x.player.number} {x.player.name}</li>)}</ol></div>)}</div>}
      </section>
      <section><h2 className="mb-2 font-semibold">Oyuncu istatistikleri</h2>
        {!raw.players?.length ? <Empty /> : raw.players.map((t: any) =>
          <details key={t.team.id}><summary className="py-2">{t.team.name}</summary>
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="text-left">Oyuncu</th><th>Dk</th><th>Gol</th><th>Asist</th><th>Şut</th><th>İsabet</th></tr></thead>
              <tbody>{t.players.map((x: any) => { const s = x.statistics[0]; return <tr key={x.player.id}><td>{x.player.name}</td>{[s.games.minutes, s.goals.total, s.goals.assists, s.shots.total, s.shots.on].map((v, i) => <td key={i} className="text-center">{v ?? "-"}</td>)}</tr>; })}</tbody>
            </table></div>
          </details>)}
      </section>
      {(LIVE.includes(m.status) || m.status === "NS") && <Refresh seconds={60} />}
    </div>
  );
}
