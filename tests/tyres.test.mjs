// SHOOT-1 tyre rules. Mirrors the database check `_tyres_ok` (migration 20261203d). Run: npm run test:tyres
import assert from "node:assert/strict";
import { sizeProblem, normalizeSize, parseDot, ageLabel, cleanTyre, cleanTyres, tyreComplete } from "../src/utils/tyres.js";

// size: every common way to write it becomes one form the database accepts
for (const [raw, want] of [["205/55R16", "205/55R16"], ["205/55 R16", "205/55R16"], ["205/55-16", "205/55R16"], ["205/55zr16", "205/55ZR16"], [" 195/65 r15 ", "195/65R15"], ["265/60R18", "265/60R18"]])
  assert.equal(normalizeSize(raw), want, raw);
for (const bad of ["", "205", "20/55R16", "205/5R16", "205/55R1", "abc", "205/55R16X"]) assert.equal(normalizeSize(bad), null, bad);

// DOT: week 1-53, year 2000..now, not in the future
const now = new Date(Date.UTC(2026, 11, 3)); // 3 Dec 2026
assert.deepEqual({ ...parseDot("2424", now), ageMonths: undefined }, { ok: true, week: 24, year: 2024, code: "2424", ageMonths: undefined });
assert.equal(parseDot("2424", now).ageMonths, 30); // week 24 of 2024 -> June 2024, 30 months before Dec 2026
assert.equal(parseDot("0100", now).year, 2000);
assert.equal(parseDot("5325", now).ok, true);
assert.equal(parseDot("0024", now).ok, false, "week 0");
assert.equal(parseDot("5424", now).ok, false, "week 54");
assert.equal(parseDot("1527", now).ok, false, "future year");
assert.equal(parseDot("242", now).ok, false);
assert.equal(parseDot("24 24", now).ok, true, "a space between the pairs is fine");
assert.equal(parseDot("24x4", now).ok, false, "x is stripped, 244 is three digits");

// cleanTyre / cleanTyres: only what the database accepts survives
assert.deepEqual(cleanTyre({ brand: " Michelin ", size: "205/55 R16", dot: "2424", dotUnreadable: true, extra: 1 }), { brand: "Michelin", size: "205/55R16", dot: "2424" });
assert.deepEqual(cleanTyre({ brand: "Michelin", size: "junk", dot: "9999" }), { brand: "Michelin" });
assert.equal(cleanTyre({ size: "junk" }), null);
assert.equal(cleanTyres({}), null);
assert.equal(cleanTyres(null), null);
assert.deepEqual(cleanTyres({ fl: { brand: "Yokohama", size: "195/65R15", dot: "0120" }, zz: { brand: "x" } }), { fl: { brand: "Yokohama", size: "195/65R15", dot: "0120" } });
assert.equal(cleanTyre({ brand: "x".repeat(60) }).brand.length, 40);

// done = brand + valid size + (valid DOT or "cannot read it")
assert.equal(tyreComplete({ brand: "Michelin", size: "205/55R16", dot: "2424" }), true);
assert.equal(tyreComplete({ brand: "Michelin", size: "205/55R16", dot: "", dotUnreadable: true }), true);
assert.equal(tyreComplete({ brand: "Michelin", size: "205/55R16", dot: "" }), false);
assert.equal(tyreComplete({ brand: "", size: "205/55R16", dot: "2424" }), false);
assert.equal(tyreComplete({ brand: "Michelin", size: "205", dot: "2424" }), false);
assert.equal(tyreComplete(null), false);

assert.equal(ageLabel(30), "2 yrs 6 mo");
assert.equal(ageLabel(12), "1 yr 0 mo");
// typed without the slash still counts; a wrong size says which part is wrong
assert.equal(normalizeSize("2055516"), "205/55R16");
assert.equal(sizeProblem("205/55R16"), null);
assert.equal(sizeProblem("20/55R16"), "width");
assert.equal(sizeProblem("205/5R16"), "profile");
assert.equal(sizeProblem("205/55R1"), "rim");
assert.equal(sizeProblem("205/55X16"), "letters");
console.log("tyres: ok");
