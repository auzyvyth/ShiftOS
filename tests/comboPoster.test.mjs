// npm run test:comboposter
import assert from 'node:assert/strict';
import { loanPosterNumbers } from '../src/utils/loanPoster.js';
import { depositFromShare, isModelCard, pricedVariants, slotFromVariant, slotFromCar, slotsFromCars, comboHeader, togglePick, comboNumbers, comboErrorText } from '../src/utils/comboPoster.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

const card = { id: 'L1', brand: 'Proton', model: 'S70 RS', new_car_model_id: 'M', images: ['a.jpg'] };
const vars = [{ model_id: 'v1', variant: '1.5TD Premium', price: 80800 }, { model_id: 'v2', variant: '1.5TD Sportline', price: 84800 }, { model_id: 'v3', variant: 'No price', price: 0 }];

t('deposit share rounds to the nearest RM100 of the price after rebate', () => {
  assert.equal(depositFromShare(10, 80800), 8100);
  assert.equal(depositFromShare(10, 84800 - 3000), 8200);
  assert.equal(depositFromShare(0, 80000), 0);
  assert.equal(depositFromShare(10, 0), 0);
});
t('model cards and priced variants', () => {
  assert.equal(isModelCard(card), true);
  assert.equal(isModelCard({ ...card, new_car_unit: 'U' }), false);
  assert.equal(isModelCard({ id: 'x' }), false);
  assert.deepEqual(pricedVariants(vars).map((v) => v.model_id), ['v1', 'v2']);
  assert.deepEqual(pricedVariants(null), []);
});
t('variant slot key matches the Live rebate key (listing:variant)', () => {
  const s = slotFromVariant(card, vars[0]);
  assert.deepEqual(s, { key: 'L1:v1', listingId: 'L1', variantId: 'v1', name: '1.5TD Premium', price: 80800, photo: 'a.jpg' });
});
t('header: shared model, shared brand, or none', () => {
  const a = { id: 1, brand: 'Proton', model: 'S70', variant: 'Premium', selling_price: 79800 };
  const b = { id: 2, brand: 'proton', model: 's70', variant: 'Flagship', selling_price: 89800 };
  const c = { id: 3, brand: 'Proton', model: 'X50', selling_price: 90000 };
  const d = { id: 4, brand: 'Perodua', model: 'Myvi', year: 2022, selling_price: 52800 };
  assert.equal(comboHeader('cars', [a, b]).shared, 'model');
  assert.deepEqual(slotsFromCars([a, b]).map((s) => s.name), ['Premium', 'Flagship']);
  assert.equal(comboHeader('cars', [a, c]).shared, 'brand');
  assert.deepEqual(slotsFromCars([a, c]).map((s) => s.name), ['S70 Premium', 'X50']);
  assert.equal(comboHeader('cars', [a, d]).shared, 'none');
  assert.deepEqual(slotsFromCars([a, d]).map((s) => s.name), ['Proton S70 Premium', '2022 Perodua Myvi']);
  assert.equal(slotFromCar(d).price, 52800);
  assert.deepEqual(comboHeader('variants', [card]), { brand: 'Proton', title: 'S70 RS', shared: 'model' });
});
t('picks are capped, the locked one stays', () => {
  assert.deepEqual(togglePick(['a', 'b'], 'c', 3), ['a', 'b', 'c']);
  assert.deepEqual(togglePick(['a', 'b', 'c'], 'd', 3, 'a'), ['a', 'c', 'd']);
  assert.deepEqual(togglePick(['a', 'b'], 'a', 3, 'a'), ['a', 'b']);
  assert.deepEqual(togglePick(['a', 'b'], 'b', 3, 'a'), ['a']);
  assert.deepEqual(togglePick(['a', 'b', 'c'], 'd', 2), ['c', 'd']);
});
t('every monthly comes from loanPosterNumbers at the chosen tenure', () => {
  const slots = pricedVariants(vars).map((v) => slotFromVariant(card, v));
  for (const years of [9, 7, 5]) {
    const r = comboNumbers({ slots, depPct: 10, rate: 3.1, basis: 'eir', years, rebates: { 'L1:v2': 3000 } });
    assert.equal(r.ok, true);
    assert.equal(r.years, years);
    const [p, s] = r.items;
    const want = (price, rebate, deposit) => loanPosterNumbers({ price, deposit, rate: 3.1, basis: 'eir', rebate }).rows.find((x) => x.years === years).monthly;
    assert.equal(p.deposit, 8100); assert.equal(p.monthly, want(80800, 0, 8100));
    assert.equal(s.deposit, 8200); assert.equal(s.rebate, 3000); assert.equal(s.monthly, want(84800, 3000, 8200));
  }
});
t('a bigger deposit share lowers every monthly', () => {
  const slots = pricedVariants(vars).map((v) => slotFromVariant(card, v));
  const lo = comboNumbers({ slots, depPct: 10, rate: 3.1 }), hi = comboNumbers({ slots, depPct: 30, rate: 3.1 });
  hi.items.forEach((it, i) => assert.ok(it.monthly < lo.items[i].monthly));
});
t('a price typed by the seller wins over the listing price', () => {
  const slots = pricedVariants(vars).map((v) => slotFromVariant(card, v));
  const r = comboNumbers({ slots, prices: { 'L1:v1': '78,000' }, depPct: 10, rate: 3.1 });
  assert.equal(r.items[0].price, 78000);
});
t('stops instead of guessing', () => {
  const slots = pricedVariants(vars).map((v) => slotFromVariant(card, v));
  assert.equal(comboNumbers({ slots: slots.slice(0, 1), depPct: 10, rate: 3 }).error, 'count');
  assert.equal(comboNumbers({ slots, depPct: 0, rate: 3 }).error, 'deposit');
  const bad = comboNumbers({ slots, depPct: 10, rate: 3, prices: { 'L1:v2': 0 } });
  assert.equal(bad.ok, false); assert.equal(bad.errorAt, 1);
  assert.ok(comboErrorText(bad, slots).includes('1.5TD Sportline'));
  assert.equal(comboNumbers({ slots, depPct: 10, rate: 0 }).ok, false);
  assert.equal(comboNumbers({ slots, depPct: 10, rate: 3, rebates: { 'L1:v1': 90000 } }).ok, false);
});
t('unknown tenure falls back to 9 years; flat basis is kept', () => {
  const slots = pricedVariants(vars).map((v) => slotFromVariant(card, v));
  const r = comboNumbers({ slots, depPct: 10, rate: 2.5, basis: 'flat', years: 4 });
  assert.equal(r.years, 9); assert.equal(r.basis, 'flat');
});
t('no full-loan figure anywhere in the result', () => {
  const slots = pricedVariants(vars).map((v) => slotFromVariant(card, v));
  const r = comboNumbers({ slots, depPct: 10, rate: 3.1 });
  assert.ok(!/full/i.test(JSON.stringify(r)));
  r.items.forEach((it) => assert.ok(it.deposit > 0));
});

console.log(`\n${n} passed`);
