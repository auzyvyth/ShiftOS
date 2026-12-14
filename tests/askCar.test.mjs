import assert from "node:assert/strict";
import { parseAsk, runAsk, buildVocab, indexRow, priceForMonthly, testRow, PASS, FAIL, UNKNOWN } from "../src/utils/askCar.js";

const stock = [
  { id: "a1", brand: "Toyota", model: "Alphard", variant: "2.5 SC", year: 2019, selling_price: 280000, mileage: 45000, transmission: "Auto", fuel_type: "Petrol", body_type: "MPV", state: "Selangor", colour: "Pearl White", engine_cc: 2494, seats: 7, horsepower: 182, condition: "recon", previous_owners: 1, is_hot_deal: false, created_at: "2026-11-01" },
  { id: "a2", brand: "Toyota", model: "ALPHARD 2.5L", variant: "", year: 2018, selling_price: 250000, mileage: 60000, transmission: "Auto", fuel_type: "Petrol", body_type: "MPV", state: "Johor", colour: "Black", engine_cc: 2494, seats: 7, horsepower: 182, condition: "recon", previous_owners: null, is_hot_deal: true, created_at: "2026-11-05" },
  { id: "b1", brand: "BMW", model: "X5", variant: "xDrive40i M Sport", year: 2020, selling_price: 390000, mileage: 30000, transmission: "Auto", fuel_type: "Petrol", body_type: "SUV", state: "Kuala Lumpur", colour: "Black", engine_cc: 2998, seats: 7, horsepower: 340, condition: "used", previous_owners: 1, is_hot_deal: false, created_at: "2026-11-10" },
  { id: "b2", brand: "BMW", model: "X5", variant: "xDrive30d", year: 2017, selling_price: 220000, mileage: 90000, transmission: "Auto", fuel_type: "Diesel", body_type: "SUV", state: "Penang", colour: "Blue", engine_cc: 2993, seats: 5, horsepower: 258, condition: "used", previous_owners: 2, is_hot_deal: false, created_at: "2026-10-10" },
  { id: "c1", brand: "Mercedes-Benz", model: "GLE 400", variant: "AMG Line", year: 2019, selling_price: 380000, mileage: 50000, transmission: "Auto", fuel_type: "Petrol", body_type: "SUV", state: "Selangor", colour: "Black", engine_cc: 2999, seats: null, horsepower: null, condition: "used", previous_owners: 1, is_hot_deal: false, created_at: "2026-11-12" },
  { id: "d1", brand: "Honda", model: "Civic", variant: "Type R", year: 2021, selling_price: 330000, mileage: 15000, transmission: "Manual", fuel_type: "Petrol", body_type: "Hatchback", state: "Selangor", colour: "White", engine_cc: 1996, seats: 5, horsepower: 320, condition: "recon", previous_owners: 1, is_hot_deal: false, created_at: "2026-11-15" },
  { id: "d2", brand: "Honda", model: "Civic", variant: "1.5 TC", year: 2018, selling_price: 90000, mileage: 80000, transmission: "Auto", fuel_type: "Petrol", body_type: "Sedan", state: "Perak", colour: "Silver", engine_cc: 1498, seats: null, horsepower: null, condition: "used", previous_owners: 2, is_hot_deal: false, created_at: "2026-09-01" },
  { id: "e1", brand: "Proton", model: "X50", variant: "Flagship", year: 2022, selling_price: 98000, mileage: 25000, transmission: "Auto", fuel_type: "Petrol", body_type: "SUV", state: "Selangor", colour: "Red", engine_cc: 1477, seats: 5, horsepower: 177, condition: "used", previous_owners: 1, is_hot_deal: false, created_at: "2026-11-20" },
  { id: "f1", brand: "Toyota", model: "Alphard", variant: "Hybrid", year: 2021, selling_price: 400000, mileage: 20000, transmission: "Auto", fuel_type: "Hybrid", body_type: "MPV", state: "Selangor", colour: "Black", engine_cc: 2487, seats: 7, horsepower: null, condition: "recon", previous_owners: 1, is_hot_deal: false, created_at: "2026-11-25" },
  { id: "g1", brand: "Perodua", model: "Alza", variant: "1.5 AV", year: 2020, selling_price: 62000, mileage: 70000, transmission: "Auto", fuel_type: "Petrol", body_type: "MPV", state: "Selangor", colour: "Grey", engine_cc: 1496, seats: null, horsepower: null, condition: "used", previous_owners: 1, is_hot_deal: false, created_at: "2026-10-20" },
].map(indexRow);
const vocab = buildVocab(stock);
const P = (t) => parseAsk(t, vocab);
const by = (p, kind) => p.constraints.find((c) => c.kind === kind);
const ids = (rs) => rs.map((r) => r.id).sort();

