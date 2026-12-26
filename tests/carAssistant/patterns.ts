// The phrasings buyers actually got stuck on (ASK-6, 2026-12-26): each pattern the assistant used to
// misread, kept as a check. Words are retyped, not copied from any buyer.
import { indexRow, buildVocab } from '../../src/utils/askCar.js';
import type { Row } from '../../src/utils/askCar.js';
import { handleMessage, initialState } from '../../src/lib/carAssistant/engine.ts';
import { understand } from '../../src/lib/carAssistant/understand.ts';
import type { Context, ConversationState } from '../../src/lib/carAssistant/types.ts';
import { RAW } from './fixtures.ts';

// The type check runs without node's types, so the few assertions live here.
function ok(v: unknown, why = 'check failed'): asserts v {
  if (!v) throw new Error(why);
}
function equal(got: unknown, want: unknown, why = ''): void {
  ok(JSON.stringify(got) === JSON.stringify(want), `${why} wanted ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
}
const match = (got: string, want: RegExp, why = got): void => ok(want.test(got), why);
const absent = (got: string, not: RegExp, why = got): void => ok(!not.test(got), why);

// New-car model cards beside the used fixtures: one card per model, price is the cheapest variant.
const card = (id: string, brand: string, model: string, price: number, o: Partial<Row> = {}) => ({
  id, brand, model, year: 2026, selling_price: price, mileage: 0, transmission: 'Auto', fuel_type: 'Petrol',
  body_type: 'Sedan', state: 'Selangor', colour: null, engine_cc: 1500, seats: null, horsepower: null,
  condition: null, previous_owners: 1, is_hot_deal: false, created_at: '2026-12-01', is_model_card: true, ...o,
});
const rows: Row[] = [
  ...RAW,
  card('n1', 'Perodua', 'Bezza', 34580, { transmission: 'Manual' }),
  card('n4', 'Perodua', 'Bezza', 34580, { transmission: 'Manual', state: 'Melaka' }),
  card('n2', 'Toyota', 'Yaris Cross', 99900, { body_type: 'SUV' }),
  card('n3', 'Perodua', 'Traz', 76100, { body_type: 'SUV' }),
  // a used kei car: it says MPV, but it is nowhere near an Alphard's size
  card('k1', 'Daihatsu', 'Move Canbus', 40000, { body_type: 'MPV', is_model_card: false, year: 2025 }),
  // two sellers left the body type blank: the other listing of each model says what it is
  card('b1', 'Toyota', 'Vellfire', 45000, { body_type: 'MPV', is_model_card: false }),
  card('b2', 'Toyota', 'Vellfire', 46000, { body_type: null, is_model_card: false }),
  card('b3', 'Mazda', 'MX-5', 47000, { body_type: 'Coupe', is_model_card: false }),
  card('b4', 'Mazda', 'MX-5', 48000, { body_type: null, is_model_card: false }),
].map(indexRow);
const C: Context = { rows, vocab: buildVocab(rows), uiLang: 'en', termIds: new Map() };
const byId = (id: string): Row => rows.find((r) => r.id === id) as Row;

let count = 0;
const read = (msg: string) => understand(msg, initialState('en'), C);
const labels = (msg: string): string => read(msg).constraints.map((c) => c.label).join('; ');
function reads(msg: string, want: RegExp, not?: RegExp): void {
  count++;
  const got = labels(msg);
  match(got, want, `"${msg}" read as "${got}"`);
  if (not) absent(got, not, `"${msg}" read as "${got}"`);
}
function chat(...msgs: string[]) {
  let s: ConversationState = initialState('en');
  let r = handleMessage(msgs[0], s, C);
  for (const m of msgs.slice(1)) { s = r.state; r = handleMessage(m, s, C); }
  count++;
  return { ...r, cars: r.reply.cars.map(byId), text: [r.reply.text, ...(r.reply.lines || [])].join(' ') };
}

// Malay words that the typo fixer used to turn into something else
reads('kereta di Pulau Pinang bawah RM50,000', /Penang/);
reads('myvi atau axia', /Myvi or Perodua Axia/, /luxury/i);
// number words
reads('honda civic bawah seratus ribu', /100,000/);
reads('budget lima puluh ribu', /50,000/);
// formal and short Malay
reads('Adakah terdapat kenderaan pelbagai guna yang berharga di bawah seratus ribu ringgit?', /100,000; MPV/);
reads('nk cri myvi second hand', /used; Perodua Myvi/);
// ranges
reads('kereta tahun 2015 ke bawah', /2015 or older/);
reads('suv 2023 ke atas bawah 200k', /2023 or newer/);
// names typed without the dash, and "in the city" is not a Honda City
reads('hrv bawah 100k', /HR-V/);
reads('proton emas 7', /e\.MAS|Proton/, /gold/);
count++;
absent(labels('good for the city'), /City/);
// every exclusion, every named model
reads('jangan toyota jangan honda suv', /not Toyota, Honda/);
reads('nak pickup hilux atau triton', /Hilux or (Mitsubishi )?Triton/);
// family headcount with "nak ikut"
count++;
equal(read('anak 3, parents pun nak ikut').people, 6);
// "like a X but cheaper" is the same kind of car, not that car
reads('kereta macam alphard tapi murah sikit', /MPV; not Toyota Alphard; up to RM/);
count++;
absent(labels('macam mana nak apply loan'), /not /);

// "raise the budget" keeps the budget in the conversation
let r = chat('suv bawah 100k', 'takpe naikkan bajet sikit');
ok(r.state.constraints.some((c) => c.kind === 'price'), 'budget dropped');

// two named models asked "which has more power": side by side
r = chat('civic dengan vios mana lagi power');
equal(r.decision, 'compare', r.text);

// seller-only terms are never promised
for (const q of ['deposit kosong ada tak', 'loan kedai ada? blacklist boleh?']) {
  r = chat(q);
  match(r.text, /penjual/, `"${q}" -> ${r.text}`);
}

// a brand nobody lists is said by name
r = chat('ferrari');
match(r.text, /No Ferrari is listed/, r.text);

// a model nobody lists: said by name, with that brand's other cars
r = chat('toyota supra');
match(r.text, /No Toyota Supra is listed/, r.text);
ok(r.cars.length && r.cars.every((c) => c.brand === 'Toyota'), r.text);

// sold only as new: the model card answers, with the starting-price line
r = chat('yaris cross');
equal(r.cars.map((c) => c.id), ['n2'], r.text);
match(r.text, /starting price/, r.text);
// used first when a used one fits; "new" puts the card first; "used" keeps cards out
r = chat('perodua bezza');
ok(r.cars.length && r.cars.every((c) => !c.is_model_card), 'used Bezza should come first');
r = chat('new perodua bezza');
equal(r.cars.map((c) => c.model), ['Bezza'], `two sellers, one card: ${r.text}`);
r = chat('new perodua bezza melaka');
equal(r.cars.map((c) => c.id), ['n4'], r.text);
r = chat('used yaris cross');
ok(r.cars.every((c) => !c.is_model_card), 'a card shown to someone asking for used');
// a model card lists one gearbox: asking for automatic is a "maybe", not a no
r = chat('new perodua bezza automatic');
equal(r.decision, 'maybes', r.text);
// a new-only model stands beside a used one
r = chat('myvi atau traz');
ok(r.cars.some((c) => c.id === 'n3') && r.cars.some((c) => c.model === 'Myvi'), r.cars.map((c) => c.model).join());

// "like an Alphard" leaves kei cars out; asking for one by name still finds it
r = chat('kereta macam alphard tapi murah', 'mana-mana');
ok(r.cars.length && r.cars.every((c) => c.id !== 'k1'), `kei car offered as an Alphard: ${r.cars.map((c) => c.model).join()}`);
r = chat('mpv bawah 50k', 'mana-mana');
ok(r.cars.some((c) => c.id === 'k1'), 'a plain MPV search keeps the kei car');
r = chat('kereta macam alphard tapi murah', 'mana-mana', 'daihatsu move canbus');
ok(r.cars.some((c) => c.id === 'k1'), r.text);

// a blank body type is judged by the same model's other listings
r = chat('mpv bawah 50k', 'mana-mana');
ok(r.cars.some((c) => c.id === 'b2'), `blank Vellfire is not offered as an MPV: ${r.text}`);
ok(r.cars.every((c) => c.id !== 'b4'), 'blank MX-5 offered as an MPV');
absent(r.text, /may (also )?fit|mungkin sesuai/);

console.log(`carAssistant patterns: ${count} checks passed`);
