import assert from "node:assert/strict";
import { drevoLeadsSummary, isDrevoLead, leadCarLabel } from "../src/utils/drevoLeads.js";

// 2026-12-10 12:00 Malaysia = 04:00 UTC
const now = Date.UTC(2026, 11, 10, 4, 0, 0);
const myt = (y, m, d, h = 12) => new Date(Date.UTC(y, m, d, h - 8)).toISOString();
const car = { brand: "Proton", model: "X50", variant: "1.5T Standard" };

const leads = [
  { lead_source: "whatsapp", created_at: myt(2026, 11, 2), stage: "new", car_listings: car },
  { lead_source: "chat", created_at: myt(2026, 11, 9), stage: "won", car_listings: car, new_car_model_id: "v1" },
  { lead_source: "drevo_enquiry", created_at: myt(2026, 11, 1, 0), stage: "new", car_listings: { brand: "Proton", model: "Saga" } },
  { lead_source: "manual", created_at: myt(2026, 11, 5), stage: "new", car_listings: car }, // seller typed it
  { lead_source: "walk_in", created_at: myt(2026, 11, 5), stage: "won" },
  { lead_source: "whatsapp", created_at: myt(2026, 10, 30, 23), stage: "new" }, // 30 Nov 23:00 MYT = last month
  { lead_source: "find_me", created_at: myt(2026, 10, 3), stage: "lost" }, // last month, before the same point
  { lead_source: "enquiry", created_at: myt(2026, 10, 20), stage: "new" }, // last month, after the same point
  { lead_source: "chat", created_at: myt(2026, 9, 3), stage: "new" }, // two months ago
  { lead_source: "chat", created_at: myt(2026, 11, 11), stage: "new" }, // future: ignored
  { lead_source: "whatsapp", created_at: null },
];

const s = drevoLeadsSummary(leads, now, { v1: { variant: "1.5T Flagship" } });
assert.equal(s.month, 3, "this month = 3 Drevo leads (manual and walk-in skipped)");
assert.equal(s.won, 1);
assert.deepEqual(s.byChannel, { whatsapp: 1, chat: 1, enquiry: 1, find_me: 0 });
assert.equal(s.prevMonth, 3);
assert.equal(s.prevToDate, 1, "only the 3 Nov lead is before 10 Nov 12:00");
assert.deepEqual(s.cars, [
  { label: "Proton Saga", n: 1 },
  { label: "Proton X50 1.5T Flagship", n: 1 },
  { label: "Proton X50 1.5T Standard", n: 1 },
]);

// 31 March: last month (Feb) is shorter, the same point clamps to Feb's end.
const mar31 = Date.UTC(2027, 2, 31, 4);
const feb = drevoLeadsSummary([{ lead_source: "chat", created_at: myt(2027, 1, 28, 20), stage: "new" }], mar31);
assert.equal(feb.prevToDate, 1);
assert.equal(feb.prevMonth, 1);

// Month boundary is Malaysian: 1 Dec 00:30 MYT is still 30 Nov in UTC.
const dec1 = drevoLeadsSummary([{ lead_source: "whatsapp", created_at: myt(2026, 11, 1, 0) }], now);
assert.equal(dec1.month, 1);

assert.equal(isDrevoLead({ lead_source: "referral" }), false);
assert.equal(leadCarLabel({}), null);
assert.equal(drevoLeadsSummary(null, now).month, 0);
console.log("drevoLeads: all passed");
