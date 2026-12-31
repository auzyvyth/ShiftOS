import assert from "node:assert/strict";
import { MAX_SLIDES, normalizeHero, todayMY, buildSlides, slideHref, previewHero, previewQuery } from "../src/utils/heroSlides.js";

const variants = [{ id: "v10", variant: "10-Seater", rebate: 17000 }, { id: "v7", variant: "7-Seater", rebate: 98000 }];
const offers = [
  { card_id: "c1", card_slug: "staria-x", slug: "ali", brand: "Hyundai", model: "Staria", rebate: 98000, gifts: ["tint"], until: "2026-12-31", variants },
  { card_id: "c2", card_slug: "x50-x", slug: "mei", brand: "Proton", model: "X50", rebate: 7000, gifts: ["tint", "mats"], until: "2026-12-31", variants: null },
  { card_id: "c3", card_slug: "saga-x", slug: "mei", brand: "Proton", model: "Saga", rebate: 800, gifts: ["fuel"], until: "2027-01-31", variants: null },
];

// Nothing saved = the normal headline, no slides.
assert.deepEqual(normalizeHero(null), { headline: true, slides: [] });
assert.deepEqual(normalizeHero({}), { headline: true, slides: [] });
assert.equal(normalizeHero({ headline: false }).headline, false);
// Junk and repeats are dropped, and the list is capped.
assert.equal(normalizeHero({ slides: [null, { kind: "model" }, { kind: "x", card: "c1" }, { kind: "model", card: "c1" }, { kind: "model", card: "c1" }] }).slides.length, 1);
assert.equal(normalizeHero({ slides: Array.from({ length: 20 }, (_, i) => ({ kind: "model", card: `c${i}` })) }).slides.length, MAX_SLIDES);

// Malaysia's day, not UTC's.
assert.equal(todayMY(new Date("2026-12-31T16:30:00Z")), "2027-01-01");

const hero = normalizeHero({ slides: [{ kind: "model", card: "c1" }, { kind: "brand", seller: "mei", brand: "Proton" }, { kind: "model", card: "gone" }] });
const on31 = buildSlides(hero, offers, "2026-12-31");
assert.equal(on31.length, 2, "a pick with no live offer is left out");
assert.equal(on31[0].rebate, 98000);
assert.equal(on31[1].rows.length, 2);
assert.equal(on31[1].rebate, 7000);
assert.equal(on31[1].oneEndDate, false);
assert.deepEqual(on31[1].gifts, ["tint", "mats", "fuel"]);

// OFFER-NOTE: the 31 Dec offers stay through 7 Jan (with the precaution line), then drop off.
assert.equal(buildSlides(hero, offers, "2027-01-01").length, 2);
const on1 = buildSlides(hero, offers, "2027-01-08");
assert.equal(on1.length, 1);
assert.equal(on1[0].kind, "brand");
assert.equal(on1[0].rows.length, 1);

// The button opens the version the figure belongs to.
assert.equal(slideHref(on31[0]), "/showroom/staria-x?variant=v7");
assert.equal(slideHref(on31[1]), "/s/mei");

// A note shows only while its figure and end date stand.
const noted = (rebate, until) => buildSlides(normalizeHero({ slides: [{ kind: "model", card: "c1", note: "2025 units only", rebate, until }] }), offers, "2026-12-26")[0].note;
assert.equal(noted(98000, "2026-12-31"), "2025 units only");
assert.equal(noted(50000, "2026-12-31"), null);
assert.equal(noted(98000, "2026-11-30"), null);

// Staging preview link: round trip, and never any free text.
assert.equal(previewHero(""), null);
const back = previewHero(previewQuery(hero));
assert.deepEqual(back.slides, hero.slides);
assert.equal(previewHero("?hero=c1&note=hello").slides[0].note, undefined);

console.log("heroSlides: ok");
