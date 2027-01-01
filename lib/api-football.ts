import "server-only";
import { cached } from "./cache";
export type Fixture = { id: number; date: string; status: string; minute: number | null; league: string; country: string; home: string; away: string; homeGoals: number | null; awayGoals: number | null };
type Mode = "live" | "demo" | "error";
export const LIVE = ["1H", "HT", "2H", "ET", "BT", "P", "LIVE"];
export const STATUS: Record<string, string> = { TBD: "Saat belirsiz", NS: "Başlamadı", "1H": "İlk yarı", HT: "Devre arası", "2H": "İkinci yarı", ET: "Uzatma", BT: "Uzatma arası", P: "Penaltılar", LIVE: "Canlı", SUSP: "Durduruldu", INT: "Ara verildi", FT: "Tamamlandı", AET: "Tamamlandı (uzatma)", PEN: "Tamamlandı (penaltılar)", PST: "Ertelendi", CANC: "İptal edildi", ABD: "Yarıda kaldı", AWD: "Hükmen", WO: "Hükmen" };

export async function api(path: string, ttl: number) { return (await cached(path, ttl))?.data ?? null; }
const map = (x: any): Fixture => ({ id: x.fixture.id, date: x.fixture.date, status: x.fixture.status.short, minute: x.fixture.status.elapsed, league: x.league.name, country: x.league.country, home: x.teams.home.name, away: x.teams.away.name, homeGoals: x.goals.home, awayGoals: x.goals.away });
const DEMO: Fixture = { id: 1, date: new Date().toISOString(), status: "NS", minute: null, league: "Demo Ligi", country: "Demo", home: "Demo Takım A", away: "Demo Takım B", homeGoals: null, awayGoals: null };

export const dayPath = (day: string) => `fixtures?date=${day}&timezone=Europe/Istanbul`;
export const matchPath = (id: number) => `fixtures?id=${id}&timezone=Europe/Istanbul`;
export { map };

export async function getDay(day: string): Promise<{ mode: Mode; fixtures: Fixture[]; at?: Date }> {
  if (!process.env.API_FOOTBALL_KEY) return { mode: "demo", fixtures: [DEMO] };
  const r = await cached(dayPath(day), 120);
  return r ? { mode: "live", fixtures: r.data.map(map), at: r.at } : { mode: "error", fixtures: [] };
}
export async function getMatch(id: number): Promise<{ mode: Mode; match: Fixture | null; raw: any; at?: Date }> {
  if (!process.env.API_FOOTBALL_KEY) return { mode: "demo", match: id === 1 ? DEMO : null, raw: {} };
  const r = await cached(matchPath(id), 120);
  if (!r) return { mode: "error", match: null, raw: {} };
  return { mode: "live", match: r.data[0] ? map(r.data[0]) : null, raw: r.data[0] ?? {}, at: r.at };
}
