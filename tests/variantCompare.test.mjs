// Live variant comparison: utils/variantCompare.js + data/protonEquipment.js.
import assert from 'node:assert/strict';
import { buildSheet, shortName } from '../src/utils/variantCompare.js';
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

// No list, no comparison: other brands, unknown models, names that match nothing.
assert.equal(buildSheet({ brand: 'Honda', model: 'City' }, [v('S', 84900), v('V', 99900)]), null);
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

console.log('variantCompare: ok');
