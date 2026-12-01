import assert from "node:assert/strict";
import { test } from "node:test";
import { bySoon, soonModels } from "../src/lib/soon.ts";

const m = (brand_name: string, model: string, launch: string | null, status = "announced") => ({
  brand_name,
  model,
  launch: launch ? { value: launch } : null,
  status: { value: status },
});
const names = (xs: { model: string }[]) => xs.map((x) => x.model);

test("CA-11: 2027-03, 2026-12, undated -> 2026-12, 2027-03, undated", () => {
  const list = [m("A", "march", "2027-03"), m("A", "undated", null), m("A", "dec", "2026-12")];
  assert.deepEqual(names(list.sort(bySoon)), ["dec", "march", "undated"]);
});

test("without launch: by brand (case-insensitive) and then by model", () => {
  const list = [m("smart", "#2", null), m("Mercedes-Benz", "GLA", null), m("smart", "#1", null)];
  assert.deepEqual(names(list.sort(bySoon)), ["GLA", "#1", "#2"]);
});

test("a launch with day compares by year and month", () => {
  assert.deepEqual(names([m("A", "mon", "2026-12"), m("A", "day", "2026-11-20")].sort(bySoon)), ["day", "mon"]);
});

test("soonModels keeps only announced models", () => {
  assert.deepEqual(names(soonModels([m("A", "sale", null, "on_sale"), m("A", "soon", "2027-01")])), ["soon"]);
});
