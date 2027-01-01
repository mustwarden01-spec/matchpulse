import { redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase";
async function save(f: FormData) {
  "use server";
  const { client } = await requireUser();
  const { error } = await client.auth.updateUser({ password: String(f.get("password")) });
  if (error) redirect("/sifre?hata=1");
  await client.auth.signOut({ scope: "others" });
  redirect("/hesap");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  await requireUser();
  const { hata } = await searchParams;
  return (
    <form action={save} className="mx-auto max-w-sm space-y-3">
      <h1 className="text-xl font-semibold">Yeni şifre</h1>
      {hata && <p role="alert">Şifre değiştirilemedi. Farklı ve en az 8 karakterli bir şifre deneyin.</p>}
      <input className="field" name="password" type="password" minLength={8} required />
      <button className="btn">Şifreyi kaydet</button>
    </form>
  );
}
