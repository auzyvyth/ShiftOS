// Which real cars an article shows. Run: npm run test:articlecars
import { pickVariedCars, MAX_AGE } from '../src/utils/articleCars.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};

const car = (o) => ({ id: o.model + o.year, slug: `s-${o.model}`, brand: 'Toyota', year: 2024, selling_price: 100000, images: ['a.jpg'], ...o });
const opts = { year: 2026 };

// one car per brand + model, newest kept, order kept
const rows = [car({ model: 'Vellfire', year: 2024 }), car({ model: 'Vellfire', year: 2023 }), car({ model: 'Alphard' }), car({ model: 'Harrier' }), car({ model: 'Yaris' }), car({ model: 'Corolla' })];
is('one per model', pickVariedCars(rows, opts).map((c) => c.model), ['Vellfire', 'Alphard', 'Harrier', 'Yaris']);
is('max 2', pickVariedCars(rows, { ...opts, max: 2 }).map((c) => c.model), ['Vellfire', 'Alphard']);

// same model name under another brand is a different car
is('brand counts', pickVariedCars([car({ model: 'X', brand: 'A' }), car({ model: 'X', brand: 'B' })], opts).length, 2);

// a card with no link, no price or no photo is dropped, never shown half-empty
is('no slug', pickVariedCars([car({ model: 'A', slug: '' })], opts), []);
is('no price', pickVariedCars([car({ model: 'A', selling_price: 0 })], opts), []);
is('null price', pickVariedCars([car({ model: 'A', selling_price: null })], opts), []);
is('no photo', pickVariedCars([car({ model: 'A', images: [] })], opts), []);
is('empty photo strings', pickVariedCars([car({ model: 'A', images: ['', null] })], opts), []);
is('images not an array', pickVariedCars([car({ model: 'A', images: null })], opts), []);

// age cap: a 9 year loan must not run past a car's usual loan age
is('too old', pickVariedCars([car({ model: 'A', year: 2026 - MAX_AGE - 1 })], opts), []);
is('at the cap', pickVariedCars([car({ model: 'A', year: 2026 - MAX_AGE })], opts).length, 1);
is('no year is kept', pickVariedCars([car({ model: 'A', year: null })], opts).length, 1);

// price comes out as a number, photo is the first real one
const one = pickVariedCars([car({ model: 'A', selling_price: '119500', images: ['', 'p.jpg'] })], opts)[0];
is('price number', one.price, 119500);
is('first real photo', one.photo, 'p.jpg');

is('null rows', pickVariedCars(null, opts), []);

console.log(`articleCars: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
