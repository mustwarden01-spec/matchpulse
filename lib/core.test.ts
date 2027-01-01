import test from "node:test";
import assert from "node:assert/strict";
import { devig, evaluate, stake, profit, performance } from "./core.ts";
const now = new Date("2027-01-01T12:00:00Z");
const base = { prob: 0.6, marketOdds: [2, 1.8], index: 0, now, updatedAt: now };

test("marj ayıklanınca toplam 1", () => assert.ok(Math.abs(devig([2, 3.4, 3.8]).reduce((a, b) => a + b) - 1) < 1e-9));
test("değerli seçim geçer", () => assert.ok(evaluate(base)));
test("düşük oran, eski veri, verisiz model elenir", () => {
  assert.equal(evaluate({ ...base, prob: 0.9, marketOdds: [1.3, 3.5] }), null);
  assert.equal(evaluate({ ...base, updatedAt: new Date(0) }), null);
  assert.equal(evaluate({ ...base, prob: null }), null);
});
test("kasa: %1 sınırı, günlük limit, negatif Kelly", () => {
  const a = { bankroll: 100000, odds: 2, prob: 0.6, calibrated: false };
  assert.equal(stake(a), 1000);
  assert.equal(stake({ ...a, lostToday: 900, dailyLimit: 1000 }), 100);
  assert.equal(stake({ ...a, prob: 0.4, calibrated: true }), 0);
});
test("sonuçlandırma", () => {
  assert.equal(profit(1000, 1.8, "won"), 800);
  assert.equal(profit(1000, 1.8, "lost"), -1000);
  assert.equal(profit(1000, 1.8, "void"), 0);
});
test("performans yalnızca kesin sonuçları sayar", () => {
  const r = performance([{ odds: 2, outcome: "won" }, { odds: 2, outcome: "lost" }, { odds: 2, outcome: "void" }, { odds: 2, outcome: null }]);
  assert.equal(r.sample, 2);
  assert.equal(r.hitRate, 0.5);
});

import { expectedGoals, probabilities, group } from "./model.ts";
test("model olasılıkları tutarlı", () => {
  const p = probabilities([1.5, 1.1]);
  assert.ok(Math.abs(Object.values(p["Match Winner"]).reduce((a, b) => a + b) - 1) < 1e-9);
  assert.ok(p["Goals Over/Under"]["Over 1.5"] > p["Goals Over/Under"]["Over 2.5"]);
});
test("az veride tahmin yok, çeyrek çizgide grup yok", () => {
  assert.equal(expectedGoals([], [], 1, 2), null);
  assert.equal(group("Goals Over/Under", "Over 2.25"), null);
});

import { listTtl } from "./ttl.ts";
test("sorgu sıklığı maç durumuna ve kotaya uyar", () => {
  const t = Date.parse("2027-01-01T12:00:00Z");
  const live = [{ status: "1H", date: "2027-01-01T11:30:00Z" }];
  assert.equal(listTtl(live, t, 0, 100), 60);
  assert.equal(listTtl([], t, 0, 100), 900);
  assert.equal(listTtl(live, t, 80, 100), 240);
});

import { settle } from "./core.ts";
test("market sonucu skordan hesaplanır", () => {
  assert.equal(settle("Match Winner", "Draw", 1, 1), "won");
  assert.equal(settle("Goals Over/Under", "Under 2.5", 2, 1), "lost");
  assert.equal(settle("Both Teams Score", "No", 2, 0), "won");
  assert.equal(settle("Corners", "Over 9.5", 1, 1), null);
});

import { breakdown } from "./core.ts";
test("kırılım yalnızca sonuçlanan grupları gösterir", () => {
  const picks: { odds: number; outcome: "won" | null; m: string }[] = [{ odds: 2, outcome: "won", m: "a" }, { odds: 2, outcome: null, m: "b" }];
  const r = breakdown(picks, p => p.m);
  assert.equal(r.length, 1);
  assert.equal(r[0].sample, 1);
});
