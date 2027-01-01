"use server";
import { requireUser } from "../../lib/supabase";
export async function createCodes(_: { codes: string[]; error?: string }, f: FormData) {
  const { client } = await requireUser();
  const { data, error } = await client.rpc("create_codes", { p_days: Number(f.get("days")), p_count: Number(f.get("count")) });
  return error ? { codes: [], error: "Kod üretilemedi." } : { codes: data as string[] };
}
