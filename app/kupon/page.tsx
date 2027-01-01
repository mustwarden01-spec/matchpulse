import { redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase";

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const { client } = await requireUser();
  const ids = [(await searchParams).s ?? []].flat().slice(0, 20);
  const [chosen, history] = await Promise.all([
    client.from("published_picks").select("*").in("id", ids),
    client.from("coupon_drafts").select("*").order("created_at", { ascending: false }).limit(20),
  ]);
  const picks = chosen.data ?? [];
  const used = (history.data ?? []).flatMap(c => c.pick_ids);
  const { data: rows } = await client.from("published_picks").select("id, title, selection, odds, settled_results(outcome)").in("id", used);
  const total = picks.reduce((t, p) => t * Number(p.odds), 1);
  const related = new Set(picks.map(p => p.fixture_id)).size < picks.length;
  async function save() {
    "use server";
    const { client } = await requireUser();
    await client.from("coupon_drafts").insert({ pick_ids: picks.map(p => p.id) });
    redirect("/kupon");
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Kupon</h1>
      {picks.length === 0 ? <p><a className="text-pulse" href="/oneriler">Önerilerden seçim yapın.</a></p> : <>
        {picks.map(p => <p key={p.id}>{p.title}: {p.selection} @ {Number(p.odds).toFixed(2)} <a className="text-pulse" href={`/kupon?${picks.filter(x => x.id !== p.id).map(x => `s=${x.id}`).join("&")}`}>Kaldır</a></p>)}
        <p><b>Toplam oran {total.toFixed(2)}</b></p>
        {related ? <p role="alert">Aynı maçtan ilişkili seçimler var; toplam olasılık hesaplanmaz. Gerçek kombine oranı da farklı olabilir.</p>
          : <p>Tahmini olasılık %{(picks.reduce((t, p) => t * Number(p.probability), 1) * 100).toFixed(1)} (maçlar bağımsız varsayıldı, model kalibre değil).</p>}
        <form action={save}><button className="btn">Kuponu kaydet</button></form>
      </>}
      <h2 className="font-semibold">Geçmiş</h2>
      {(history.data ?? []).map(c => {
        const legs = c.pick_ids.map((id: string) => rows?.find(r => r.id === id));
        const out = legs.map((l: any) => [l?.settled_results].flat()[0]?.outcome);
        const state = out.includes("lost") ? "Kaybetti" : out.some((o: string) => !o) ? "Bekliyor" : out.every((o: string) => o === "won") ? "Kazandı" : "İade/iptal içeriyor";
        return <p key={c.id} className="border-b border-line py-2">{legs.map((l: any) => l ? `${l.title} ${l.selection}` : "Görüntülenemiyor").join(" + ")}: <b>{state}</b></p>;
      })}
    </div>
  );
}