// ── The owner's own example ─────────────────────────────────────────────
let p = P("family of 7, black, 300hp");
assert.equal(by(p, "seats").min, 7);
assert.deepEqual(by(p, "colour").values, ["Black"]);
assert.equal(by(p, "hp").min, 300);
assert.deepEqual(p.ignored, []);
let r = runAsk(p, stock);
assert.deepEqual(ids(r.matches), ["b1"], "the only black 7 seater with 300+ hp");
assert.deepEqual(ids(r.maybes.map((m) => m.row)), ["c1", "f1"], "black, and the seller has not listed the hp (and for the GLE, the seats)");
assert.deepEqual(r.maybes.find((m) => m.row.id === "f1").missing, ["horsepower"]);
assert.deepEqual(r.maybes.find((m) => m.row.id === "c1").missing.sort(), ["horsepower", "seats"]);
assert.ok(!ids(r.maybes.map((m) => m.row)).includes("a2"), "a known 182hp cannot be 300");

// "family of 7" alone
r = runAsk(P("family of 7"), stock);
assert.deepEqual(ids(r.matches), ["a1", "a2", "b1", "f1"]);
assert.ok(ids(r.maybes.map((m) => m.row)).includes("c1"), "SUV with no seat count: maybe");
assert.ok(ids(r.maybes.map((m) => m.row)).includes("g1"), "MPV with no seat count: maybe");
assert.ok(!ids(r.maybes.map((m) => m.row)).includes("d2"), "a sedan with no seat count is never a 7 seater");

// ── Seats wording ───────────────────────────────────────────────────────
for (const t of ["7 seater", "7-seater", "7 seats", "seven seater", "7 tempat duduk", "for 7 people", "kereta untuk 7 orang", "seats 7", "tujuh seater"]) {
  assert.equal(by(P(t), "seats")?.min, 7, t);
}
assert.equal(by(P("5 seater"), "seats").exact, 5);
assert.equal(by(P("2 seater"), "seats").exact, 2);
assert.equal(by(P("family of 5"), "seats").min, 5);
assert.equal(by(P("family of 12"), "seats"), undefined, "out of range is not a seat count");
assert.equal(P("big family car").family, true);
assert.deepEqual(P("big family car").constraints.map((c) => c.id), ["need:roomy"], "big = a roomy body");

// ── Horsepower ──────────────────────────────────────────────────────────
assert.equal(by(P("300hp"), "hp").min, 300);
assert.equal(by(P("300 hp"), "hp").min, 300);
assert.equal(by(P("300bhp"), "hp").min, 300);
assert.equal(by(P("over 250 hp"), "hp").min, 250);
assert.equal(by(P("under 200hp"), "hp").max, 200);
assert.equal(by(P("320 horsepower"), "hp").min, 320);
assert.equal(by(P("5hp"), "hp"), undefined);

// ── Engine size ─────────────────────────────────────────────────────────
assert.deepEqual([by(P("2.0L"), "cc").min, by(P("2.0L"), "cc").max], [1920, 2060]);
assert.equal(testRow(by(P("2.0 turbo"), "cc"), { engine_cc: 1991 }), PASS);
assert.equal(testRow(by(P("1.5L"), "cc"), { engine_cc: 1598 }), FAIL, "1.6 is not 1.5");
assert.equal(testRow(by(P("1.5"), "cc"), { engine_cc: 1498 }), PASS, "a bare 1.5 is an engine");
assert.ok(by(P("2000cc"), "cc"));
assert.ok(P("2.0t").constraints.some((c) => c.id === "term:turbo"), "1.5t also means turbo");
assert.ok(P("turbo").constraints.some((c) => c.id === "term:turbo"));

// ── Price and monthly ───────────────────────────────────────────────────
assert.equal(by(P("under 100k"), "price").max, 100000);
assert.equal(by(P("below rm80,000"), "price").max, 80000);
assert.equal(by(P("bawah 80 ribu"), "price").max, 80000);
assert.equal(by(P("budget 150k"), "price").max, 150000);
assert.equal(by(P("max rm120k"), "price").max, 120000);
assert.equal(by(P("100k"), "price").max, 100000, "a bare amount is a budget");
assert.equal(by(P("rm 90000"), "price").max, 90000);
assert.deepEqual([by(P("50k - 80k"), "price").min, by(P("50k-80k"), "price").max], [50000, 80000]);
assert.deepEqual([by(P("between 50k and 80k"), "price").min, by(P("between 50k and 80k"), "price").max], [50000, 80000]);
assert.deepEqual([by(P("rm50,000 to rm80,000"), "price").min, by(P("rm50,000 to rm80,000"), "price").max], [50000, 80000]);
assert.equal(by(P("over 200k"), "price").min, 200000);
assert.equal(by(P("1.2 juta"), "price")?.max, 1200000);
assert.equal(by(P("around 100k"), "price").min, 85000);
assert.equal(by(P("around 100k"), "price").max, 115000);
const m1500 = by(P("rm1500 a month"), "price");
assert.equal(m1500.monthly, 1500);
assert.equal(m1500.max, priceForMonthly(1500));
assert.ok(m1500.max > 90000 && m1500.max < 130000, "RM1,500/month on the card loan is roughly a RM110k car, got " + m1500.max);
assert.equal(by(P("monthly 2000"), "price").monthly, 2000);
assert.equal(by(P("instalment under 1k"), "price").monthly, 1000);
assert.equal(by(P("2018 to 2022"), "price"), undefined, "two years are not a price range");
assert.deepEqual([by(P("2018 to 2022"), "year").min, by(P("2018 to 2022"), "year").max], [2018, 2022]);

