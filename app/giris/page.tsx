import { redirect } from "next/navigation";
import { db } from "../../lib/supabase";

const MESSAGES: Record<string, string> = {
  hata: "E-posta veya şifre hatalı.",
  kayit: "Kayıt yapılamadı. 18 yaşından büyük olmalısınız; şifre en az 8 karakter olmalı.",
  onay: "E-postanıza gelen bağlantıyla hesabınızı onaylayın.",
  sifre: "Hesap varsa şifre sıfırlama bağlantısı gönderildi.",
  baglanti: "Bağlantı geçersiz veya süresi dolmuş.",
};
const text = (f: FormData, k: string) => String(f.get(k) ?? "");

async function login(f: FormData) {
  "use server";
  const client = await db();
  const { error } = await client.auth.signInWithPassword({ email: text(f, "email"), password: text(f, "password") });
  if (error) redirect("/giris?m=hata");
  await client.auth.signOut({ scope: "others" }); // tek aktif oturum
  redirect("/hesap");
}
async function signup(f: FormData) {
  "use server";
  const client = await db();
  const password = text(f, "password");
  if (password.length < 8) redirect("/giris?m=kayit");
  const { data, error } = await client.auth.signUp({ email: text(f, "email"), password, options: { data: { birth_date: text(f, "birth") } } });
  if (error) redirect("/giris?m=kayit");
  redirect(data.session ? "/hesap" : "/giris?m=onay");
}
async function reset(f: FormData) {
  "use server";
  await (await db()).auth.resetPasswordForEmail(text(f, "email"));
  redirect("/giris?m=sifre");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-8">
      {m && MESSAGES[m] && <p role="status" className="rounded border border-pulse p-3">{MESSAGES[m]}</p>}
      <form action={login} className="space-y-3">
        <h1 className="text-xl font-semibold">Giriş yap</h1>
        <input className="field" name="email" type="email" placeholder="E-posta" required />
        <input className="field" name="password" type="password" placeholder="Şifre" required />
        <button className="btn">Giriş yap</button>
      </form>
      <details><summary>Hesap oluştur</summary>
        <form action={signup} className="mt-3 space-y-3">
          <input className="field" name="email" type="email" placeholder="E-posta" required />
          <input className="field" name="password" type="password" placeholder="Şifre (en az 8 karakter)" minLength={8} required />
          <label className="block">Doğum tarihi<input className="field" name="birth" type="date" required /></label>
          <button className="btn">Hesap oluştur</button>
        </form>
      </details>
      <details><summary>Şifremi unuttum</summary>
        <form action={reset} className="mt-3 space-y-3">
          <input className="field" name="email" type="email" placeholder="E-posta" required />
          <button className="btn">Bağlantı gönder</button>
        </form>
      </details>
    </div>
  );
}
