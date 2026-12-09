import assert from "node:assert/strict";
import { renewPlans, renewedUntil } from "../src/utils/renewPlans.js";

const by = (list) => Object.fromEntries(list.map((p) => [p.months, p]));

// Founding open (today: 4 of 10 taken).
let p = by(renewPlans({ spotsLeft: 6 }));
assert.deepEqual([p[1].pay, p[6].pay, p[12].pay], [35, 210, 390]);
assert.deepEqual([p[1].standard, p[6].standard, p[12].standard], [49, 294, 588]);
assert.deepEqual([p[1].save, p[6].save, p[12].save], [14, 84, 198]);
assert.equal(p[12].perMonth, 32.5);
assert.equal(p[1].founding, true);

// Count unknown = founding still open.
assert.equal(by(renewPlans({}))[6].pay, 210);

// Spots gone, new seller: standard prices, 1 month saves nothing.
p = by(renewPlans({ spotsLeft: 0 }));
assert.deepEqual([p[1].pay, p[6].pay, p[12].pay], [49, 264, 490]);
assert.deepEqual([p[1].save, p[6].save, p[12].save], [0, 30, 98]);

// Spots gone, but this seller already paid once: keeps the founder price.
assert.equal(by(renewPlans({ spotsLeft: 0, founder: true }))[1].pay, 35);

// Renewing adds to the current end date.
assert.equal(renewedUntil("2026-12-11T15:59:59Z", 6).toISOString().slice(0, 10), "2027-06-11");

console.log("renewPlans: all tests passed");
