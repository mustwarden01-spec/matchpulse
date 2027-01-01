"use client";
import { useActionState } from "react";
import { createCodes } from "./actions";
export default function CodeForm() {
  const [state, action, pending] = useActionState(createCodes, { codes: [] as string[] });
  return (
    <form action={action} className="space-y-3">
      <select className="field" name="days"><option value="7">Haftalık (7 gün)</option><option value="30">Aylık (30 gün)</option></select>
      <input className="field" name="count" type="number" min={1} max={500} defaultValue={1} required />
      <button className="btn" disabled={pending}>{pending ? "Üretiliyor" : "Kod üret"}</button>
      {state.error && <p role="alert">{state.error}</p>}
      {state.codes.length > 0 && <><p>Kodlar yalnızca şimdi görünür, kopyalayın.</p><textarea className="field" readOnly rows={8} value={state.codes.join("\n")} /></>}
    </form>
  );
}
