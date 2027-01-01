import { notFound, redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase";
import CodeForm from "./form";

async function act(f: FormData) {
  "use server";
  const { client } = await requireUser();
  const { error } = await client.rpc("admin_action", { p_action: String(f.get("action")), p_target: String(f.get("target")), p_value: String(f.get("value") ?? "") || null });
  redirect(`/yonetici?m=${error ? "hata" : "tamam"}`);
}
const date = (d: string) => new Date(d).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });

export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { client } = await requireUser();
  if (!(await client.rpc("is_admin")).data) notFound();
  const { data, error } = await client.rpc("admin_overview");
  const { m } = await searchParams;
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Yönetici paneli</h1>
      {m && <p role="status">{m === "tamam" ? "İşlem tamamlandı." : "İşlem yapılamadı."}</p>}
      {error && <p role="alert">Panel verisi alınamadı.</p>}
      <div className="grid grid-cols-2 gap-2">{Object.entries(data?.stats ?? {}).map(([k, v]) => <div key={k} className="rounded border border-line bg-panel p-3"><b className="text-2xl">{String(v)}</b><br /><small className="text-mute">{k}</small></div>)}</div>
      <section><h2 className="font-semibold">Kod üret</h2><CodeForm /></section>
      <section><h2 className="font-semibold">Satış kaydı / kod iptali</h2>
        <form action={act} className="space-y-2">
          <input className="field" name="target" placeholder="Aktivasyon kodu" required />
          <select className="field" name="action"><option value="sold">Satıldı</option><option value="cancelled">İptal et</option></select>
          <select className="field" name="value"><option value="">Kanal seçilmedi</option><option>Instagram</option><option>Telegram</option></select>
          <button className="btn">Uygula</button>
        </form>
      </section>
      <section><h2 className="font-semibold">Üyeler (son 100)</h2>
        {data?.users.map((u: any) => (
          <form key={u.id} action={act} className="border-b border-line py-2">
            <input type="hidden" name="target" value={u.id} />
            <p>{u.email}{u.blocked && " (engelli)"}<br /><small className="text-mute">{u.ends_at ? `Bitiş ${date(u.ends_at)}` : "Üyelik yok"}</small></p>
            <div className="flex gap-4 text-pulse">
              <button name="action" value="extend7">+7 gün</button><button name="action" value="extend30">+30 gün</button>
              <button name="action" value={u.blocked ? "unblock" : "block"}>{u.blocked ? "Engeli kaldır" : "Engelle"}</button>
            </div>
          </form>))}
      </section>
      <section><h2 className="font-semibold">İşlem kayıtları</h2>{data?.logs.map((l: any, i: number) => <p key={i} className="text-sm">{date(l.at)}: {l.action}</p>)}</section>
    </div>
  );
}
