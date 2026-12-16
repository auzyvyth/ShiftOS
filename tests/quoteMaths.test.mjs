// QUOTE-1: the Quote tab's maths and list order (src/utils/quoteMaths.js).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  quoteFigures, quoteProblem, depositFromPct, quoteStatus, sortQuotes, newOpens, quoteMessage, fmtRM, DB_QUOTES,
} from "../src/utils/quoteMaths.js";
import { monthlyPayment, flatToEir } from "../src/utils/financing.js";
import { eirForTenure } from "../src/utils/liveMaths.js";

// 1. Same number as Live: loan = (price - rebate) + insurance - deposit, Live's own formula.
{
  const f = quoteFigures({ price: 80000, rebate: 3000, insurance: 2400, deposit: 7700, years: 7, rate: 2.5, basis: "flat" });
  const live = monthlyPayment(80000 - 3000 + 2400 - 7700, eirForTenure(2.5, "flat", 7), 84);
  assert.equal(f.loan, 71700);
  assert.ok(Math.abs(f.monthly - live) < 1e-9, "matches LivePresenter monthlyFor");
  assert.equal(f.eir, flatToEir(2.5, 84));
  assert.ok(f.salary >= f.monthly / 0.35 && f.salary % 100 === 0, "salary guide with the 35% rule, rounded up");
}
// EIR is used as typed.
assert.equal(quoteFigures({ price: 50000, years: 5, rate: 6.5, basis: "eir" }).eir, 6.5);
// A rebate never goes past the price, a deposit never past what is financed.
{
  const f = quoteFigures({ price: 10000, rebate: 20000, years: 5, rate: 3, basis: "flat" });
  assert.equal(f.rebate, 10000); assert.equal(f.net, 0); assert.equal(f.monthly, 0);
  assert.equal(quoteProblem(f), "rebateTooBig");
  const g = quoteFigures({ price: 10000, deposit: 99999, years: 5, rate: 3, basis: "flat" });
  assert.equal(g.loan, 0); assert.equal(quoteProblem(g), "depositTooBig");
}
assert.equal(quoteProblem(quoteFigures({ price: 0, years: 5, rate: 3 })), "noPrice");
assert.equal(quoteProblem(quoteFigures({ price: 50000, years: 5, rate: 0 })), "badRate");
assert.equal(quoteProblem(quoteFigures({ price: 50000, years: 5, rate: 18 })), "badRate");
assert.equal(quoteProblem(quoteFigures({ price: 50000, years: 7, rate: 3, insurance: 2000 })), null);

// 2. Deposit chips: % of the price after rebate, to the nearest RM100.
assert.equal(depositFromPct(10, 77000), 7700);
assert.equal(depositFromPct(10, 77049), 7700);
assert.equal(depositFromPct(0, 77000), 0);

// 3. Status and order: opened with no reply first.
const now = Date.parse("2026-12-20T00:00:00Z");
const qs = [
  { id: "sent", created_at: "2026-12-19T00:00:00Z", opened_count: 0, wa_taps: 0, loan_taps: 0 },
  { id: "replied", created_at: "2026-12-18T00:00:00Z", opened_count: 2, wa_taps: 1, loan_taps: 0, last_opened_at: "2026-12-19T05:00:00Z", last_tap_at: "2026-12-19T05:01:00Z" },
  { id: "opened", created_at: "2026-12-10T00:00:00Z", opened_count: 3, wa_taps: 0, loan_taps: 0, last_opened_at: "2026-12-19T01:00:00Z" },
  { id: "loan", created_at: "2026-12-17T00:00:00Z", opened_count: 1, wa_taps: 0, loan_taps: 1 },
  { id: "old", created_at: "2026-11-01T00:00:00Z", opened_count: 5, wa_taps: 0, loan_taps: 0 },
];
assert.equal(quoteStatus(qs[0], now), "sent");
assert.equal(quoteStatus(qs[1], now), "replied");
assert.equal(quoteStatus(qs[2], now), "opened");
assert.equal(quoteStatus(qs[3], now), "replied", "a loan check tap is a reply too");
assert.equal(quoteStatus(qs[4], now), "expired", "older than 30 days");
assert.deepEqual(sortQuotes(qs, now).map((q) => q.id), ["opened", "sent", "replied", "loan", "old"]);
assert.equal(newOpens(qs, "2026-12-19T02:00:00Z"), 1);
assert.equal(newOpens(qs, ""), 2);

// 4. The WhatsApp message: Malay first, no pronoun, link on its own line.
{
  const m = quoteMessage({ car: "2025 Proton Saga 1.3 Premium", monthly: 512.4, years: 7, url: "https://example.test/q/abc", buyer: "Aiman" });
  assert.match(m, /^Salam Aiman, /);
  assert.match(m, /RM 512 sebulan, 7 tahun/);
  assert.ok(m.endsWith("\nhttps://example.test/q/abc"));
  assert.doesNotMatch(m, /\b(anda|awak|tuan|puan)\b/i);
  assert.match(quoteMessage({ lang: "en", car: "X", monthly: 1000, years: 5, url: "u" }), /^Hi, here's/);
}
assert.equal(fmtRM(1234.5), "RM 1,235");

// 5. The gate follows the migration: DB_QUOTES may only be on once 20261216c is marked applied.
{
  const sql = readFileSync(new URL("../supabase/migrations/20261216c_quotes.sql", import.meta.url), "utf8");
  assert.match(sql, /QUEUED, NOT APPLIED|APPLIED/);
  if (/QUEUED, NOT APPLIED/.test(sql)) assert.equal(DB_QUOTES, false, "flip DB_QUOTES only in the release that applies 20261216c");
  // The token is a password: hashed, never a column the client can read back.
  assert.match(sql, /token_hash text not null unique/);
  assert.match(sql, /revoke all on table public\.quotes from public, anon, authenticated/);
  assert.match(sql, /revoke all on function public\.create_quote\([^)]*\) from public, anon/);
  // The buyer page's read never returns a phone number or the advisor's note.
  const open = sql.slice(sql.indexOf("function public.quote_open"), sql.indexOf("function public.quote_tap"));
  const ret = open.slice(open.indexOf("return jsonb_build_object(\n    'status', 'open'"));
  assert.doesNotMatch(ret, /phone|whatsapp_number|buyer_label|token|seller_id/);
}

console.log("quoteMaths tests passed");
