import { LIMIT, request, save, store } from "../../../lib/cache";
import { dayPath, matchPath, map, LIVE } from "../../../lib/api-football";
import { listTtl } from "../../../lib/ttl";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Yetkisiz", { status: 401 });
  const db = store();
  if (!db || !process.env.API_FOOTBALL_KEY) return new Response("Yapılandırma eksik", { status: 500 });
  const path = dayPath(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date()));
  const [{ data: row }, { data: usage }] = await Promise.all([
    db.from("api_cache").select("body, fetched_at").eq("path", path).maybeSingle(),
    db.from("api_usage").select("used").eq("day", new Date().toISOString().slice(0, 10)).maybeSingle(),
  ]);
  const ttl = listTtl((row?.body ?? []).map(map), Date.now(), usage?.used ?? 0, LIMIT);
  // 5 sn pay: dakikalık görev bir turu kaçırmasın
  if (row && Date.now() - Date.parse(row.fetched_at) < (ttl - 5) * 1000) return Response.json({ skipped: true });

  const take = async () => !!(await db.rpc("take_quota", { p_limit: LIMIT })).data;
  if (!(await take())) return Response.json({ quota: "doldu" });
  const list = await request(path);
  if (!list) return new Response("API hatası", { status: 502 });
  await save(path, list);
  const ids: number[] = list.map(map).filter(f => LIVE.includes(f.status)).map(f => f.id);
  // Toplu istek: 20 maça kadar tek çağrı
  for (let i = 0; i < ids.length && (await take()); i += 20) {
    const details = await request(`fixtures?ids=${ids.slice(i, i + 20).join("-")}&timezone=Europe/Istanbul`);
    for (const d of details ?? []) await save(matchPath(d.fixture.id), [d]);
  }
  return Response.json({ fixtures: list.length, live: ids.length });
}
