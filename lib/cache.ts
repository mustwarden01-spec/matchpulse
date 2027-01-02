import "server-only";
import { createClient } from "@supabase/supabase-js";
import { db } from "./supabase";

export const LIMIT = Number(process.env.API_DAILY_LIMIT || 100);
export function store() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}
export async function request(path: string): Promise<any[] | null> {
  try {
    const res = await fetch(`https://v3.football.api-sports.io/${path}`, { headers: { "x-apisports-key": process.env.API_FOOTBALL_KEY! }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    const body = await res.json();
    if (!res.ok || Object.keys(body.errors ?? {}).length) { console.error("API-Football", res.status, body.errors); return null; }
    return body.response;
  } catch (e) { console.error("API-Football", e); return null; }
}
export async function save(path: string, body: any[]) {
  const { error } = await store()!.from("api_cache").upsert({ path, body, fetched_at: new Date().toISOString() });
  if (error) console.error("cache", error.message);
}
/** Önbellek tazeyse API'ye gidilmez. Alınamazsa eski kopya, zamanıyla birlikte döner. */
export async function cached(path: string, ttl: number): Promise<{ data: any[]; at: Date } | null> {
  const cache = store();
  // Koruma kurulamıyorsa API'ye hiç gidilmez
  if (!cache) return null;
  const { data: row } = await cache.from("api_cache").select("body, fetched_at").eq("path", path).maybeSingle();
  const old = row ? { data: row.body as any[], at: new Date(row.fetched_at) } : null;
  if (old && Date.now() - old.at.getTime() < ttl * 1000) return old;
  // Girişsiz ziyaretçi yalnızca önbelleği görür
  const { data: auth } = await (await db()).auth.getUser();
  if (!auth.user) return old;
  // Kotanın %20'si dakikalık göreve ayrılır
  const { data: allowed } = await cache.rpc("api_claim", { p_path: path, p_user: auth.user.id, p_daily: Math.floor(LIMIT * 0.8) });
  if (allowed !== true) return old;
  const data = await request(path);
  if (!data) return old;
  await save(path, data);
  return { data, at: new Date() };
}
