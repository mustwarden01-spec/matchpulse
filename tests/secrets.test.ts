import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const files = ["app", "lib"].flatMap(d => (readdirSync(d, { recursive: true }) as string[]).filter(f => /\.tsx?$/.test(f)).map(f => `${d}/${f}`));
test("istemci dosyaları sunucu modüllerini ve sırları içe aktarmaz", () => {
  for (const f of files) {
    const s = readFileSync(f, "utf8");
    if (s.startsWith('"use client"')) assert.doesNotMatch(s, /lib\/(cache|api-football|supabase)|process\.env/, f);
    assert.doesNotMatch(s, /NEXT_PUBLIC_\w*(SERVICE|API_FOOTBALL|SECRET)/, f);
  }
});
