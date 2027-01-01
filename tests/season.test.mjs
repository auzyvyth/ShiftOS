import assert from "node:assert/strict";
import { SEASONS, pickSeason } from "../src/config/seasons.js";

// Nothing ticked = the everyday site, on any date.
for (const ticks of [undefined, null, {}, { cny: false, raya: false }, { cny: "true" }]) assert.equal(pickSeason(ticks, "2027-01-20"), null);
// A tick shows its look at once and until its last day.
assert.equal(pickSeason({ cny: true }, "2027-01-01"), "cny");
assert.equal(pickSeason({ cny: true }, "2027-02-07"), "cny");
assert.equal(pickSeason({ cny: true }, "2027-02-08"), null);
assert.equal(pickSeason({ raya: true }, "2027-01-01"), "raya");
assert.equal(pickSeason({ raya: true }, "2027-03-25"), null);
// Both ticked: CNY first, then Hari Raya.
assert.equal(pickSeason({ cny: true, raya: true }, "2027-02-07"), "cny");
assert.equal(pickSeason({ cny: true, raya: true }, "2027-02-08"), "raya");
assert.deepEqual(SEASONS.map((s) => s.key), ["cny", "raya"]);
console.log("season: ok");
