// LIVE-LEADS: saving a Live viewer as a lead (src/utils/liveLeads.js).
import assert from "node:assert/strict";
import { liveDay, liveLeadNote, liveLeadRow, upsertSaved, quoteArgsFor, sameViewer } from "../src/utils/liveLeads.js";

const car = { id: "c1", year: 2026, brand: "Proton", model: "S70", variant: "1.5TD Premium", selling_price: 79800, is_model_card: true };
const at = "2026-12-20T03:16:00Z"; // 11:16 AM in Malaysia
const v = { handle: "@aiman", n: 3, car, variantId: "v1", monthly: 823.72, deposit: 0, years: 9, rate: 2.3, basis: "flat", rebate: 9000, insurance: 2905, at };

// 1. The Malaysian date, not UTC.
assert.equal(liveDay("2026-12-19T17:30:00Z"), "20/12/2026");
assert.equal(liveDay(at), "20/12/2026");

// 2. The note: where it came from, the car with its variant, the figures.
assert.equal(liveLeadNote(v, "ms"),
  "Dari Live 20/12/2026: #3 2026 Proton S70 1.5TD Premium. Bulanan RM 824 (deposit RM 0, 9 tahun, kadar 2.3% flat). Rebat RM 9,000. Insurans RM 2,905 dalam pinjaman.");
assert.equal(liveLeadNote({ ...v, rebate: 0, insurance: 0, basis: "eir", rate: 4.8, pay: 4000, commit: 500 }, "en"),
  "From Live 20/12/2026: #3 2026 Proton S70 1.5TD Premium. Monthly RM 824 (deposit RM 0, 9 years, rate 4.8% EIR). Take-home pay RM 4,000, commitments RM 500 a month.");
assert.ok(liveLeadNote({ ...v, monthly: 0 }, "ms").includes("Tiada pinjaman"));
// Formal Malay: none of the casual short forms (owner, 2026-12-16).
for (const w of [" tak ", " nak ", " dah ", " kat ", " ni "]) assert.ok(!liveLeadNote({ ...v, pay: 3000 }, "ms").includes(w), w);

// 3. The row: no phone, an ordinary hand-added lead, the variant and rebate kept.
{
  const r = liveLeadRow(v, { sellerId: "s1", dealerId: "s1", lang: "ms" });
  assert.equal(r.phone, null);
  assert.equal(r.lead_source, "manual");
  assert.equal(r.stage, "new");
  assert.equal(r.buyer_name, "@aiman");
  assert.equal(r.car_listing_id, "c1");
  assert.equal(r.new_car_model_id, "v1");
  assert.equal(r.car_rebate, 9000);
  assert.equal(r.salesman_id, "s1");
  assert.equal(r.assigned_to, "s1");
}
// A used car has no variant id; a rebate not below the price is left off.
{
  const used = { id: "u1", year: 2019, brand: "Honda", model: "City", selling_price: 50000 };
  const r = liveLeadRow({ ...v, car: used, variantId: null, rebate: 50000 }, { sellerId: "s1", dealerId: null });
  assert.equal("new_car_model_id" in r, false);
  assert.equal(r.car_rebate, null);
  assert.equal(r.dealer_id, null);
}

// 4. One viewer, one lead: saving again replaces the figures and keeps the lead id.
{
  let list = upsertSaved([], { ...v, id: "L1" });
  list = upsertSaved(list, { ...v, handle: "@AIMAN", id: undefined, monthly: 700, years: 7 });
  assert.equal(list.length, 1);
  assert.equal(list[0].id, "L1");
  assert.equal(list[0].monthly, 700);
  list = upsertSaved(list, { ...v, handle: "@siti", id: "L2" });
  assert.equal(list.length, 2);
  assert.equal(sameViewer("@a", "@A"), true);
  assert.equal(sameViewer("", ""), false);
}

// 5. Quote arguments match create_quote's checks.
{
  const q = quoteArgsFor(v);
  assert.deepEqual(q, {
    p_listing_id: "c1", p_variant_id: "v1", p_rebate: 9000, p_insurance: 2905, p_deposit: 0,
    p_years: 9, p_rate: 2.3, p_basis: "flat", p_buyer_label: "@aiman",
  });
  assert.equal(quoteArgsFor({ ...v, monthly: 0 }), null, "no loan, no quote");
  assert.equal(quoteArgsFor({ ...v, years: 10 }), null);
  assert.equal(quoteArgsFor({ ...v, rate: 0 }), null);
  assert.equal(quoteArgsFor({ ...v, car: { ...car, is_model_card: false } }).p_variant_id, null);
}

console.log("liveLeads: all good");
