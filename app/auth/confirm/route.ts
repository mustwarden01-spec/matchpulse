import { NextResponse, type NextRequest } from "next/server";
import { db } from "../../../lib/supabase";
export async function GET(req: NextRequest) {
  const token_hash = req.nextUrl.searchParams.get("token_hash");
  const type = req.nextUrl.searchParams.get("type") === "recovery" ? "recovery" : "email";
  const base = process.env.SITE_URL ?? req.url;
  if (token_hash) {
    const { error } = await (await db()).auth.verifyOtp({ token_hash, type });
    if (!error) return NextResponse.redirect(new URL(type === "recovery" ? "/sifre" : "/hesap", base));
  }
  return NextResponse.redirect(new URL("/giris?m=baglanti", base));
}
