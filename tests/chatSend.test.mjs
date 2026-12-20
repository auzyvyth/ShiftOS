// CHAT-SEND: the + sheet's pure rules (src/components/chat/send/chatKinds.js) and its words in both languages.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  isCard, cardSummary, cleanText, viewingLabel, myTimeToIso, buyerPayMethod, viewingAnswers, shortDate,
  SELLER_KINDS, BUYER_KINDS, BOTH_KINDS, KINDS, REPLY_ACTS, replySummary, replyIndex, sentAfter,
} from "../src/components/chat/send/chatKinds.js";

// 1. Every kind belongs to exactly one side list, and matches the database's list.
assert.deepEqual([...SELLER_KINDS, ...BUYER_KINDS, ...BOTH_KINDS].sort(), [...KINDS].sort());
// The kind list lives in 20261222c and was widened by 20261223a (card_reply).
const sql = readFileSync(new URL("../supabase/migrations/20261222c_chat_send_kinds.sql", import.meta.url), "utf8")
  + readFileSync(new URL("../supabase/migrations/20261223a_chat_card_flows.sql", import.meta.url), "utf8");
for (const k of KINDS) assert.ok(sql.includes(`'${k}'`), `migration lists ${k}`);

// 2. A card needs a known kind and a payload; text and unknown kinds are bubbles.
assert.equal(isCard({ kind: "quote", payload: { price: 1 } }), true);
assert.equal(isCard({ kind: "quote_request", payload: {} }), true);
assert.equal(isCard({ kind: "text", payload: null }), false);
assert.equal(isCard({ kind: "mystery", payload: {} }), false);
assert.equal(isCard({ body: "Hai" }), false);

// 3. The body line is plain Malay and never empty for a card.
for (const k of KINDS) assert.ok(cardSummary(k, { car: "2023 Proton X50", model: "X50", year: 2017, at: "2026-12-27T03:00:00Z", answer: "accept", act: "quote_accept" }).length > 0, k);
assert.equal(cardSummary("trade_in", { year: 2017, model: "Proton Persona" }), "Kereta trade-in: 2017 Proton Persona");

// 4. Phone and IC numbers are taken out of free text (same rule as chat_message_kind_ok).
assert.equal(cleanText("call 012 345 6789 please"), "call please");
assert.equal(cleanText("IC 900101-07-1234"), "IC");
assert.equal(cleanText("Persona 1.6 2017"), "Persona 1.6 2017");

// 5. Malaysia time, both ways.
const iso = myTimeToIso("2026-12-27", "11:00");
assert.equal(iso, "2026-12-27T03:00:00.000Z");
assert.equal(viewingLabel(iso, "ms"), "Ahad, 27 Dis · 11:00 pagi");
assert.equal(viewingLabel(iso, "en"), "Sun, 27 Dec · 11:00 am");
assert.equal(viewingLabel(myTimeToIso("2026-12-27", "15:30"), "ms"), "Ahad, 27 Dis · 3:30 petang");
assert.equal(shortDate("2027-01-19"), "19 Jan");

// 6. The buyer's newest payment choice wins; the Find me post is the fallback.
const msgs = [
  { sender_role: "buyer", kind: "request_update", payload: { pay: "cash" } },
  { sender_role: "seller", kind: "request_update", payload: { pay: "cash" } },
  { sender_role: "buyer", kind: "request_update", payload: { pay: "loan" } },
];
assert.equal(buyerPayMethod(msgs), "loan");
assert.equal(buyerPayMethod([], "cash"), "cash");

// 7. Answered viewing cards.
assert.deepEqual(viewingAnswers([{ kind: "viewing_reply", payload: { to: "a", answer: "accept" } }]), { a: "accept" });

// 8. Every chatSend word exists in both languages, and every fixed key the code uses exists.
const ms = JSON.parse(readFileSync(new URL("../src/i18n/locales/ms.json", import.meta.url), "utf8")).chatSend;
const en = JSON.parse(readFileSync(new URL("../src/i18n/locales/en.json", import.meta.url), "utf8")).chatSend;
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
assert.deepEqual(flat(ms).sort(), flat(en).sort());
const have = new Set(flat(ms).map((k) => k.replace(/_(one|other)$/, "")));
const dir = new URL("../src/components/chat/", import.meta.url);
const files = ["ChatThread.jsx", ...readdirSync(new URL("send/", dir)).map((f) => `send/${f}`)];
for (const f of files) {
  const src = readFileSync(new URL(f, dir), "utf8");
  for (const [, key] of src.matchAll(/\bt[r]?\(['"]chatSend\.([A-Za-z0-9_.]+)['"]/g)) assert.ok(have.has(key), `${f}: missing chatSend.${key}`);
}
// 9. Formal Malay: no casual short forms in the chat card words.
const msText = flat(ms).map((k) => k.split(".").reduce((o, p) => o[p], ms)).join(" ").toLowerCase();
for (const w of [" kat ", " dah ", " tak ", " nak "]) assert.ok(!` ${msText} `.includes(w), `casual word${w}`);

console.log("chatSend: all tests passed");

// 7. CHAT-FLOWS: every reply act has a Malay line, is in the database's rules, and the index finds answers.
const flowSql = readFileSync(new URL("../supabase/migrations/20261223a_chat_card_flows.sql", import.meta.url), "utf8");
for (const a of REPLY_ACTS) {
  assert.ok(replySummary({ act: a, price: 100000, min: 20000, max: 25000, model: "X50", car: "X50" }).length > 0, a);
  assert.ok(flowSql.includes(`'${a}'`), `migration knows ${a}`);
}
assert.equal(replySummary({ act: "trade_range", min: 20000, max: 25000 }), "Anggaran trade-in: RM20,000 hingga RM25,000");
const thread = [
  { id: "q1", kind: "quote", sender_role: "seller", created_at: "2026-12-21T01:00:00Z", payload: {} },
  { id: "r1", kind: "card_reply", sender_role: "buyer", created_at: "2026-12-21T01:05:00Z", payload: { to: "q1", act: "quote_accept" } },
  { id: "q2", kind: "quote", sender_role: "seller", created_at: "2026-12-21T02:00:00Z", payload: {} },
];
assert.equal(replyIndex(thread).get("q1:quote_accept").id, "r1");
assert.equal(replyIndex(thread).get("q2:quote_accept"), undefined);
assert.equal(sentAfter(thread, thread[1], "quote", "seller"), true);
assert.equal(sentAfter(thread, thread[2], "quote", "seller"), false);

// 8. Every flow word exists in both languages.
for (const lang of ["ms", "en"]) {
  const L = JSON.parse(readFileSync(new URL(`../src/i18n/locales/${lang}.json`, import.meta.url), "utf8")).chatSend;
  for (const k of ["loanDone", "accept", "counter", "book", "depositOk", "interested", "sendRange", "agree", "wantLoan", "seen"]) assert.ok(L.flow[k], `${lang} flow.${k}`);
  for (const id of ["counter", "trade_range", "docs"]) assert.ok(L.items[id]?.title, `${lang} items.${id}`);
}
console.log("chatSend flows: ok");
