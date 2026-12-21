import assert from "node:assert/strict";
import { bigRebates, lowestPrice, REBATE_CONFIRM_OVER } from "../src/utils/rebateCheck.js";

const staria = [
  { model_id: "a", variant: "2.2D Plus", price: 199888 },
  { model_id: "b", variant: "2.2D", price: 179888 },
];

assert.equal(REBATE_CONFIRM_OVER, 10000);
assert.equal(lowestPrice(staria), 179888);
assert.equal(lowestPrice([]), null);

// The case that started it: RM98,000 on the Staria, same for all, against the lowest price.
assert.deepEqual(bigRebates({ rebate: "98000" }, staria), [{ label: "", amount: 98000, price: 179888, after: 81888, pct: 54 }]);

// RM10,000 exactly does not ask; RM10,001 does.
assert.deepEqual(bigRebates({ rebate: "10000" }, staria), []);
assert.equal(bigRebates({ rebate: 10001 }, staria).length, 1);

// Empty or no rebate: nothing to confirm.
assert.deepEqual(bigRebates({ rebate: "" }, staria), []);
assert.deepEqual(bigRebates({}, staria), []);

// Variants not loaded yet: still asks, with no price.
assert.deepEqual(bigRebates({ rebate: 41000 }, []), [{ label: "", amount: 41000, price: null, after: null, pct: null }]);

// Per variant: only the variants above the line, each against its own price.
assert.deepEqual(bigRebates({ rebate: "98000", vr: { a: 9800, b: 98000 } }, staria),
  [{ label: "2.2D", amount: 98000, price: 179888, after: 81888, pct: 54 }]);
assert.deepEqual(bigRebates({ rebate: "9000", vr: { a: 9000, b: 5000 } }, staria), []);

// A rebate above the price leaves RM0, never a negative price.
assert.equal(bigRebates({ rebate: 99999 }, [{ model_id: "x", variant: "x", price: 50000 }])[0].after, 0);

console.log("rebateCheck: all tests passed");
