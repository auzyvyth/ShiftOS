import assert from "node:assert/strict";
import { test } from "node:test";
import { usageTarget } from "../src/utils/usage.js";
import { change, needsWork, fill } from "../src/utils/usageRules.js";
import { cleanEvent, hidePrivateKey, EVENT_TYPES } from "../lib/analyticsEvent.js";

test("dashboard addresses are tabs, not visits", () => {
  assert.deepEqual(usageTarget("/salesman-premium"), { app: "s", key: "dashboard" });
  assert.deepEqual(usageTarget("/salesman-lite/listings"), { app: "s", key: "listings" });
  assert.deepEqual(usageTarget("/salesman-premium/bookings"), { app: "s", key: "enquiries" });
  assert.deepEqual(usageTarget("/dashboard"), { app: "d", key: "overview" });
  assert.deepEqual(usageTarget("/manager"), { app: "d", key: "manager_panel" });
});

test("public pages are visits; the owner's console is not counted", () => {
  assert.deepEqual(usageTarget("/"), { app: "public" });
  assert.deepEqual(usageTarget("/s/ali"), { app: "public" });
  assert.deepEqual(usageTarget("/salesman-onboarding/lite"), { app: "public" });
  assert.equal(usageTarget("/platform/internal"), null);
});

test("a private link's key is never stored", () => {
  assert.equal(hidePrivateKey("/q/abc123"), "/q/x");
  assert.equal(hidePrivateKey("https://drevo.my/semak-loan/tok?x=1"), "https://drevo.my/semak-loan/x?x=1");
  assert.equal(hidePrivateKey("/deals/proton"), "/deals/proton");
  const row = cleanEvent({ event_type: "route_view", session_id: "11111111-1111-4111-8111-111111111111", page_path: "/loan/secret", referrer: "https://drevo.my/deal/secret2" });
  assert.equal(row.page_path, "/loan/x");
  assert.equal(row.referrer, "https://drevo.my/deal/x");
  assert.ok(EVENT_TYPES.has("feature_tap"));
});

test("arrows and the needs-work list", () => {
  assert.equal(change(12, 10), 20);
  assert.equal(change(5, 0), null);
  const out = needsWork([
    { key: "a", cur: 4, prev: 10 },
    { key: "b", cur: 1, prev: 2 },
    { key: "c", cur: 1, prev: 0, of: 11 },
    { key: "d", cur: 9, prev: 10, of: 11 },
  ]);
  assert.deepEqual(out.map((x) => [x.key, x.why]), [["a", "fell"], ["c", "rare"]]);
});

test("every name shows, zero or not", () => {
  const rows = fill([["x", "X"], ["y", "Y"]], [{ key: "y", cur: 3, prev: 1 }], (r) => r.key, false);
  assert.deepEqual(rows, [{ key: "x", name: "X", cur: 0, prev: 0 }, { key: "y", name: "Y", cur: 3, prev: 0 }]);
});
