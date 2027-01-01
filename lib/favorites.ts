import "server-only";
import { db, requireUser } from "./supabase";

/** "team:Ad" veya "league:Ad". Girişsiz ziyaretçide boş. */
export async function favorites(): Promise<Set<string>> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return new Set();
  const { data } = await (await db()).from("favorites").select("kind, name");
  return new Set((data ?? []).map(f => `${f.kind}:${f.name}`));
}
export async function toggleFavorite(f: FormData) {
  "use server";
  const { client, user } = await requireUser();
  const row = { user_id: user.id, kind: String(f.get("kind")), name: String(f.get("name")) };
  if (f.get("on")) await client.from("favorites").delete().match(row);
  else await client.from("favorites").insert(row);
  const { revalidatePath } = await import("next/cache");
  revalidatePath("/", "layout");
}
