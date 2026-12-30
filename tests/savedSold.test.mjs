// SAVED-SOLD: which cars the "your saved car was sold" email suggests, and what it says.
//   npm run test:savedsold
import assert from 'node:assert/strict';
import { buildEmail, pickSimilar } from '../supabase/functions/notify-saved-sold/email.js';

const car = (id, extra) => ({
  id, slug: id, brand: 'Honda', model: 'City', year: 2020, selling_price: 60000,
  body_type: 'Sedan', status: 'available', is_model_card: false, images: [], ...extra,
});
const sold = car('sold', { status: 'sold' });

const picked = pickSimilar([sold], [
  car('near-sedan', { brand: 'Toyota', model: 'Vios', selling_price: 61000 }),
  car('far-sedan', { brand: 'Toyota', model: 'Camry', selling_price: 140000 }),
  car('same-model', { selling_price: 75000 }),
  car('suv', { brand: 'Toyota', model: 'Rush', body_type: 'SUV' }),
  car('catalogue', { is_model_card: true }),
  car('reserved', { status: 'reserved' }),
  car('already-saved'),
  sold,
], ['already-saved']).map((c) => c.id);
assert.deepEqual(picked, ['same-model', 'near-sedan']);
assert.equal(pickSimilar([sold], Array.from({ length: 9 }, (_, i) => car(`c${i}`))).length, 3);
// Hidden price: still matches on brand and model, never on body type alone.
assert.deepEqual(pickSimilar([car('s', { selling_price: null })], [
  car('m'), car('b', { model: 'Civic' }),
]).map((c) => c.id), ['m']);

const unsubscribeUrl = 'https://drevo.my/unsubscribe?kind=saved&t=abc';
const one = buildEmail({ soldCars: [sold], similar: [car('x', { selling_price: null, brand: '<b>' })], unsubscribeUrl });
assert.equal(one.subject, 'Your saved 2020 Honda City was sold');
assert.ok(one.html.includes('Here is a similar car still for sale.'));
assert.ok(one.html.includes('unsubscribe?kind=saved&amp;t=abc'));
assert.ok(one.html.includes('&lt;b&gt;') && !one.html.includes('<b>'));
assert.ok(!/null|undefined|NaN/.test(one.html));
assert.ok(Buffer.byteLength(one.html) < 100 * 1024);

const two = buildEmail({ soldCars: [sold, car('y', { model: 'Jazz' })], similar: [], unsubscribeUrl });
assert.equal(two.subject, '2 cars you saved were sold');
assert.ok(two.html.includes('have been sold.') && !two.html.includes('similar'));

console.log('savedSold: all checks passed');
