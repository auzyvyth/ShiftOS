// Run: npm run test:listingcap. The "Add car" lock must agree with the database cap triggers.
import { listingCapState, effectiveListingCap, countsTowardCap } from '../src/utils/listingCap.js';

const NOW = Date.parse('2026-12-14T00:00:00Z');
const lite = { role: 'salesman', plan: 'salesman_lite', dealer_id: null };
const paid = { role: 'salesman', plan: 'salesman_full', dealer_id: null, payment_status: 'received' };
const lapsed = { role: 'salesman', plan: 'salesman_full', dealer_id: null, payment_status: 'pending', plan_expires_at: '2026-12-01' };
const trial = { role: 'salesman', plan: 'salesman_full', dealer_id: null, plan_expires_at: '2026-12-30' };
const cars = (n, status = 'available') => Array.from({ length: n }, () => ({ status }));

const cases = [
  ['lite cap is 10', effectiveListingCap(lite, NOW), 10],
  ['paid premium cap is 30', effectiveListingCap(paid, NOW), 30],
  ['lapsed premium falls to the lite cap', effectiveListingCap(lapsed, NOW), 10],
  ['premium still inside its paid time keeps 30', effectiveListingCap(trial, NOW), 30],
  ['no profile = no limit known', effectiveListingCap(null, NOW), null],
  ['9 live cars on lite: open', listingCapState(lite, cars(9), NOW).full, false],
  ['10 live cars on lite: full', listingCapState(lite, cars(10), NOW).full, true],
  ['sold / archived / hidden / private take no place', listingCapState(lite, [...cars(9), ...cars(3, 'sold'), ...cars(2, 'archived'), ...cars(2, 'unpublished'), ...cars(1, 'private')], NOW).full, false],
  ['a car waiting for review takes a place', listingCapState(lite, [...cars(9), ...cars(1, 'pending_approval')], NOW).full, true],
  ['a draft takes a place (the DB counts it)', countsTowardCap({ status: 'draft' }), true],
  ['a new-car price card never counts', countsTowardCap({ status: 'available', new_car_model_id: 'x' }), false],
  ['used count is reported', listingCapState(lite, cars(4), NOW).used, 4],
];
let pass = 0; const fails = [];
for (const [label, got, want] of cases) (got === want ? pass++ : fails.push(`${label}: got ${got}, want ${want}`));
console.log(`listingCap: ${pass} passed, ${fails.length} failed`);
if (fails.length) { fails.forEach((f) => console.log('  ' + f)); process.exit(1); }
