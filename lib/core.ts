export type Outcome = "won" | "lost" | "push" | "void";

/** Piyasa marjını ayıklar. Marketin TÜM seçeneklerinin oranı verilmelidir. */
export function devig(odds: number[]): number[] {
  if (odds.length < 2 || odds.some(o => !(o > 1))) throw new Error("Eksik veya geçersiz oran");
  const total = odds.reduce((s, o) => s + 1 / o, 0);
  return odds.map(o => 1 / o / total);
}

/** null = ÖNERİ YOK */
export function evaluate(a: { prob: number | null; marketOdds: number[]; index: number; updatedAt: Date; now: Date; minOdds?: number; maxAgeMin?: number }) {
  const odds = a.marketOdds[a.index];
  const age = (a.now.getTime() - a.updatedAt.getTime()) / 60000;
  if (a.prob === null || !(odds >= (a.minOdds ?? 1.4)) || age > (a.maxAgeMin ?? 30)) return null;
  const market = devig(a.marketOdds)[a.index];
  const ev = a.prob * odds - 1;
  return ev > 0 ? { market, edge: a.prob - market, ev } : null;
}

/** Tutarlar kuruş cinsindendir. Kalibrasyon yoksa sabit oran, varsa çeyrek Kelly. */
export function stake(a: { bankroll: number; odds: number; prob: number; calibrated: boolean; capPct?: number; lostToday?: number; dailyLimit?: number }): number {
  const cap = a.bankroll * (a.capPct ?? 1) / 100;
  let s = cap;
  if (a.calibrated) s = Math.min(cap, Math.max(0, (a.prob * a.odds - 1) / (a.odds - 1)) / 4 * a.bankroll);
  if (a.dailyLimit !== undefined) s = Math.min(s, Math.max(0, a.dailyLimit - (a.lostToday ?? 0)));
  return Math.floor(s);
}

export function profit(stakeKurus: number, odds: number, o: Outcome): number {
  if (o === "won") return Math.round(stakeKurus * (odds - 1));
  return o === "lost" ? -stakeKurus : 0;
}

/** 1 birimlik sabit bahis; oran yayın anındaki orandır. İptaller ciroya girmez. */
export function performance(picks: { odds: number; outcome: Outcome | null }[]) {
  const won = picks.filter(p => p.outcome === "won");
  const lost = picks.filter(p => p.outcome === "lost").length;
  const push = picks.filter(p => p.outcome === "push").length;
  const net = won.reduce((s, p) => s + p.odds - 1, 0) - lost;
  const turnover = won.length + lost + push;
  const decided = won.length + lost;
  return { sample: decided, hitRate: decided ? won.length / decided : null, net, yield: turnover ? net / turnover : null };
}

export function settle(market: string, selection: string, home: number, away: number): Outcome | null {
  if (market === "Match Winner") return selection === (home > away ? "Home" : home < away ? "Away" : "Draw") ? "won" : "lost";
  if (market === "Both Teams Score") return (selection === "Yes") === (home > 0 && away > 0) ? "won" : "lost";
  const m = /^(Over|Under) (\d+\.5)$/.exec(selection);
  if (market !== "Goals Over/Under" || !m) return null;
  return (home + away > Number(m[2])) === (m[1] === "Over") ? "won" : "lost";
}
export const risk = (p: number) => p >= 0.65 ? "Düşük" : p >= 0.45 ? "Orta" : "Yüksek";

export function breakdown<T extends { odds: number; outcome: Outcome | null }>(picks: T[], key: (p: T) => string) {
  const groups = new Map<string, T[]>();
  for (const p of picks) groups.set(key(p), [...(groups.get(key(p)) ?? []), p]);
  return [...groups].map(([name, list]) => ({ name, ...performance(list) })).filter(g => g.sample > 0).sort((a, b) => b.sample - a.sample);
}
