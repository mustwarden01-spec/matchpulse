import "server-only";
import type { CookieList } from "./cookie-type";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) redirect("/?kurulum=1");
  const jar = await cookies();
  return createServerClient(url, key, { cookies: {
    getAll: () => jar.getAll(),
    setAll: (list: CookieList) => { try { list.forEach(c => jar.set(c.name, c.value, c.options)); } catch { /* sayfa render'ında çerez yazılamaz; proxy yeniler */ } },
  } });
}
export async function requireUser() {
  const client = await db();
  const { data } = await client.auth.getUser();
  if (!data.user) redirect("/giris");
  return { client, user: data.user };
}
