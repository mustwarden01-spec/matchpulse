import { redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase";

async function read() {
  "use server";
  const { client } = await requireUser();
  await client.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  redirect("/bildirimler");
}
async function prefs(f: FormData) {
  "use server";
  const { client, user } = await requireUser();
  await client.from("notification_prefs").upsert({ user_id: user.id, new_pick: !!f.get("new_pick"), result: !!f.get("result") });
  redirect("/bildirimler");
}
export default async function Page() {
  const { client, user } = await requireUser();
  const [notes, pref, sub] = await Promise.all([
    client.from("notifications").select("*").order("id", { ascending: false }).limit(50),
    client.from("notification_prefs").select("*").maybeSingle(),
    client.from("subscriptions").select("ends_at").eq("user_id", user.id).order("ends_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const left = sub.data ? (Date.parse(sub.data.ends_at) - Date.now()) / 864e5 : 0;
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-xl font-semibold">Bildirimler</h1>
      {left > 0 && left <= 3 && <p className="rounded border border-pulse p-3">Üyeliğinizin bitmesine {left <= 1 ? "1 günden az" : "3 günden az"} kaldı. Yenilemek için yeni kod girin.</p>}
      {notes.error && <p role="alert">Bildirimler alınamadı.</p>}
      {notes.data?.length === 0 && <p>Henüz bildirim yok.</p>}
      {notes.data?.map(n => <p key={n.id} className={`border-b border-line py-2 ${n.read_at ? "text-mute" : ""}`}>{n.body}</p>)}
      <form action={read}><button className="underline">Tümünü okundu yap</button></form>
      <form action={prefs} className="space-y-2">
        <label className="block"><input type="checkbox" name="new_pick" defaultChecked={pref.data?.new_pick ?? true} /> Yeni öneriler</label>
        <label className="block"><input type="checkbox" name="result" defaultChecked={pref.data?.result ?? true} /> Sanal kasa sonuçları</label>
        <button className="btn">Tercihleri kaydet</button>
      </form>
    </div>
  );
}
