// NEWCAR-CMP: new models on /compare and the advisor list. Run: npm run test:newcarcompare
import { warrantyParts, warrantyMonths, specFacts, sortAdvisors, rebateRange, newCarFacts } from '../src/utils/newCarCompare.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};

is('warranty', warrantyParts('5 years / 150,000 km'), { years: 5, km: '150,000' });
is('warranty unlimited', warrantyParts('5 years / unlimited km'), { years: 5, km: 'unlimited' });
is('warranty unknown', warrantyParts(''), null);
is('warranty months', warrantyMonths('5 years / 150,000 km'), 60);

const facts = specFacts({
  airbags: 6, boot_l: 420, safety: ['Autonomous emergency braking', 'Lane departure warning', 'Rear parking sensors', 'Reverse camera'],
  features: ['9-inch touchscreen, wireless Apple CarPlay and Android Auto', 'Keyless entry and push start'],
});
is('facts: has', [facts.airbags, facts.boot, facts.aeb, facts.lane, facts.camera, facts.sensors, facts.keyless], [6, 420, true, true, 'rear', 'rear', true]);
is('facts: screen', facts.screen, { inch: '9', carplay: true });
is('facts: a missing name is unknown, never no', [facts.blind, facts.ps, specFacts(null).aeb], [null, null, null]);
is('sensors front and rear', specFacts({ safety: ['Parking sensors (2 front, 2 rear)'] }).sensors, 'both');

const list = [{ slug: 'a', state: 'Selangor' }, { slug: 'b', state: 'Penang' }, { slug: 'c', state: 'Selangor' }, { slug: 'd', state: 'Penang' }];
const offers = { a: { rebate: 500 }, c: { rebate: 900 }, d: { rebate: 0, gifts: ['tint'] } };
const of = (a) => offers[a.slug] || null;
is('sort: biggest rebate first', sortAdvisors(list, of, '').map((a) => a.slug), ['c', 'a', 'd', 'b']);
is('sort: buyer state first', sortAdvisors(list, of, 'Penang').map((a) => a.slug), ['d', 'b', 'c', 'a']);
is('range', rebateRange(list, of), { min: 500, max: 900 });
is('range: none', rebateRange(list, () => null), null);

const V = '11111111-2222-4333-8444-555555555555';
is('range: per-variant offer without this variant', rebateRange([{ slug: 'x' }], () => ({ rebate: 4000, variants: [{ id: 'other', rebate: 4000 }] }), V), null);

const col = (price, airbags, boot, ps) => ({ price, facts: { airbags, boot, ps } });
is('facts line', newCarFacts([col(38990, 2, 420, 120), col(34580, 2, 508, 67)]), [{ key: 'cheapest', index: 1 }, { key: 'boot', index: 1 }, { key: 'power', index: 0 }]);
is('facts: unknown figure says nothing', newCarFacts([col(1000, null, 1, 1), col(1000, 6, 1, 1)]), []);
is('facts: one car', newCarFacts([col(1, 2, 3, 4)]), []);

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
