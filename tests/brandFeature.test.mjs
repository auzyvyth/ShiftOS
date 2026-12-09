import assert from "node:assert/strict";
import { brandFeatureCards, featureSpans } from "../src/utils/brandFeature.js";

const row = (brand, model, price, seller, o = {}) => ({ brand, model, selling_price: price, dealer_id: seller, assigned_to: null, images: [`${model}.webp`], ...o });
const rows = [
  row("Proton", "Saga", 38990, "a"), row("Proton", "X50", 86300, "a"), row("Proton", "X50", 86300, "b"), row("Proton", "X50", 86300, "g"),
  row("Perodua", "Myvi", 46500, "c"), row("Perodua", "Axia", 22000, "d", { assigned_to: "e" }),
  row("Honda", "City", 89900, "f"),
  row("BYD", "Atto 3", 0, null), // no seller -> no card
  row("Unknown", "X", 1000, "z"), // not a new-car brand
];
const cards = brandFeatureCards(rows, "https://s.example");

assert.deepEqual(cards.map((c) => c.brand), ["Proton", "Perodua", "Honda"]); // by advisors, then models
assert.equal(cards[0].advisors, 3);
assert.equal(cards[0].models, 2);
assert.equal(cards[0].from, 38990);
assert.equal(cards[1].advisors, 2); // assigned rep "e" counts, not the dealer "d"
assert.equal(cards[1].from, 22000);
assert.ok(cards[0].photo.startsWith("https://s.example/storage/v1/object/public/car-images/"));
assert.equal(cards[0].flip, true);
assert.equal(cards[1].flip, false);
assert.equal(cards.find((c) => c.brand === "BYD"), undefined);

assert.deepEqual(featureSpans(5), [2, 2, 2, 3, 3]);
assert.deepEqual(featureSpans(3), [2, 2, 2]);
assert.deepEqual(featureSpans(4), [2, 2, 2, 6]);
assert.deepEqual(featureSpans(2), [3, 3]);
assert.deepEqual(featureSpans(0), []);
console.log("brandFeature: ok");