// ── Year and mileage ────────────────────────────────────────────────────
assert.deepEqual([by(P("2020"), "year").min, by(P("2020"), "year").max], [2020, 2020]);
assert.equal(by(P("2020 onwards"), "year").min, 2020);
assert.equal(by(P("2020+"), "year").min, 2020);
assert.equal(by(P("after 2019"), "year").min, 2020);
assert.equal(by(P("from 2018"), "year").min, 2018);
assert.equal(by(P("before 2015"), "year").max, 2014);
assert.equal(by(P("under 5 years old"), "year").min, new Date().getFullYear() - 5);
assert.equal(by(P("5 years"), "year"), undefined, "a bare '5 years' is not an age filter");
assert.equal(by(P("year 1850"), "year"), undefined);
assert.equal(by(P("perodua myvi ansuran rm600 sebulan"), "price").monthly, 600);
assert.deepEqual(P("lexus lm 350").constraints.filter((c) => c.kind === "term").map((c) => c.value), ["350"], "a badge number is a term; a word no stocked car carries (lm) is not");
assert.deepEqual(P("cheap hatchback for first time driver under 40k").constraints.filter((c) => c.kind === "term"), [], "filler is not a filter");
assert.equal(P("city car under 50k").constraints.some((c) => c.kind === "term"), false);
assert.equal(by(P("under 50000km"), "mileage").max, 50000);
assert.equal(by(P("below 50k km"), "mileage").max, 50000);
assert.equal(by(P("low mileage"), "mileage").max, 50000);
assert.equal(by(P("under 50k km"), "price"), undefined, "km is never a price");
assert.equal(P("lowest mileage").sort, "mileage_asc");

// ── Colour, body, fuel, gearbox, state, condition, owners ──────────────
assert.deepEqual(by(P("hitam"), "colour").values, ["Black"]);
assert.deepEqual(by(P("black or white"), "colour").values, ["Black", "White"]);
assert.deepEqual(by(P("pearl white"), "colour").values, ["White"]);
assert.equal(testRow(by(P("white"), "colour"), { colour: "Pearl White" }), PASS);
assert.equal(testRow(by(P("grey"), "colour"), { colour: "Gunmetal Gray" }), PASS);
assert.equal(testRow(by(P("grey"), "colour"), { colour: "" }), UNKNOWN);
assert.deepEqual(by(P("suv or mpv"), "body").values, ["SUV", "MPV"]);
assert.deepEqual(by(P("pick up"), "body").values, ["Pickup"]);
assert.deepEqual(by(P("hybrid"), "fuel").values, ["Hybrid", "Plug-in hybrid"]);
assert.deepEqual(by(P("mild hybrid"), "fuel").values, ["Hybrid"]);
assert.deepEqual(by(P("phev"), "fuel").values, ["Plug-in hybrid"]);
assert.deepEqual(by(P("EV"), "fuel").values, ["Electric"]);
assert.equal(by(P("diesel"), "fuel").values[0], "Diesel");
assert.equal(by(P("automatik"), "tx").value, "Auto");
assert.equal(by(P("manual"), "tx").value, "Manual");
assert.equal(by(P("in kl"), "state").value, "Kuala Lumpur");
assert.equal(by(P("johor bahru"), "state").value, "Johor");
assert.equal(by(P("pulau pinang"), "state").value, "Penang");
assert.equal(by(P("recon"), "condition").value, "recon");
assert.equal(by(P("second hand"), "condition").value, "used");
assert.equal(by(P("one owner"), "owners").max, 1);
assert.equal(by(P("tangan pertama"), "owners").max, 1);
assert.ok(by(P("hot deals"), "hot"));
assert.equal(P("cheapest").sort, "price_asc");
assert.equal(P("newest").sort, "newest");
assert.equal(P("new car").newHint, true);

