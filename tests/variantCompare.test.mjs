// Live variant comparison: utils/variantCompare.js, data/protonEquipment.js (Proton brochures)
// and utils/variantSpecs.js (every other brand, from the saved spec lists).
import assert from 'node:assert/strict';
import { buildSheet, shortName, columnNames } from '../src/utils/variantCompare.js';
import { PROTON_EQUIPMENT } from '../src/data/protonEquipment.js';

const v = (variant, price, extra = {}) => ({ model_id: `id-${variant}`, variant, price, specs: {}, ...extra });
const proton = (model) => ({ brand: 'Proton', model });

// Every list is complete: one value per variant, both labels, no empty value.
for (const [model, m] of Object.entries(PROTON_EQUIPMENT)) {
  assert.ok(m.source.startsWith('https://'), `${model}: source`);
  for (const [group, en, ms, values] of m.rows) {
    assert.ok(group && en && ms, `${model}: labels for ${en}`);
    assert.equal(values.length, m.variants.length, `${model}: ${en}`);
    for (const x of values) assert.ok(typeof x === 'boolean' || (typeof x === 'string' && x) || (x.en && x.ms), `${model}: ${en}`);
  }
  assert.equal(new Set(m.rows.map((r) => r[1])).size, m.rows.length, `${model}: a row is listed twice`);
}

// No list, no comparison: nothing saved, one variant, unknown Proton models, names that match nothing.
assert.equal(buildSheet({ brand: 'Honda', model: 'City' }, [v('S', 84900), v('V', 99900)]), null);
assert.equal(buildSheet({ brand: 'Perodua', model: 'Axia' }, [v('G', 38600)]), null);
assert.equal(buildSheet(proton('Persona'), [v('1.6 Standard', 47800), v('1.6 Premium', 58300)]), null);
assert.equal(buildSheet(proton('Saga'), [v('Unknown', 1), v('Other', 2)]), null);
assert.equal(buildSheet(proton('X50'), []), null);

// S70: the two on sale plus the three brochure turbos, cheapest first, turbos marked unconfirmed.
const s70 = buildSheet(proton('S70'), [v('1.5 Prime', 62800), v('1.5 Lite', 59800)]);
assert.deepEqual(s70.cols.map((c) => c.name), ['Lite', 'Prime', 'Premium', 'Flagship', 'Flagship X']);
assert.deepEqual(s70.cols.map((c) => c.confirmed), [true, true, false, false, false]);
assert.deepEqual(s70.cols.map((c) => c.price), [59800, 62800, 79800, 89800, 94800]);
const row = (sheet, en) => sheet.rows.find((r) => r.en === en);
assert.deepEqual(row(s70, 'Apple CarPlay and Android Auto').values, [true, true, false, true, true]);
assert.equal(row(s70, 'Apple CarPlay and Android Auto').differs, true);
assert.equal(row(s70, 'Cruise control').differs, false);

// A variant the brochure does not cover is left out and named.
const x50 = buildSheet(proton('x50'), [v('1.5TD Executive', 89800), v('1.5TD Premium', 101800), v('1.5TD Flagship', 113300), v('1.5TD Sport Edition', 115299)]);
assert.equal(x50.cols.length, 3);
assert.deepEqual(x50.missing, ['1.5TD Sport Edition']);

// A variant Drevo does not price is not shown; values stay with their own column.
const x90 = buildSheet(proton('X90'), [v('1.5TD Prime X', 122800), v('1.5TD Lite', 106800)]);
assert.deepEqual(x90.cols.map((c) => c.name), ['Lite', 'Prime X']);
assert.deepEqual(row(x90, 'Dashcam recorder').values, [false, true]);

// Saga names in the database carry the engine size.
assert.equal(buildSheet(proton('Saga'), [v('1.5 Standard', 38990), v('1.5 Premium', 49990)]).cols.length, 2);
assert.equal(shortName('1.5TD Premium Plus'), 'Premium Plus');

// ---- Other brands: saved spec lists are highlights, so nothing is ever claimed as missing. ----
const car = (brand, model) => ({ brand, model });
const s = (safety, features, more = {}) => ({ specs: { safety, features, ...more } });
const alza = buildSheet(car('Perodua', 'Alza'), [
  v('1.5 AV', 75500, s(['Blind spot monitor'], ['LED headlamps', '9-inch touchscreen'], { seats: 7, wheels: '16-inch' })),
  v('1.5 X', 62500, s(['ABS', 'Hill start assist'], ['LED headlamps', 'Fog lamps'], { seats: 7 })),
]);
assert.deepEqual(alza.cols.map((c) => c.name), ['X', 'AV']);
assert.equal(alza.kind, 'specs');
assert.equal(alza.listed, true);
assert.deepEqual(row(alza, 'Blind spot monitor').values, [null, true]);
assert.deepEqual(row(alza, 'Screen').values, [null, '9"']);
assert.equal(row(alza, 'Headlamps').differs, false);
// Listed on the cheaper one only = a gap in the list, never shown as taken away.
assert.equal(row(alza, 'Fog lamps'), undefined);
assert.equal(row(alza, 'ABS'), undefined);
// A figure needs every variant to state it.
assert.equal(row(alza, 'Wheels'), undefined);
assert.deepEqual(row(alza, 'Seats').values, ['7', '7']);
for (const r of alza.rows) assert.ok(r.values.every((x) => x !== false), `no cross: ${r.en}`);

// "Everything on the X, plus" brings X's lines along.
const m6 = buildSheet(car('BYD', 'M6'), [
  v('Standard Range', 109800, s([], ['Wireless charger', 'V2L (power out)'])),
  v('Extended Range', 123800, s([], ['Everything on the Standard Range, plus', 'Panoramic glass roof'])),
]);
assert.deepEqual(row(m6, 'Power out (V2L)').values, [true, true]);
assert.deepEqual(row(m6, 'Sunroof').values, [null, true]);
// An unknown parent: figures only.
const lost = buildSheet(car('BYD', 'M6'), [
  v('Standard Range', 1, s([], ['V2L'], { power_ps: 163 })),
  v('Extended Range', 2, s([], ['Everything on the Superior, plus', 'Panoramic glass roof'], { power_ps: 204 })),
]);
assert.equal(lost.listed, false);
assert.deepEqual(lost.rows.map((r) => r.en), ['Power']);

// Toyota, Honda, Jaecoo: technical figures only.
const city = buildSheet(car('Honda', 'City'), [v('1.5L V', 91900, s([], [], { power_ps: 121 })), v('1.5L E', 85900, s([], [], { power_ps: 121 }))]);
assert.equal(city.listed, false);
assert.deepEqual(city.cols.map((c) => c.name), ['E', 'V']);
assert.deepEqual(city.rows.map((r) => r.en), ['Power']);

assert.deepEqual(columnNames(['1.0 G Manual', '1.0 G Auto']), ['Manual', 'Auto']);
assert.deepEqual(columnNames(['1.3 G', '1.5 X']), ['1.3 G', '1.5 X']);
assert.deepEqual(columnNames(['1.8 HEV', '1.8 HEV GR Sport']), ['HEV', 'HEV GR Sport']);

console.log('variantCompare: ok');
