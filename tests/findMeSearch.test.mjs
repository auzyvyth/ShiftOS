// Find me: one model + variant search box (src/utils/findMeSearch.js).
import assert from 'node:assert/strict';
import { modelOptions, searchModels, optionLabel } from '../src/utils/findMeSearch.js';

const catalogue = [
  { brand: 'Proton', model: 'X50', variant: '1.5T Standard' },
  { brand: 'Proton', model: 'X50', variant: '1.5TGDi Flagship' },
  { brand: 'Proton', model: 'X70', variant: '1.5TGDi Premium X' },
  { brand: 'Proton', model: 'Saga', variant: '1.3 Premium' },
  { brand: 'Perodua', model: 'Myvi', variant: '1.5 AV' },
];
const opts = modelOptions({ condition: 'new', brand: 'Proton', catalogue });

// One row per model first, then every variant, only for the picked brand.
assert.deepEqual(opts.filter((o) => !o.variant).map((o) => o.model), ['X50', 'X70', 'Saga']);
assert.equal(opts.length, 7);

// Empty box: models only.
assert.deepEqual(searchModels(opts, '').map(optionLabel), ['X50', 'X70', 'Saga']);

// "x50 flag" -> the Flagship variant first.
assert.equal(optionLabel(searchModels(opts, 'x50 flag')[0]), 'X50 1.5TGDi Flagship');

// "x50" -> the model row (all variants) beats its variants.
assert.equal(optionLabel(searchModels(opts, 'x50')[0]), 'X50');

// Typo: "flagshp" still finds Flagship.
assert.equal(optionLabel(searchModels(opts, 'flagshp')[0]), 'X50 1.5TGDi Flagship');

// Nothing fits -> empty, so the form offers to keep the typed text.
assert.deepEqual(searchModels(opts, 'civic'), []);

// Used cars: models only, from CAR_DATA.
const used = modelOptions({ condition: 'used', brand: 'Honda', usedModels: ['City', 'Civic', 'CR-V', 'Civic'] });
assert.deepEqual(used.map(optionLabel), ['City', 'Civic', 'CR-V']);
assert.equal(optionLabel(searchModels(used, 'civ')[0]), 'Civic');
assert.equal(optionLabel(searchModels(used, 'crv')[0]), 'CR-V');

console.log('findMeSearch: ok');