// ── Brand + model (vocabulary from the stock) ───────────────────────────
assert.equal(by(P("bmw"), "brand").value, "BMW");
assert.equal(by(P("merc"), "brand").value, "Mercedes-Benz");
assert.equal(by(P("vw"), "brand").value, "Volkswagen");
assert.equal(by(P("alphard"), "model").model, "Alphard");
assert.deepEqual(ids(runAsk(P("alphard"), stock).matches), ["a1", "a2", "f1"], "'ALPHARD 2.5L' and 'Alphard' are one model");
assert.equal(by(P("x50"), "model").brand, "Proton");
assert.equal(by(P("honda city car"), "model"), undefined, "city car is not a Honda City");
assert.equal(by(P("honda city car"), "brand").value, "Honda");

// ── Mixed sentences, Malay and English ──────────────────────────────────
r = runAsk(P("kereta MPV bawah 300k hitam automatik"), stock);
assert.deepEqual(ids(r.matches), ["a2"], "black automatic MPV under 300k");
r = runAsk(P("SUV hybrid under 100k"), stock);
assert.equal(r.matches.length + r.maybes.length, 0, "nothing matches: say so");
assert.ok(r.relax.find((x) => x.id === "price").count >= 0);
r = runAsk(P("honda civic 2021 type r"), stock);
assert.deepEqual(ids(r.matches), ["d1"], "model + year + a variant word");
r = runAsk(P("proton x50 under 100k selangor"), stock);
assert.deepEqual(ids(r.matches), ["e1"]);
r = runAsk(P("cheapest 7 seater"), stock);
assert.deepEqual(r.matches.map((x) => x.id), ["a2", "a1", "b1", "f1"], "cheapest first among sure matches");
r = runAsk(P("family car"), stock);
assert.equal(r.matches.length, stock.length, "'family car' filters nothing out");
assert.ok(["a1", "a2", "b1", "f1", "g1"].includes(r.matches[0].id), "but roomy cars come first");

// ── Relax ("try without") ───────────────────────────────────────────────
p = P("black 7 seater 400hp");
r = runAsk(p, stock);
assert.equal(r.matches.length, 0);
const rx = Object.fromEntries(r.relax.map((x) => [x.id, x.count]));
assert.ok(rx.hp >= 3, "without the hp: the black 7 seaters come back (" + rx.hp + ")");
assert.ok(rx.colour >= 1);
r = runAsk(p, stock, { skip: ["hp"] });
assert.ok(r.matches.length >= 3);

// ── Text terms: lean index first, database ids second ───────────────────
p = P("alphard sunroof");
assert.ok(p.constraints.some((c) => c.id === "term:sunroof"));
r = runAsk(p, stock);
assert.equal(r.matches.length, 0, "no id list loaded yet: not a match");
r = runAsk(p, stock, { termIds: new Map([["sunroof", new Set(["a1"])]]) });
assert.deepEqual(ids(r.matches), ["a1"]);
r = runAsk(p, stock, { termIds: new Map([["sunroof", new Set()]]) });
assert.deepEqual(ids(r.matches), ["a1", "a2", "f1"], "nobody mentions sunroof: all Alphards, and it says so");
assert.deepEqual(r.dropped, ["sunroof"]);
r = runAsk(P("majestic family car"), stock, { termIds: new Map([["majestic", new Set()]]) });
assert.deepEqual(r.dropped, [], "a word no listed car carries is not even searched");
assert.ok(P("majestic family car").ignored.includes("majestic"));
assert.equal(r.matches.length, stock.length);
r = runAsk(P("type r"), stock);
assert.deepEqual(ids(r.matches), ["d1"], "a variant phrase is a term");

// ── Safety ──────────────────────────────────────────────────────────────
p = P("%'; drop table cars; -- <script>alert(1)</script> toyota");
assert.ok(by(p, "brand"));
assert.ok(p.constraints.every((c) => c.kind !== "term" || /^[a-z0-9][a-z0-9+\- ]*$/.test(c.value)), "a term is letters and digits only");
assert.ok(p.constraints.filter((c) => c.kind === "term").length <= 3, "at most 3 terms");
assert.equal(P("x".repeat(5000)).text.length, 200, "input is cut");
assert.deepEqual(P("").constraints, []);
assert.deepEqual(P("   ").ignored, []);
assert.doesNotThrow(() => runAsk(P(null), stock));
assert.doesNotThrow(() => runAsk(P("7 seater black"), []));
const emoji = P("🚗 7 seater 🔥");
assert.equal(by(emoji, "seats").min, 7);

// ── Speed: the whole stock, a long sentence ─────────────────────────────
const big = Array.from({ length: 2000 }, (_, i) => ({ ...stock[i % stock.length], id: "x" + i }));
const t0 = performance.now();
runAsk(P("family of 7 black 300hp automatic under 500k selangor 2018 onwards"), big);
assert.ok(performance.now() - t0 < 300, "2,000 cars in well under a second");

console.log("askCar tests passed");
