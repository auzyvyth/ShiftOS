import assert from "node:assert/strict";
import { think, termsFor, forget, rerun, mergeConstraints, EMPTY_MEMORY } from "../src/utils/askBot.js";
import { indexRow, buildVocab } from "../src/utils/askCar.js";

const rows = [
  { id: "a1", brand: "Toyota", model: "Alphard", year: 2019, selling_price: 280000, body_type: "MPV", colour: "White", seats: 7, horsepower: 182, transmission: "Auto", created_at: "2026-11-01" },
  { id: "a2", brand: "Toyota", model: "Alphard", year: 2018, selling_price: 250000, body_type: "MPV", colour: "Black", seats: 7, horsepower: 182, transmission: "Auto", created_at: "2026-11-05" },
  { id: "b1", brand: "BMW", model: "X5", year: 2020, selling_price: 390000, body_type: "SUV", colour: "Black", seats: 7, horsepower: 340, transmission: "Auto", created_at: "2026-11-10" },
  { id: "h1", brand: "Honda", model: "City", year: 2020, selling_price: 70000, body_type: "Sedan", colour: "White", seats: 5, horsepower: 120, transmission: "Auto", created_at: "2026-11-11" },
  { id: "g1", brand: "Perodua", model: "Alza", year: 2020, selling_price: 62000, body_type: "MPV", colour: "Grey", seats: null, horsepower: null, transmission: "Auto", created_at: "2026-10-20" },
  { id: "c1", brand: "Honda", model: "Civic", variant: "Type R", year: 2025, selling_price: 266000, body_type: "Hatchback", colour: "Red", seats: 4, horsepower: 315, engine_cc: 1996, transmission: "Manual", created_at: "2026-11-20" },
  { id: "v1", brand: "Toyota", model: "Vellfire", variant: "2.5 ZG", year: 2019, selling_price: 230000, body_type: "MPV", colour: "Black", seats: 8, horsepower: 180, engine_cc: 2494, transmission: "Auto", created_at: "2026-11-21" },
  { id: "x1", brand: "Proton", model: "X50", variant: "Flagship", year: 2022, selling_price: 98000, body_type: "SUV", colour: "White", seats: 5, horsepower: 177, engine_cc: 1477, fuel_type: "Petrol", transmission: "Auto", created_at: "2026-11-22" },
  { id: "p1", brand: "Toyota", model: "Prius", variant: "1.8 Hybrid", year: 2017, selling_price: 55000, body_type: "Hatchback", colour: "Silver", seats: 5, horsepower: 121, engine_cc: 1798, fuel_type: "Hybrid", transmission: "Auto", created_at: "2026-11-23" },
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
assert.deepEqual(r.result.matches.map((x) => x.id).sort(), ["a1", "a2", "b1", "v1"]);
r = think("black", r.memory, ctx);
assert.equal(r.intent, "results");
assert.deepEqual(r.result.matches.map((x) => x.id).sort(), ["a2", "b1", "v1"], "black 7 seaters: remembered the seats");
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
assert.deepEqual(r.result.matches.map((x) => x.id).sort(), ["c1", "h1"], "reset + a new search in one message");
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


// ── ASK-3: understanding a sentence ─────────────────────────────────────
const ids = (r) => r.result.matches.map((x) => x.id).sort();
// The owner's screenshot: a Civic search, then a new request for 8 people.
let civic = think("honda civic type r", EMPTY_MEMORY, ctx);
assert.deepEqual(ids(civic), ["c1"]);
r = think("I need a car for my family, we're a total of 8 people, needs something big enough for that", civic.memory, ctx);
assert.deepEqual(ids(r), ["v1"], "8 seats, the Civic forgotten");
assert.ok(!r.memory.constraints.some((c) => c.kind === "model"), "a new request drops the old model");
assert.ok(!r.memory.constraints.some((c) => c.kind === "term"), "no filler word (were, total, enough) is searched");
assert.ok(r.notes.some((n) => n.key === "people" && n.n === 8));
assert.ok(r.notes.some((n) => n.key === "newSearch"));

// Head counts said many ways
const seatsOf = (t) => (think(t, EMPTY_MEMORY, ctx).memory.constraints.find((c) => c.kind === "seats") || {}).min;
assert.equal(seatsOf("8 of us"), 8);
assert.equal(seatsOf("we are 6 people"), 6);
assert.equal(seatsOf("seramai 7 orang"), 7);
assert.equal(seatsOf("there are 7 in my family"), 7);
assert.equal(seatsOf("family of seven"), 7);
assert.equal(seatsOf("me, my wife and 3 kids"), 5);
assert.equal(seatsOf("my wife, my parents and our 2 kids"), 6, "the speaker counts too");
assert.equal(seatsOf("saya, isteri dan 4 anak"), 6);
r = think("me my wife and 5 kids", EMPTY_MEMORY, ctx);
assert.ok(r.notes.some((n) => n.key === "counted" && n.n === 7));

// Follow-ups narrow; a new request replaces
r = think("I want an MPV", EMPTY_MEMORY, ctx);
r = think("black", r.memory, ctx);
assert.deepEqual(ids(r), ["a2", "v1"], "a colour narrows");
r = think("do you have one in white", r.memory, ctx);
assert.ok(r.memory.constraints.some((c) => c.kind === "body"), "a colour question keeps the MPV");
r = think("show me a honda", think("7 seater", EMPTY_MEMORY, ctx).memory, ctx);
assert.ok(!r.memory.constraints.some((c) => c.kind === "seats"), "a new request starts again");
// A follow-up that fits nothing with the old filters but works alone: restart, and say so
r = think("sedan", think("7 seater", EMPTY_MEMORY, ctx).memory, ctx);
assert.deepEqual(ids(r), ["h1"], "no sedan seats 7: the buyer moved on");
assert.ok(r.notes.some((n) => n.key === "restarted"));

// Typos
r = think("alpard", EMPTY_MEMORY, ctx);
assert.deepEqual(ids(r), ["a1", "a2"], "alpard -> Alphard");
assert.ok(r.notes.some((n) => n.key === "fixed"));
assert.deepEqual(ids(think("hodna civic", EMPTY_MEMORY, ctx)), ["c1"], "a swapped pair of letters");
assert.deepEqual(ids(think("blakc 7 seater", EMPTY_MEMORY, ctx)), ["a2", "b1", "v1"]);
assert.equal(think("we were looking", EMPTY_MEMORY, ctx).intent, "unclear", "plain words are never 'fixed' into car words");

// Not / no / except
r = think("7 seater not black", EMPTY_MEMORY, ctx);
assert.deepEqual(ids(r), ["a1"]);
r = think("mpv but no toyota", EMPTY_MEMORY, ctx);
assert.deepEqual(ids(r), ["g1"], "the only MPV that is not a Toyota");
r = think("suv bukan proton", EMPTY_MEMORY, ctx);
assert.deepEqual(ids(r), ["b1"]);
r = think("not manual", EMPTY_MEMORY, ctx);
assert.ok(!ids(r).includes("c1"));

// Brand families and what the car is for
assert.deepEqual(ids(think("continental 7 seater", EMPTY_MEMORY, ctx)), ["b1"]);
assert.deepEqual(ids(think("kereta tempatan", EMPTY_MEMORY, ctx)), ["g1", "x1"]);
assert.ok(ids(think("fuel efficient car", EMPTY_MEMORY, ctx)).includes("p1"));
assert.ok(!ids(think("fuel efficient car", EMPTY_MEMORY, ctx)).includes("a1"));
assert.ok(ids(think("something sporty", EMPTY_MEMORY, ctx)).includes("c1"));
assert.ok(!ids(think("something big", EMPTY_MEMORY, ctx)).includes("h1"), "a sedan is not big");
assert.ok(ids(think("off road", EMPTY_MEMORY, ctx)).every((id) => ["b1", "x1"].includes(id)));

// "cheaper", "newer" mean: than what was just shown
r = think("7 seater", EMPTY_MEMORY, ctx);
r = think("anything cheaper?", r.memory, ctx);
assert.deepEqual(ids(r), ["v1"], "cheaper than the typical 7 seater shown");
r = think("mpv", EMPTY_MEMORY, ctx);
r = think("cheaper", r.memory, ctx);
assert.deepEqual(ids(r), ["g1"]);
assert.ok(r.memory.constraints.some((c) => c.kind === "price" && c.max <= 229000), "under the cheapest MPV shown");
r = think("newer", think("alphard", EMPTY_MEMORY, ctx).memory, ctx);
assert.deepEqual(ids(r), ["a1"]);

// Questions that are not a search
assert.equal(think("can I trade in my old car", EMPTY_MEMORY, ctx).faq, "tradein");
assert.equal(think("boleh test drive?", EMPTY_MEMORY, ctx).intent, "faq");
assert.equal(think("are you a bot?", EMPTY_MEMORY, ctx).faq, "bot");
assert.equal(think("can I get a loan", EMPTY_MEMORY, ctx).faq, "loan");
r = think("alphard, can I get a loan", EMPTY_MEMORY, ctx);
assert.equal(r.intent, "results", "a question riding on a search still searches");
assert.ok(r.notes.some((n) => n.key === "faq" && n.faq === "loan"));

// Shorthand
assert.deepEqual(ids(think("nk kete 7 org bwh 250k", EMPTY_MEMORY, ctx)), ["a2", "v1"]);
assert.equal(seatsOf("8ppl"), 8);
assert.equal(seatsOf("7org"), 7);
assert.equal(seatsOf("first car for my daughter"), undefined, "2 people is not a seat filter");
r = think("hello! can i trade in my old myvi?", EMPTY_MEMORY, ctx);
assert.equal(r.intent, "faq", "their old car is not a search");
r = think("honda civic", EMPTY_MEMORY, ctx);
assert.ok(!r.memory.constraints.some((c) => c.kind === "brand"), "no second Honda filter beside the Civic");
r = think("i want an suv but not a chinese brand", EMPTY_MEMORY, ctx);
assert.equal(r.memory.constraints.find((c) => c.not).group, "chinese");

assert.equal(think("mpv yang tak mahal", EMPTY_MEMORY, ctx).memory.sort, "price_asc", "tak mahal = cheap");
assert.equal(think("mpv not too expensive", EMPTY_MEMORY, ctx).memory.sort, "price_asc");

console.log("askBot tests passed");
