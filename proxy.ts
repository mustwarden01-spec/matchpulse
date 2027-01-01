import type { CookieList } from "./lib/cookie-type";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return res;
  const client = createServerClient(url, key, { cookies: {
    getAll: () => req.cookies.getAll(),
    setAll: (list: CookieList) => {
      list.forEach(c => req.cookies.set(c.name, c.value));
      res = NextResponse.next({ request: req });
      list.forEach(c => res.cookies.set(c.name, c.value, c.options));
    },
  } });
  await client.auth.getUser();
  return res;
}
export const config = { matcher: ["/hesap", "/sifre", "/yonetici", "/oneriler", "/kupon", "/kasa", "/performans", "/destek", "/bildirimler", "/", "/mac/:id", "/mac/:id/analiz"] };
