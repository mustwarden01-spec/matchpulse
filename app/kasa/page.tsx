import { redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase";

async function save(f: FormData) {
  "use server";
  const { client, user } = await requireUser();
  const kurus = (k: string) => Math.round(Number(f.get(k)) * 100) || null;
  const row: Record<string, unknown> = { user_id: user.id, risk_pct: Number(f.get("risk")), daily_limit_kurus: kurus("limit") };
  if (f.get("initial")) row.initial_kurus = kurus("initial");
  const { error } = f.get("initial") ? await client.from("bankrolls").insert(row) : await client.from("bankrolls").update(row).eq("user_id", user.id);
  redirect(error ? "/kasa?m=hata" : "/kasa");
}
async function pause() {
  "use server";
  const { client, user } = await requireUser();
  await client.from("bankrolls").update({ paused_until: new Date(Date.now() + 864e5).toISOString() }).eq("user_id", user.id);
  redirect("/kasa");
}
const tl = (k: number) => (k / 100).toLocaleString("tr-TR", { style: "currency", currency: "TRY" });
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { client, user } = await requireUser();
  const { m } = await searchParams;
  const [{ data: b }, { data: tx }] = await Promise.all([
    client.from("bankrolls").select("*").eq("user_id", user.id).maybeSingle(),
    client.from("bankroll_transactions").select("*").order("created_at", { ascending: false }).limit(1000),
  ]);
  const net = (tx ?? []).reduce((s, t) => s + (t.profit_kurus ?? 0), 0);
  const open = (tx ?? []).reduce((s, t) => s + (t.settled_at ? 0 : t.stake_kurus), 0);
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-xl font-semibold">Sanal kasa</h1>
      <p className="text-sm text-mute">Yalnızca takip içindir, gerçek para işlemi yapılmaz.</p>
      {m && <p role="alert">İşlem yapılamadı. Kasa, üyelik, limit veya maç saatini kontrol edin.</p>}
      {b && <><p>Başlangıç {tl(b.initial_kurus)}<br />Bakiye {tl(b.initial_kurus + net)}<br />Açıkta {tl(open)}<br />Net kâr/zarar {tl(net)}</p></>}
      <form action={save} className="space-y-3">
        {!b && <label className="block">Başlangıç (TL)<input className="field" name="initial" type="number" min={1} step="0.01" required /></label>}
        <label className="block">Seçim başına risk (%)<input className="field" name="risk" type="number" min={0.1} max={5} step="0.1" defaultValue={b?.risk_pct ?? 1} /></label>
        <label className="block">Günlük kayıp limiti (TL)<input className="field" name="limit" type="number" min={1} step="0.01" defaultValue={b?.daily_limit_kurus ? b.daily_limit_kurus / 100 : ""} /></label>
        <button className="btn">Kaydet</button>
      </form>
      {b && <form action={pause}><button className="underline">24 saat ara ver</button></form>}
      {(tx ?? []).map(t => <p key={t.id} className="flex justify-between border-b border-line py-2"><span>{new Date(t.created_at).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })}, {tl(t.stake_kurus)}</span><span>{t.settled_at ? tl(t.profit_kurus) : "Bekliyor"}</span></p>)}
    </div>
  );
}
