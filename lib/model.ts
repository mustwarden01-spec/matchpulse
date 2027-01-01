export type Past = { date: string; homeId: number; awayId: number; homeGoals: number; awayGoals: number };
const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;

export function form(games: Past[], team: number) {
  const g = games.map(m => m.homeId === team ? [m.homeGoals, m.awayGoals] : [m.awayGoals, m.homeGoals]);
  return { n: g.length, w: g.filter(x => x[0] > x[1]).length, d: g.filter(x => x[0] === x[1]).length, l: g.filter(x => x[0] < x[1]).length, scored: g.reduce((s, x) => s + x[0], 0), conceded: g.reduce((s, x) => s + x[1], 0) };
}
/** Gol beklentisi: ev sahibinin iç saha, konuğun deplasman maçları. En az 5'er maç yoksa null. */
export function expectedGoals(home: Past[], away: Past[], homeId: number, awayId: number): [number, number] | null {
  const h = home.filter(m => m.homeId === homeId), a = away.filter(m => m.awayId === awayId);
  if (h.length < 5 || a.length < 5) return null;
  return [(avg(h.map(m => m.homeGoals)) + avg(a.map(m => m.homeGoals))) / 2, (avg(a.map(m => m.awayGoals)) + avg(h.map(m => m.awayGoals))) / 2];
}
const pmf = (l: number) => { const p = [Math.exp(-l)]; for (let k = 1; k <= 12; k++) p.push(p[k - 1] * l / k); return p; };

/** Bağımsız Poisson. Anahtarlar API market ve seçim adlarıdır. */
export function probabilities([lh, la]: [number, number]): Record<string, Record<string, number>> {
  const h = pmf(lh), a = pmf(la);
  const cells = h.flatMap((x, i) => a.map((y, j) => ({ i, j, p: x * y })));
  const total = cells.reduce((s, c) => s + c.p, 0);
  const P = (ok: (i: number, j: number) => boolean) => cells.reduce((s, c) => s + (ok(c.i, c.j) ? c.p : 0), 0) / total;
  const goals: Record<string, number> = {};
  for (const line of [0.5, 1.5, 2.5, 3.5, 4.5]) { goals[`Over ${line}`] = P((i, j) => i + j > line); goals[`Under ${line}`] = P((i, j) => i + j < line); }
  const btts = P((i, j) => i > 0 && j > 0);
  return { "Match Winner": { Home: P((i, j) => i > j), Draw: P((i, j) => i === j), Away: P((i, j) => i < j) }, "Goals Over/Under": goals, "Both Teams Score": { Yes: btts, No: 1 - btts } };
}
/** Marj ayıklamak için gereken, aynı markete ait tüm seçimler. */
export function group(market: string, selection: string): string[] | null {
  if (market === "Match Winner") return ["Home", "Draw", "Away"];
  if (market === "Both Teams Score") return ["Yes", "No"];
  const line = /^(?:Over|Under) (\d+\.5)$/.exec(selection)?.[1];
  return market === "Goals Over/Under" && line ? [`Over ${line}`, `Under ${line}`] : null;
}
