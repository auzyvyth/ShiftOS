import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  INCLUDED_KEYS, WARRANTY_MONTHS, cleanIncluded, includedLines, cleanFaq, faqSchema, FAQ_MAX, FAQ_Q_MAX, FAQ_A_MAX,
} from "../src/utils/storefrontContent.js";

// What you get: known keys only, list order, warranty months only with warranty ticked.
assert.equal(cleanIncluded(null), null);
assert.equal(cleanIncluded({ items: [] }), null);
assert.equal(cleanIncluded({ items: ["evil"] }), null);
assert.deepEqual(cleanIncluded({ items: ["spare_key", "inspection", "inspection", 5] }), { items: ["inspection", "spare_key"] });
assert.deepEqual(cleanIncluded({ items: ["warranty"], warranty_months: 12 }), { items: ["warranty"], warranty_months: 12 });
assert.deepEqual(cleanIncluded({ items: ["service"], warranty_months: 12 }), { items: ["service"] }, "months need the warranty ticked");
assert.deepEqual(cleanIncluded({ items: ["warranty"], warranty_months: 999 }), { items: ["warranty"] }, "months from the list only");
assert.equal(includedLines({ items: ["warranty"], warranty_months: 6 })[0].label, "6-month warranty");
// Even every key with the longest months fits the SQL cap (2048 bytes) many times over.
const all = JSON.stringify(cleanIncluded({ items: INCLUDED_KEYS, warranty_months: Math.max(...WARRANTY_MONTHS) }));
assert.ok(Buffer.byteLength(all) < 1024);

// FAQ: both halves needed, trimmed, capped, at most FAQ_MAX.
assert.deepEqual(cleanFaq("x"), []);
assert.deepEqual(cleanFaq([{ q: "Trade in?", a: "" }, { q: " ", a: "Yes" }, null]), []);
assert.deepEqual(cleanFaq([{ q: "  Trade   in? ", a: " Yes,\n we do. " }]), [{ q: "Trade in?", a: "Yes, we do." }]);
const long = cleanFaq(Array.from({ length: 20 }, () => ({ q: "q".repeat(400), a: "a".repeat(4000) })));
assert.equal(long.length, FAQ_MAX);
assert.equal(long[0].q.length, FAQ_Q_MAX);
assert.equal(long[0].a.length, FAQ_A_MAX);
// The worst case still fits the SQL caps (<= 10 rows, <= 8192 bytes as jsonb; JSON text is a fair upper bound).
assert.ok(FAQ_MAX <= 10);
assert.ok(Buffer.byteLength(JSON.stringify(long)) < 8192, "worst-case FAQ fits the database cap");
assert.equal(faqSchema([]), null);
assert.equal(faqSchema([{ q: "A?", a: "B." }]).mainEntity[0].acceptedAnswer.text, "B.");

// The SQL caps this file mirrors.
const sql = readFileSync(new URL("../supabase/migrations/20261206a_storefront_phase_d.sql", import.meta.url), "utf8");
assert.match(sql, /jsonb_array_length\(storefront_faq\) <= 10/);
assert.match(sql, /pg_column_size\(storefront_faq\) <= 8192/);
assert.match(sql, /pg_column_size\(storefront_included\) <= 2048/);
// The public lookup never returns a phone number.
const fnBody = sql.slice(sql.indexOf("get_storefront_extras"));
assert.ok(!/'whatsapp_number'|'phone'/.test(fnBody), "no number leaves get_storefront_extras");

console.log("storefrontContent: all passed");
