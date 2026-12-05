// Colour rules for a model's palette. Run: npm run test:colours
import { coloursFor, colourExtra, colourKey, swatchFor } from '../src/utils/modelColours.js';
let pass = 0, fail = 0;
const is = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); } };

const B = { brand: 'Honda', model: 'WR-V' };
const rows = [
  { ...B, colour: 'Two-Tone Blazing Red Pearl (Black Roof)', surcharge: 1800, applies_to: ['1.5L RS'], sort_order: 5 },
  { ...B, colour: 'Meteoroid Gray Metallic', surcharge: 0, applies_to: null, sort_order: 1 },
  { ...B, colour: 'Blazing Red Pearl', surcharge: 400, applies_to: ['1.5L V', '1.5L RS'], sort_order: 4 },
  { ...B, colour: 'Platinum White Pearl', surcharge: 400, applies_to: null, sort_order: 3 },
  { ...B, colour: 'Hidden', surcharge: 400, applies_to: null, sort_order: 9, is_active: false },
];
is('RS gets all four, in table order', coloursFor(rows, '1.5L RS').map((r) => r.colour),
  ['Meteoroid Gray Metallic', 'Platinum White Pearl', 'Blazing Red Pearl', 'Two-Tone Blazing Red Pearl (Black Roof)']);
is('E gets no red and no two-tone', coloursFor(rows, '1.5L E').map((r) => r.colour), ['Meteoroid Gray Metallic', 'Platinum White Pearl']);
is('inactive rows are dropped', coloursFor(rows, '1.5L V').some((r) => r.colour === 'Hidden'), false);
is('no rows = no palette', coloursFor([], '1.5L E'), []);
is('not an array = no palette', coloursFor(null, '1.5L E'), []);

const white = rows[3];
is('our extra', colourExtra(white, {}), 400);
is('standard colour is 0', colourExtra(rows[1], undefined), 0);
is('seller typed extra wins', colourExtra(white, { [colourKey(white)]: '1000' }), 1000);
is('seller typed 0 wins (free white)', colourExtra(white, { [colourKey(white)]: 0 }), 0);
is('blank falls back to ours', colourExtra(white, { [colourKey(white)]: '' }), 400);
is('junk falls back to ours', colourExtra(white, { [colourKey(white)]: 'abc' }), 400);
is('capped', colourExtra(white, { [colourKey(white)]: '999999' }), 20000);
is('no row = 0', colourExtra(null, {}), 0);

is('exact hex wins', swatchFor('Platinum White Pearl', '#ffffff'), '#ffffff');
is('white word', swatchFor('Platinum White Pearl'), '#f1f1ee');
is('red word', swatchFor('Blazing Red Pearl'), '#b3131b');
is('unknown name still draws something', typeof swatchFor('Zorp'), 'string');
console.log(`colours: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
