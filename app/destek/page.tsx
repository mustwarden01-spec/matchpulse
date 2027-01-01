import { redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase";

async function send(f: FormData) {
  "use server";
  const { client } = await requireUser();
  const { error } = await client.from("support_tickets").insert({ message: String(f.get("message")).trim() });
  redirect(error ? "/destek?hata=1" : "/destek");
}
async function answer(f: FormData) {
  "use server";
  const { client } = await requireUser();
  const { error } = await client.from("support_tickets").update({ reply: String(f.get("reply")) }).eq("id", String(f.get("id")));
  redirect(error ? "/destek?hata=1" : "/destek");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const { client } = await requireUser();
  const [{ data }, admin] = await Promise.all([client.from("support_tickets").select("*").order("created_at", { ascending: false }).limit(100), client.rpc("is_admin")]);
  const { hata } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-xl font-semibold">Destek</h1>
      {hata && <p role="alert">Gönderilemedi. Mesaj 5-2000 karakter olmalı.</p>}
      <form action={send} className="space-y-2"><textarea className="field" name="message" rows={4} minLength={5} maxLength={2000} required placeholder="Sorununuzu yazın" /><button className="btn">Gönder</button></form>
      {data?.map(t => (
        <article key={t.id} className="rounded border border-line p-3">
          <p>{t.message}</p>
          <p className="text-sm text-pulse">{t.reply ?? "Yanıt bekliyor"}</p>
          {admin.data && <form action={answer} className="mt-2 space-y-2"><input type="hidden" name="id" value={t.id} /><input className="field" name="reply" maxLength={2000} required placeholder="Yanıt" /><button className="btn">Yanıtla</button></form>}
        </article>))}
    </div>
  );
}
