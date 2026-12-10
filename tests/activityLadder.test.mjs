import assert from "node:assert/strict";
import { BUCKETS, daysAgo, bucketOf, isCounted, ladder, sinceWords } from "../src/utils/activityLadder.js";

let n = 0;
const ok = (name, fn) => { fn(); n += 1; console.log("ok -", name); };

// 2026-12-10 11:00 UTC = 19:00 in Malaysia.
const NOW = Date.UTC(2026, 11, 10, 11, 0, 0);
const iso = (y, m, d, h = 0) => new Date(Date.UTC(y, m - 1, d, h, 0, 0)).toISOString();

ok("today means since Malaysia midnight, not the last 24 hours", () => {
  // 00:30 Malaysia on the 10th = 16:30 UTC on the 9th: today.
  assert.equal(bucketOf(iso(2026, 12, 9, 16), NOW), "today");
  // 23:30 Malaysia on the 9th = 15:30 UTC on the 9th: yesterday, though only 19.5h ago.
  assert.equal(bucketOf(iso(2026, 12, 9, 15), NOW), "week");
});

ok("bucket edges", () => {
  assert.equal(bucketOf(iso(2026, 12, 3, 5), NOW), "week");       // 7 days
  assert.equal(bucketOf(iso(2026, 12, 2, 5), NOW), "fortnight");  // 8 days
  assert.equal(bucketOf(iso(2026, 11, 26, 5), NOW), "fortnight"); // 14 days
  assert.equal(bucketOf(iso(2026, 11, 25, 5), NOW), "month");     // 15 days
  assert.equal(bucketOf(iso(2026, 11, 10, 5), NOW), "month");     // 30 days
  assert.equal(bucketOf(iso(2026, 11, 9, 5), NOW), "older");      // 31 days
});

ok("no date or a bad date is never, not today", () => {
  assert.equal(bucketOf(null, NOW), "never");
  assert.equal(bucketOf("nonsense", NOW), "never");
  assert.equal(daysAgo(undefined, NOW), null);
});

ok("a date in the future counts as today, never negative", () => {
  assert.equal(daysAgo(iso(2026, 12, 11, 5), NOW), 0);
});

ok("who is counted", () => {
  assert.equal(isCounted({ role: "salesman" }), true);
  assert.equal(isCounted({ role: "dealer" }), true);
  assert.equal(isCounted({ role: "superadmin" }), false);
  assert.equal(isCounted({ role: "salesman", plan: "superadmin" }), false);
  assert.equal(isCounted({ role: "salesman", account_status: "deleted" }), false);
  assert.equal(isCounted({ role: "salesman", is_active: false, suspended_at: iso(2026, 12, 1) }), false);
  // Switched off with no suspension is still a real account.
  assert.equal(isCounted({ role: "salesman", is_active: false }), true);
});

ok("ladder rows add up to the total, and hidden accounts leave the count", () => {
  const rows = [
    { id: "a", role: "salesman" }, { id: "b", role: "salesman" }, { id: "c", role: "dealer" },
    { id: "d", role: "salesman" }, { id: "e", role: "salesman" }, { id: "f", role: "superadmin" },
    { id: "g", role: "salesman" },
  ];
  const last = { a: iso(2026, 12, 10, 2), b: iso(2026, 12, 6, 2), c: iso(2026, 11, 28, 2), d: iso(2026, 11, 20, 2), e: iso(2026, 10, 1), g: null };
  const r = ladder(rows, (x) => last[x.id] || null, { now: NOW });
  assert.equal(r.counted, 6);
  const sum = [...BUCKETS.map((b) => r.groups[b.id].length), r.groups.never.length].reduce((x, y) => x + y, 0);
  assert.equal(sum, 6);
  assert.equal(r.today, 1);
  assert.equal(r.last7, 2);
  assert.equal(r.last30, 4);
  assert.equal(r.goingQuiet.length, 2);
  const hid = ladder(rows, (x) => last[x.id] || null, { now: NOW, hidden: new Set(["a"]) });
  assert.equal(hid.counted, 5);
  assert.equal(hid.today, 0);
});

ok("each group lists the most recent first", () => {
  const rows = [{ id: "x", role: "salesman" }, { id: "y", role: "salesman" }];
  const last = { x: iso(2026, 12, 5, 2), y: iso(2026, 12, 8, 2) };
  const r = ladder(rows, (a) => last[a.id], { now: NOW });
  assert.deepEqual(r.groups.week.map((g) => g.account.id), ["y", "x"]);
});

ok("words", () => {
  assert.equal(sinceWords(0), "today");
  assert.equal(sinceWords(1), "yesterday");
  assert.equal(sinceWords(9), "9 days ago");
  assert.equal(sinceWords(null), "never");
});

console.log(`${n} passed`);
