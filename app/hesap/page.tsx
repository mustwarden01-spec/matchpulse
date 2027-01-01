import { redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase";

async function redeem(f: FormData) {
  "use server";
  const { client } = await requireUser();
  const { error } = await client.rpc("redeem_code", { p_code: String(f.get("code")) });
  redirect(error ? "/hesap?m=hata" : "/hesap?m=tamam");
}
async function logout() {
  "use server";
  const { client } = await requireUser();
  await client.auth.signOut({ scope: "local" });
  redirect("/giris");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { client, user } = await requireUser();
  const { m } = await searchParams;
  const [sub, profile] = await Promise.all([
    client.from("subscriptions").select("ends_at").eq("user_id", user.id).order("ends_at", { ascending: false }).limit(1).maybeSingle(),
    client.from("profiles").select("role").eq("id", user.id).single(),
  ]);
  const left = sub.data ? new Date(sub.data.ends_at).getTime() - Date.now() : 0;
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-xl font-semibold">Hesabım</h1>
      <p className="text-mute">{user.email}</p>
      {m === "tamam" && <p role="status" className="text-up">Üyeliğiniz etkinleştirildi.</p>}
      {m === "hata" && <p role="alert">Kod geçersiz, kullanılmış veya iptal edilmiş.</p>}
      <p>{sub.error ? "Üyelik bilgisi alınamadı." : left > 0 ? `Kalan süre: ${Math.floor(left / 864e5)} gün ${Math.floor(left % 864e5 / 36e5)} saat` : "Aktif üyeliğiniz yok."}</p>
      <form action={redeem} className="space-y-3">
        <input className="field" name="code" placeholder="Aktivasyon kodu" autoComplete="off" required />
        <button className="btn">Kodu etkinleştir</button>
      </form>
      {profile.data?.role === "admin" && <a className="block text-pulse" href="/yonetici">Yönetici: kod üret</a>}
      <form action={logout}><button className="underline">Çıkış yap</button></form>
    </div>
  );
}
