const LIVE = ["1H", "HT", "2H", "ET", "BT", "P", "LIVE"];
/** Canlı veya 10 dk içinde başlayacak maç varsa 60 sn, yoksa 15 dk. Kotanın %80'i dolunca 4 kat seyrek. */
export function listTtl(fixtures: { status: string; date: string }[], now: number, used: number, limit: number) {
  const active = fixtures.some(f => LIVE.includes(f.status) || (f.status === "NS" && Math.abs(Date.parse(f.date) - now) < 600_000));
  return (active ? 60 : 900) * (used >= limit * 0.8 ? 4 : 1);
}
