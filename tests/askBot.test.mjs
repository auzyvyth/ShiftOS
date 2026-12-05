import assert from "node:assert/strict";
import { think, termsFor, forget, rerun, mergeConstraints, EMPTY_MEMORY } from "../src/utils/askBot.js";
import { indexRow, buildVocab } from "../src/utils/askCar.js";

const rows = [
  { id: "a1", brand: "Toyota", model: "Alphard", year: 2019, selling_price: 280000, body_type: "MPV", colour: "White", seats: 7, horsepower: 182, transmission: "Auto", created_at: "2026-11-01" },
  { id: "a2", brand: "Toyota", model: "Alphard", year: 2018, selling_price: 250000, body_type: "MPV", colour: "Black", seats: 7, horsepower: 182, transmission: "Auto", created_at: "2026-11-05" },
  { id: "b1", brand: "BMW", model: "X5", year: 2020, selling_price: 390000, body_type: "SUV", colour: "Black", seats: 7, horsepower: 340, transmission: "Auto", created_at: "2026-11-10" },
  { id: "h1", brand: "Honda", model: "City", year: 2020, selling_price: 70000, body_type: "Sedan", colour: "White", seats: 5, horsepower: 120, transmission: "Auto", created_at: "2026-11-11" },
  { id: "g1", brand: "Perodua", model: "Alza", year: 2020, selling_price: 62000, body_type: "MPV", colour: "Grey", seats: null, horsepower: null, transmission: "Auto", created_at: "2026-10-20" },
].map(indexRow);
const ctx = { rows, vocab: buildVocab(rows) };

// Small talk
assert.equal(think("hi", EMPTY_MEMORY, ctx).intent, "greet");
assert.equal(think("Assalamualaikum", EMPTY_MEMORY, ctx).intent, "greet");
assert.equal(think("thanks!", EMPTY_MEMORY, ctx).intent, "thanks");
assert.equal(think("terima kasih", EMPTY_MEMORY, ctx).intent, "thanks");
assert.equal(think("can I talk to a real person", EMPTY_MEMORY, ctx).intent, "human");
assert.equal(think("nak hubungi khidmat pelanggan", EMPTY_MEMORY, ctx).intent, "human");
assert.equal(think("hi, 7 seater black", EMPTY_MEMORY, ctx).intent, "results", "a greeting does not stop the search");
assert.equal(think("hello there!", EMPTY_MEMORY, ctx).intent, "greet");
assert.equal(think("thank you so much", EMPTY_MEMORY, ctx).intent, "thanks");
assert.equal(think("", EMPTY_MEMORY, ctx).intent, "unclear");
assert.equal(think("do you have", EMPTY_MEMORY, ctx).intent, "unclear", "filler words alone are not a search");

// A search, then a follow-up that narrows it
let r = think("7 seater", EMPTY_MEMORY, ctx);
assert.equal(r.intent, "results");
assert.deepEqual(r.result.matches.map((x) => x.id).sort(), ["a1", "a2", "b1"]);
r = think("black", r.memory, ctx);
assert.equal(r.intent, "results");
assert.deepEqual(r.result.matches.map((x) => x.id).sort(), ["a2", "b1"], "black 7 seaters: remembered the seats");
r = think("300hp", r.memory, ctx);
assert.deepEqual(r.result.matches.map((x) => x.id), ["b1"]);
// Same kind replaces
r = think("200hp", r.memory, ctx);
assert.equal(r.memory.constraints.filter((c) => c.kind === "hp").length, 1);
// A new brand replaces brand and model
let m = think("alphard", EMPTY_MEMORY, ctx).memory;
m = think("bmw", m, ctx).memory;
assert.ok(!m.constraints.some((c) => c.kind === "model"), "brand switch drops the old model");
assert.equal(m.constraints.find((c) => c.kind === "brand").value, "BMW");

// Nothing: say so and offer the closest
r = think("black 7 seater 400hp", EMPTY_MEMORY, ctx);
assert.equal(r.intent, "none");
assert.ok(r.closest.length >= 1 && r.closest[0].id === "hp", "dropping the hp brings cars back");
r = rerun(forget(r.memory, "hp"), ctx);
assert.equal(r.intent, "results");

// Maybes only
r = think("grey 7 seater", EMPTY_MEMORY, ctx);
assert.equal(r.intent, "maybes", "the Alza has no seat count");

// Reset
r = think("start over", think("7 seater", EMPTY_MEMORY, ctx).memory, ctx);
assert.equal(r.intent, "reset");
assert.deepEqual(r.memory.constraints, []);
r = think("start over, honda", think("7 seater", EMPTY_MEMORY, ctx).memory, ctx);
assert.deepEqual(r.result.matches.map((x) => x.id), ["h1"], "reset + a new search in one message");
assert.equal(think("show more", EMPTY_MEMORY, ctx).intent, "more");
assert.equal(think("lagi", EMPTY_MEMORY, ctx).intent, "more");

// Feature words: ids come from the caller; a word nobody has is forgotten
assert.deepEqual(termsFor("alphard sunroof", EMPTY_MEMORY, ctx.vocab), ["sunroof"]);
r = think("alphard sunroof", EMPTY_MEMORY, { ...ctx, termIds: new Map([["sunroof", new Set()]]) });
assert.deepEqual(r.dropped, ["sunroof"]);
assert.ok(!r.memory.constraints.some((c) => c.kind === "term"), "forgotten after the note");
assert.equal(r.intent, "results");

// New-car question
assert.equal(think("brand new car", EMPTY_MEMORY, ctx).newHint, true);

// Merge helper
assert.deepEqual(mergeConstraints([{ id: "colour", kind: "colour" }], [{ id: "colour", kind: "colour", values: ["Red"] }]).length, 1);

console.log("askBot tests passed");
