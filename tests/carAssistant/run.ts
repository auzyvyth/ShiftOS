// Tests for the car assistant engine (ASK-4): `npm run test:carassistant`.
// Three parts:
//  1. MESSAGES: 500+ single messages (hand-written + generated from templates), each with what it
//     must be read as: intent, filters, exclusions, wishes, removals, language, topic.
//  2. CONVERSATIONS: whole chats, checking the memory after each turn (corrections, references,
//     "forget Toyota", "something cheaper", questions first, never asking twice).
//  3. SEARCH: every car the assistant shows must pass every hard filter it says it applied, and no
//     excluded brand may ever appear (false positives must be zero).
// It prints accuracy per area and fails below the thresholds at the bottom.
import { understand } from '../../src/lib/carAssistant/understand.ts';
import { handleMessage, handleAction, initialState, termsNeeded } from '../../src/lib/carAssistant/engine.ts';
import { testRow } from '../../src/utils/askCar.js';
import type { Constraint } from '../../src/utils/askCar.js';
import type { ConversationState, Understanding } from '../../src/lib/carAssistant/types.ts';
import { ctx, ROWS, byId } from './fixtures.ts';

declare const process: { exit(code: number): never };
const C = ctx();
type Area = 'intent' | 'entity' | 'negation' | 'context' | 'search' | 'language' | 'knowledge' | 'removal' | 'priority';
const score: Record<Area, { ok: number; all: number }> = {
  intent: { ok: 0, all: 0 }, entity: { ok: 0, all: 0 }, negation: { ok: 0, all: 0 }, context: { ok: 0, all: 0 },
  search: { ok: 0, all: 0 }, language: { ok: 0, all: 0 }, knowledge: { ok: 0, all: 0 }, removal: { ok: 0, all: 0 },
  priority: { ok: 0, all: 0 },
};
const failures: string[] = [];
let messages = 0;
function check(area: Area, ok: boolean, what: string): void {
  score[area].all++;
  if (ok) score[area].ok++; else failures.push(`[${area}] ${what}`);
}

// ── Expectation language ─────────────────────────────────────────────
// 'seats>=7'  'price<=80000'  'brand=Toyota'  'brand!Toyota'  'colour=Black'  'colour!White'
// 'tx=Auto'  'body=SUV'  'fuel=Hybrid'  'model=Civic'  'year>=2018'  'state=Selangor'
// 'p:fuel_economy' (wish)  'p-:space' (does not want)  'rm:price' (removal of a kind)  'rmp:newer'
// 'people:8'  'salary:5000'  'topic:cvt'  'lang:ms'  'cmp:cheaper'  'shift:up'  'none' (no filters)
// 'ref:1' (second car shown)  'pair:0,1'  'bare:8'  'yes' 'no' 'any' 'show' 'more' 'human' 'reset'
const valOf = (c: Constraint): string[] => [c.value, c.model, c.brand, ...(c.values || [])].filter(Boolean).map((x) => String(x).toLowerCase());
function hasConstraint(u: Understanding, spec: string): { ok: boolean; area: Area } {
  const m = spec.match(/^(\w+)(>=|<=|=|!)(.+)$/);
  if (!m) return { ok: false, area: 'entity' };
  const [, kind, op, v] = m;
  const val = v.toLowerCase();
  const cs = u.constraints.filter((c) => c.kind === kind);
  if (op === '!') return { ok: cs.some((c) => c.not && valOf(c).includes(val)), area: 'negation' };
  if (op === '>=') return { ok: cs.some((c) => !c.not && (c.min === Number(v))), area: 'entity' };
  if (op === '<=') return { ok: cs.some((c) => !c.not && c.max === Number(v)), area: 'entity' };
  return { ok: cs.some((c) => !c.not && (valOf(c).includes(val) || c.exact === Number(v))), area: 'entity' };
}

const withResults = (): ConversationState => {
  const s = initialState('en');
  s.results = ['m1', 'm2', 'm3', 'm4', 'm5'];
  s.shown = 4; s.presented = true; s.selectedId = 'm1';
  return s;
};

function expectMsg(msg: string, intent: string | null, specs: string[], opts: { state?: ConversationState } = {}): void {
  messages++;
  const st = opts.state || initialState('en');
  const u = understand(msg, st, C);
  const where = `"${msg}"`;
  if (intent) check('intent', u.intents.some((x) => x.intent === intent), `${where}: wanted ${intent}, got ${u.intents.map((x) => x.intent).join(',')}`);
  for (const sp of specs) {
    if (sp === 'none') { check('entity', u.constraints.length === 0, `${where}: wanted no filters, got ${u.constraints.map((c) => c.label).join('; ')}`); continue; }
    if (sp.startsWith('p:') || sp.startsWith('p-:')) {
      const neg = sp.startsWith('p-:'); const key = sp.slice(neg ? 3 : 2);
      check('priority', u.priorities.some((p) => p.key === key && p.polarity === (neg ? -1 : 1)), `${where}: wanted wish ${sp}, got ${u.priorities.map((p) => `${p.key}${p.polarity}`).join(',')}`);
      continue;
    }
    if (sp.startsWith('nop:')) { const key = sp.slice(4); check('priority', !u.priorities.some((p) => p.key === key), `${where}: did not want wish ${key}`); continue; }
    if (sp.startsWith('rm:')) { check('removal', u.removals.some((r) => r.kind === sp.slice(3)), `${where}: wanted removal ${sp}, got ${JSON.stringify(u.removals)}`); continue; }
    if (sp.startsWith('rmv:')) { const [k, v] = sp.slice(4).split('='); check('removal', u.removals.some((r) => r.kind === k && String(r.value || '').toLowerCase() === v.toLowerCase()), `${where}: wanted removal ${sp}, got ${JSON.stringify(u.removals)}`); continue; }
    if (sp.startsWith('rmp:')) { check('removal', u.removals.some((r) => r.kind === 'priority' && r.priority === sp.slice(4)), `${where}: wanted removal ${sp}`); continue; }
    if (sp.startsWith('people:')) { check('entity', u.people === Number(sp.slice(7)), `${where}: wanted ${sp}, got ${u.people}`); continue; }
    if (sp.startsWith('salary:')) { check('entity', u.salary === Number(sp.slice(7)), `${where}: wanted ${sp}, got ${u.salary}`); continue; }
    if (sp.startsWith('bare:')) { check('entity', u.bareNumber === Number(sp.slice(5)), `${where}: wanted ${sp}, got ${u.bareNumber}`); continue; }
    if (sp.startsWith('topic:')) { check('knowledge', u.topic === sp.slice(6), `${where}: wanted ${sp}, got ${u.topic}`); continue; }
    if (sp === 'notopic') { check('knowledge', u.topic == null, `${where}: wanted no topic, got ${u.topic}`); continue; }
    if (sp.startsWith('lang:')) { check('language', u.lang === sp.slice(5), `${where}: wanted ${sp}, got ${u.lang}`); continue; }
    if (sp.startsWith('cmp:')) { check('entity', u.compare.includes(sp.slice(4) as never), `${where}: wanted ${sp}, got ${u.compare}`); continue; }
    if (sp.startsWith('shift:')) { check('entity', u.budgetShift === sp.slice(6), `${where}: wanted ${sp}, got ${u.budgetShift}`); continue; }
    if (sp.startsWith('ref:')) { const r = u.reference; check('context', !!r && r.type === 'ordinal' && r.index === Number(sp.slice(4)), `${where}: wanted ${sp}, got ${JSON.stringify(r)}`); continue; }
    if (sp === 'noref') { check('context', u.reference == null, `${where}: wanted no reference, got ${JSON.stringify(u.reference)}`); continue; }
    if (sp === 'last') { check('context', u.reference?.type === 'last', `${where}: wanted last`); continue; }
    if (sp === 'pronoun') { check('context', u.reference?.type === 'pronoun', `${where}: wanted pronoun`); continue; }
    if (sp.startsWith('pair:')) { const want = sp.slice(5); check('context', u.reference?.type === 'pair' && u.reference.indices.join(',') === want, `${where}: wanted ${sp}, got ${JSON.stringify(u.reference)}`); continue; }
    if (sp === 'yes' || sp === 'no') { check('intent', u.yesNo === sp, `${where}: wanted ${sp}`); continue; }
    if (sp === 'any') { check('intent', u.answerAny, `${where}: wanted any`); continue; }
    if (sp === 'show') { check('intent', u.showNow, `${where}: wanted show now`); continue; }
    if (sp === 'more') { check('intent', u.more, `${where}: wanted more`); continue; }
    if (sp === 'human') { check('intent', u.human, `${where}: wanted human`); continue; }
    if (sp === 'reset') { check('intent', u.reset, `${where}: wanted reset`); continue; }
    if (sp === 'family') { check('entity', u.family, `${where}: wanted family`); continue; }
    if (sp === 'correction') { check('entity', u.correction, `${where}: wanted correction`); continue; }
    if (sp.startsWith('no-')) {
      const kind = sp.slice(3);
      check(kind === 'brand' ? 'negation' : 'entity', !u.constraints.some((c) => c.kind === kind && !c.not), `${where}: did not want a positive ${kind}, got ${u.constraints.filter((c) => c.kind === kind).map((c) => c.label)}`);
      continue;
    }
    const r = hasConstraint(u, sp);
    check(r.area, r.ok, `${where}: wanted ${sp}, got ${u.constraints.map((c) => `${c.not ? '!' : ''}${c.kind}:${c.label}`).join('; ')}`);
  }
}

// ── 1. Hand-written messages ─────────────────────────────────────────
const M: [string, string | null, string[]][] = [
  // the owner's examples
  ['I need a family car.', 'FAMILY_SEARCH', ['family', 'p:family_use', 'none']],
  ['We have eight people.', 'FAMILY_SEARCH', ['people:8', 'seats>=8']],
  ['Budget is RM40k.', 'BUDGET_SEARCH', ['price<=40000']],
  ['Actually, make it RM50k.', 'MODIFY_SEARCH', ['price<=50000', 'correction']],
  ["Don't want a Toyota.", null, ['brand!Toyota', 'no-brand']],
  ['family of 7, black, 300hp', 'FAMILY_SEARCH', ['seats>=7', 'colour=Black', 'hp>=300']],
  ['There are 7 in my family and we need something that doesn’t drink petrol', 'FAMILY_SEARCH', ['seats>=7', 'p:fuel_economy']],
  ['me, my wife and 3 kids', 'FAMILY_SEARCH', ['people:5', 'seats>=5']],
  ['my parents, my wife and our 2 kids', 'FAMILY_SEARCH', ['people:6', 'seats>=6']],
  ['we are a family of 9', 'FAMILY_SEARCH', ['seats>=9']],
  ['kami 7 orang', 'FAMILY_SEARCH', ['seats>=7', 'lang:ms']],
  ['seramai 8 orang', 'FAMILY_SEARCH', ['seats>=8']],
  ['8ppl', 'FAMILY_SEARCH', ['seats>=8']],
  ['first car for my daughter', null, ['none', 'noref']],
  // negation vs not minding
  ['no toyota or honda', null, ['brand!Toyota', 'brand!Honda', 'no-brand']],
  ['anything but a proton', null, ['brand!Proton', 'no-brand']],
  ['tak nak perodua', null, ['brand!Perodua', 'lang:ms']],
  ['bukan proton', null, ['brand!Proton']],
  ['I would rather not have a nissan', null, ['brand!Nissan', 'no-brand']],
  ['avoid continental brands', null, ['no-brand']],
  ['not white', null, ['colour!White']],
  ['no manual please', null, ['tx!Manual']],
  ['no SUVs', null, ['body!SUV']],
  ['tak nak diesel', null, ['fuel!Diesel']],
  ["I don't mind an older car", 'REMOVE_PREFERENCE', ['rmp:newer', 'none']],
  ['tak kisah kereta lama', 'REMOVE_PREFERENCE', ['rmp:newer']],
  ["I don't mind high mileage", 'REMOVE_PREFERENCE', ['rm:mileage']],
  ["don't care about colour", 'REMOVE_PREFERENCE', ['rm:colour']],
  ['any colour is fine', 'REMOVE_PREFERENCE', ['rm:colour']],
  ['any brand', 'REMOVE_PREFERENCE', ['rm:brand']],
  ['forget toyota', 'REMOVE_PREFERENCE', ['rmv:brand=Toyota']],
  ['forget the budget', 'REMOVE_PREFERENCE', ['rm:price']],
  ['remove the colour', 'REMOVE_PREFERENCE', ['rm:colour']],
  ['lupakan bajet', 'REMOVE_PREFERENCE', ['rm:price']],
  ['buang warna', 'REMOVE_PREFERENCE', ['rm:colour']],
  ["I don't need a manual", 'REMOVE_PREFERENCE', ['rm:tx']],
  // priorities
  ['something that does not drink petrol', 'SEARCH_VEHICLE', ['p:fuel_economy']],
  ['kereta yang tak kuat makan minyak', 'SEARCH_VEHICLE', ['p:fuel_economy', 'lang:ms']],
  ['jimat minyak', 'SEARCH_VEHICLE', ['p:fuel_economy']],
  ['fuel efficient car', 'SEARCH_VEHICLE', ['p:fuel_economy']],
  ['cheap to maintain', 'SEARCH_VEHICLE', ['p:low_maintenance', 'nop:cheap']],
  ['murah nak maintain', 'SEARCH_VEHICLE', ['p:low_maintenance']],
  ['easy to find spare parts', 'SEARCH_VEHICLE', ['p:low_maintenance']],
  ['big enough for my family', 'FAMILY_SEARCH', ['p:space', 'p:family_use']],
  ['something reliable that will not break down', 'SEARCH_VEHICLE', ['p:reliability']],
  ['not too old', 'SEARCH_VEHICLE', ['p:newer', 'none']],
  ['good pickup for overtaking', 'SEARCH_VEHICLE', ['p:performance']],
  ['pickup kuat', 'SEARCH_VEHICLE', ['p:performance']],
  ['small and easy to park', 'SEARCH_VEHICLE', ['p:compact']],
  ['for balik kampung trips', 'SEARCH_VEHICLE', ['p:comfort']],
  ['something for off road camping', 'SEARCH_VEHICLE', ['p:offroad']],
  ['tak nak kereta besar', 'SEARCH_VEHICLE', ['p-:space']],
  ["I don't want a big car", 'SEARCH_VEHICLE', ['p-:space']],
  ['not anything sporty', 'SEARCH_VEHICLE', ['p-:sporty']],
  ['spacious mpv', 'SEARCH_VEHICLE', ['p:space', 'body=MPV']],
  ['not expensive', null, ['p:cheap']],
  ['tak mahal', null, ['p:cheap']],
  // money
  ['under rm80k', 'BUDGET_SEARCH', ['price<=80000']],
  ['rm 1500 a month', 'BUDGET_SEARCH', ['no-brand']],
  ['budget 60k', 'BUDGET_SEARCH', ['price<=60000']],
  ['bawah 50 ribu', 'BUDGET_SEARCH', ['price<=50000']],
  ['between 50k and 80k', 'BUDGET_SEARCH', ['no-brand']],
  ['increase my budget', 'MODIFY_SEARCH', ['shift:up', 'none']],
  ['increase my budget to 70k', 'MODIFY_SEARCH', ['shift:up', 'price<=70000']],
  ['naikkan bajet', 'MODIFY_SEARCH', ['shift:up']],
  ['lower the budget', 'MODIFY_SEARCH', ['shift:down']],
  ['my salary is 5k', 'AFFORDABILITY', ['salary:5000', 'none']],
  ['gaji saya 4500', 'AFFORDABILITY', ['salary:4500']],
  ['i earn rm6000 a month', 'AFFORDABILITY', ['salary:6000']],
  ['can i afford a vellfire', 'AFFORDABILITY', ['model=Vellfire']],
  // relative wishes
  ['something cheaper', 'MODIFY_SEARCH', ['cmp:cheaper']],
  ['lebih murah', 'MODIFY_SEARCH', ['cmp:cheaper']],
  ['newer ones', 'MODIFY_SEARCH', ['cmp:newer']],
  ['less mileage', 'MODIFY_SEARCH', ['cmp:lessKm']],
  ['bigger', 'MODIFY_SEARCH', ['cmp:bigger']],
  ['more power', 'MODIFY_SEARCH', ['cmp:morePower']],
  // brands, models, typos
  ['honda civic', 'SEARCH_VEHICLE', ['model=Civic', 'no-brand']],
  ['hodna civic', 'SEARCH_VEHICLE', ['model=Civic']],
  ['toyta vios', 'SEARCH_VEHICLE', ['model=Vios']],
  ['perodua myvi auto', 'SEARCH_VEHICLE', ['model=Myvi', 'tx=Auto']],
  ['alphard black', 'SEARCH_VEHICLE', ['model=Alphard', 'colour=Black']],
  ['proton x70', 'SEARCH_VEHICLE', ['model=X70']],
  ['japanese mpv', 'SEARCH_VEHICLE', ['body=MPV']],
  ['local brands only', 'SEARCH_VEHICLE', ['brand=Proton']],
  // other filters
  ['automatic sedan', 'SEARCH_VEHICLE', ['tx=Auto', 'body=Sedan']],
  ['hybrid', 'SEARCH_VEHICLE', ['fuel=Hybrid', 'notopic']],
  ['electric car', 'SEARCH_VEHICLE', ['fuel=Electric', 'notopic']],
  ['2018 and above', 'SEARCH_VEHICLE', ['year>=2018']],
  ['in selangor', 'SEARCH_VEHICLE', ['state=Selangor']],
  ['kl', 'SEARCH_VEHICLE', ['state=Kuala Lumpur']],
  ['recon', 'SEARCH_VEHICLE', ['condition=recon', 'notopic']],
  ['low mileage', 'SEARCH_VEHICLE', ['mileage<=50000']],
  ['one owner', 'SEARCH_VEHICLE', ['owners<=1']],
  ['with sunroof', 'SEARCH_VEHICLE', ['term=sunroof']],
  ['without sunroof', null, ['term!sunroof']],
  // knowledge (questions, not searches)
  ['what is a cvt', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:cvt', 'none']],
  ['apa itu cvt', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:cvt', 'lang:ms']],
  ['what does dct mean', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:dct', 'none']],
  ['is a hybrid worth it', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:hybrid', 'none']],
  ['what is the difference between auto and manual', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:automanual']],
  ['what is recon', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:recon', 'none']],
  ['what is ncd', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:ncd']],
  ['explain eir vs flat rate', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:eir']],
  ['how often should i service my car', 'MAINTENANCE_QUERY', ['topic:service']],
  ['bila perlu servis', 'MAINTENANCE_QUERY', ['topic:service']],
  ['what should i check before buying a used car', 'MAINTENANCE_QUERY', ['topic:usedcheck']],
  ['what is puspakom b5', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:puspakom']],
  ['how is road tax calculated', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:roadtax']],
  ['what is a turbo', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:turbo']],
  ['suv vs mpv which is better', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:body']],
  ['what is torque', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:hp']],
  ['can i get a loan', 'AFFORDABILITY', ['topic:loan']],
  ['how much deposit', 'AFFORDABILITY', ['topic:loan']],
  ['can i trade in my old myvi', 'DEALER_CONTACT', ['topic:tradein']],
  ['can i book a test drive', 'DEALER_CONTACT', ['topic:viewing']],
  ['is the price negotiable', 'DEALER_CONTACT', ['topic:nego']],
  ['any warranty', 'DEALER_CONTACT', ['topic:warranty']],
  ['are you a bot', 'GENERAL_GREETING', ['topic:bot']],
  ['where is your showroom', 'DEALER_CONTACT', ['topic:where']],
  // manners and mechanics
  ['hi', 'GENERAL_GREETING', ['none']],
  ['hello there', 'GENERAL_GREETING', ['none']],
  ['assalamualaikum', 'GENERAL_GREETING', ['none']],
  ['selamat pagi', 'GENERAL_GREETING', ['none']],
  ['thanks', 'THANKS', ['none']],
  ['terima kasih', 'THANKS', ['none']],
  ['can i talk to a person', 'DEALER_CONTACT', ['human']],
  ['nak cakap dengan orang', 'DEALER_CONTACT', ['human']],
  ['customer service please', 'DEALER_CONTACT', ['human']],
  ['start over', 'RESET', ['reset']],
  ['mula semula', 'RESET', ['reset']],
  ['show more', 'MORE_RESULTS', ['more']],
  ['other options', 'MORE_RESULTS', ['more']],
  ['ada lagi', 'MORE_RESULTS', ['more']],
  ['just show me', 'SHOW_NOW', ['show']],
  ['tunjuk je', 'SHOW_NOW', ['show']],
  ['yes', 'CONFIRM_YES', ['yes']],
  ['ya betul', 'CONFIRM_YES', ['yes']],
  ['nope', 'CONFIRM_NO', ['no']],
  ['any', null, ['any']],
  ['tak kisah', null, ['any']],
  ['8', null, ['bare:8']],
  ['eight', null, ['bare:8']],
  ['40k', null, ['bare:40000']],
  ['rm 50k je', null, ['bare:50000']],
  // mixed language
  ['nak cari mpv bawah 80k auto', 'SEARCH_VEHICLE', ['body=MPV', 'price<=80000', 'tx=Auto', 'lang:ms']],
  ['saya perlukan kereta 7 seater untuk keluarga', 'FAMILY_SEARCH', ['seats>=7', 'lang:ms']],
  ['ada tak honda city hitam', 'SEARCH_VEHICLE', ['model=City', 'colour=Black', 'lang:ms']],
  ['I want kereta yang jimat minyak', 'SEARCH_VEHICLE', ['p:fuel_economy']],
  ['nak suv tapi bukan proton', 'SEARCH_VEHICLE', ['body=SUV', 'brand!Proton', 'no-brand']],
  ['looking for something under 100k, not a toyota, auto', 'SEARCH_VEHICLE', ['price<=100000', 'brand!Toyota', 'tx=Auto', 'lang:en']],
  ['carikan kereta murah', 'SEARCH_VEHICLE', ['p:cheap', 'lang:ms']],
];
for (const [m, i, e] of M) expectMsg(m, i, e);

// References need cars already shown.
const R: [string, string | null, string[]][] = [
  ['show me the second one', 'VEHICLE_DETAILS', ['ref:1']],
  ['the first one', 'VEHICLE_DETAILS', ['ref:0']],
  ['yang kedua', 'VEHICLE_DETAILS', ['ref:1']],
  ['tell me more about the third', 'VEHICLE_DETAILS', ['ref:2']],
  ['no 2', 'VEHICLE_DETAILS', ['ref:1']],
  ['car number 4', 'VEHICLE_DETAILS', ['ref:3']],
  ['the last one', 'VEHICLE_DETAILS', ['last']],
  ['is it automatic', 'VEHICLE_DETAILS', ['pronoun']],
  ['compare 1 and 2', 'COMPARE_VEHICLES', ['pair:0,1']],
  ['compare the first and third', 'COMPARE_VEHICLES', ['pair:0,2']],
  ['banding 2 dan 3', 'COMPARE_VEHICLES', ['pair:1,2']],
  ['compare the top 3', 'COMPARE_VEHICLES', ['pair:0,1,2']],
  ['contact the seller of the second one', 'DEALER_CONTACT', ['ref:1']],
  ['can i afford the first one', 'AFFORDABILITY', ['ref:0']],
  ['second hand is fine', null, ['noref']],
  ['first time buyer', null, ['noref']],
];
for (const [m, i, e] of R) expectMsg(m, i, e, { state: withResults() });

// ── ASK-6: numbers with commas, and the short "x" Malay people type for "no" ──
// RM1,500 is one number; "x merah" is "not red". (Found 2026-12-10: "Auto sedan, RM1,500 a month" read as "rm1" + RM500.)
for (const [m, i, e] of [
  ['Auto sedan, RM1,500 a month', 'SEARCH_VEHICLE', ['tx=Auto', 'body=Sedan']],
  ['kereta bawah RM150,000', 'BUDGET_SEARCH', ['price<=150000']],
  ['kereta rm 80,000 ke bawah', 'BUDGET_SEARCH', ['price<=80000']],
  ['budget rm1,500 sebulan', 'BUDGET_SEARCH', ['no-brand']],
  ['rm1,500/bln', 'BUDGET_SEARCH', ['no-brand']],
  ['under RM90,000', 'BUDGET_SEARCH', ['price<=90000']],
  ['rm150k', 'BUDGET_SEARCH', ['price<=150000']],
  ['3,4 kids red, 300hp', null, ['colour=Red']],
  ['nak kereta x merah', null, ['colour!Red']],
  ['x nak toyota', null, ['brand!Toyota']],
  ['xnak honda', null, ['brand!Honda']],
  ['xmau hybrid', null, ['fuel!Hybrid']],
  ['nak mpv x diesel', 'SEARCH_VEHICLE', ['body=MPV', 'fuel!Diesel']],
  ['x suka hitam', null, ['colour!Black']],
  ['tak nak putih', null, ['colour!White']],
  ['nak suv tp x mahal', 'SEARCH_VEHICLE', ['body=SUV', 'p:cheap']],
  ['x manual, auto je', null, ['tx!Manual']],
] as [string, string | null, string[]][]) expectMsg(m, i, e);

// ── Generated messages ───────────────────────────────────────────────
const BRANDS = ['Toyota', 'Honda', 'Proton', 'Perodua', 'Nissan', 'BMW', 'Mazda', 'Kia', 'Mitsubishi', 'Hyundai'];
for (const b of BRANDS) {
  const l = b.toLowerCase();
  for (const t of [`looking for a ${l}`, `any ${l} under 100k`, `saya nak ${l}`, `${l} auto`, `do you have ${l}`]) expectMsg(t, 'SEARCH_VEHICLE', [`brand=${b}`]);
  for (const t of [`no ${l}`, `don't want a ${l}`, `anything but ${l}`, `tak nak ${l}`, `bukan ${l}`, `i'd rather not have a ${l}`, `avoid ${l}`, `except ${l}`, `not a ${l} please`, `jangan ${l}`]) {
    expectMsg(t, null, [`brand!${b}`, 'no-brand']);
  }
}
const COLOURS: [string, string, string][] = [['black', 'hitam', 'Black'], ['white', 'putih', 'White'], ['red', 'merah', 'Red'], ['silver', 'silver', 'Silver'], ['grey', 'kelabu', 'Grey'], ['blue', 'biru', 'Blue']];
for (const [en, ms, v] of COLOURS) {
  expectMsg(`${en} car`, 'SEARCH_VEHICLE', [`colour=${v}`]);
  expectMsg(`kereta ${ms}`, 'SEARCH_VEHICLE', [`colour=${v}`]);
  expectMsg(`not ${en}`, null, [`colour!${v}`]);
  expectMsg(`no ${en} please`, null, [`colour!${v}`]);
  expectMsg(`tak nak warna ${ms}`, null, [`colour!${v}`]);
}
const BODIES: [string, string][] = [['suv', 'SUV'], ['mpv', 'MPV'], ['sedan', 'Sedan'], ['hatchback', 'Hatchback']];
for (const [w, v] of BODIES) {
  for (const t of [`${w} please`, `any ${w}?`, `nak ${w}`, `looking for an ${w}`]) expectMsg(t, 'SEARCH_VEHICLE', [`body=${v}`]);
  for (const t of [`no ${w}`, `tak nak ${w}`, `anything except ${w}`, `don't want ${w}`]) expectMsg(t, null, [`body!${v}`]);
}
for (const a of [30, 45, 60, 80, 100, 150]) {
  for (const t of [`under rm${a}k`, `budget ${a}k`, `bawah ${a}k`, `max rm ${a}k`, `below RM${a}k`, `dalam ${a}k`, `not more than ${a}k`]) expectMsg(t, 'BUDGET_SEARCH', [`price<=${a * 1000}`]);
}
for (const m of [800, 1000, 1500, 2000]) {
  for (const t of [`rm${m} a month`, `${m} sebulan`, `monthly ${m}`]) expectMsg(t, 'BUDGET_SEARCH', ['no-brand']);
}
for (const n of [5, 6, 7, 8, 9]) {
  expectMsg(`${n} seater`, 'SEARCH_VEHICLE', [n >= 6 ? `seats>=${n}` : `seats=${n}`]);
  for (const t of [`for ${n} people`, `we are ${n}`, `${n} orang`, `family of ${n}`, `kami ${n} orang`, `we are a group of ${n}`]) expectMsg(t, 'FAMILY_SEARCH', [`seats>=${n}`]);
}
const PRIO: [string, string][] = [
  ['jimat minyak', 'fuel_economy'], ['save petrol', 'fuel_economy'], ['economical', 'fuel_economy'], ['low fuel consumption', 'fuel_economy'],
  ['tak makan minyak', 'fuel_economy'], ['does not use much fuel', 'fuel_economy'],
  ['low maintenance', 'low_maintenance'], ['cheap to service', 'low_maintenance'], ['senang jaga', 'low_maintenance'], ['spare parts murah', 'low_maintenance'],
  ['reliable', 'reliability'], ['tahan lasak', 'reliability'], ['tak rosak', 'reliability'],
  ['spacious', 'space'], ['lots of room', 'space'], ['luas', 'space'], ['boot space', 'space'],
  ['fun to drive', 'sporty'], ['sporty', 'sporty'], ['powerful', 'performance'], ['laju', 'performance'],
  ['comfortable', 'comfort'], ['selesa', 'comfort'], ['for outstation', 'comfort'],
  ['compact', 'compact'], ['senang parking', 'compact'], ['city car', 'compact'],
  ['4x4', 'offroad'], ['jalan kampung', 'offroad'], ['newer model', 'newer'], ['model baru', 'newer'],
  ['value for money', 'cheap'], ['berbaloi', 'cheap'],
];
for (const [t, k] of PRIO) {
  expectMsg(`i want something ${t}`, 'SEARCH_VEHICLE', [`p:${k}`]);
  expectMsg(`nak kereta ${t}`, 'SEARCH_VEHICLE', [`p:${k}`]);
}
for (const [t, k] of [['big', 'space'], ['sporty', 'sporty'], ['small', 'compact'], ['besar', 'space'], ['laju', 'performance']] as [string, string][]) {
  expectMsg(`i don't want a ${t} car`, null, [`p-:${k}`]);
  expectMsg(`tak nak kereta ${t}`, null, [`p-:${k}`]);
  expectMsg(`no ${t} cars`, null, [`p-:${k}`]);
}
const STATES: [string, string][] = [['selangor', 'Selangor'], ['johor', 'Johor'], ['penang', 'Penang'], ['jb', 'Johor'], ['pj', 'Selangor'], ['ipoh', 'Perak']];
for (const [w, v] of STATES) { expectMsg(`car in ${w}`, 'SEARCH_VEHICLE', [`state=${v}`]); expectMsg(`kereta di ${w}`, 'SEARCH_VEHICLE', [`state=${v}`]); }
for (const [w, v] of [['auto', 'Auto'], ['automatic', 'Auto'], ['automatik', 'Auto'], ['manual', 'Manual']] as [string, string][]) {
  expectMsg(`${w} please`, 'SEARCH_VEHICLE', [`tx=${v}`]);
  expectMsg(`kereta ${w}`, 'SEARCH_VEHICLE', [`tx=${v}`]);
}
for (const y of [2015, 2018, 2020]) {
  expectMsg(`${y} and above`, 'SEARCH_VEHICLE', [`year>=${y}`]);
  expectMsg(`from ${y}`, 'SEARCH_VEHICLE', [`year>=${y}`]);
  expectMsg(`${y} ke atas`, 'SEARCH_VEHICLE', [`year>=${y}`]);
}
const LANGS: [string, 'en' | 'ms'][] = [
  ['saya nak kereta murah', 'ms'], ['I want a cheap car', 'en'], ['cari mpv untuk keluarga', 'ms'], ['looking for an mpv for my family', 'en'],
  ['ada tak kereta bawah 30k', 'ms'], ['do you have cars under 30k', 'en'], ['kereta hitam auto', 'ms'], ['black automatic car please', 'en'],
  ['berapa harga yang kedua', 'ms'], ['how much is the second one', 'en'], ['tolong carikan suv', 'ms'], ['please find me an suv', 'en'],
  ['terima kasih banyak', 'ms'], ['thank you so much', 'en'], ['tak nak toyota', 'ms'], ['no toyota please', 'en'],
];
for (const [t, l] of LANGS) expectMsg(t, null, [`lang:${l}`]);


// ── Held-out messages ────────────────────────────────────────────────
// Written after the rules were tuned, phrased differently on purpose, to measure the reader on
// sentences it was not built around. Scored in the same areas; see docs/CAR_ASSISTANT.md for the
// first-run score before any fix.
const HELD: [string, string | null, string[]][] = [
  ['hey, got any 7-seaters around 90k?', 'SEARCH_VEHICLE', ['seats>=7']],
  ['need an MPV, family of six, nothing above RM120k', 'FAMILY_SEARCH', ['body=MPV', 'seats>=6', 'price<=120000']],
  ['looking for a black Vellfire', 'SEARCH_VEHICLE', ['model=Vellfire', 'colour=Black']],
  ['honda or toyota, auto, under 70k', 'SEARCH_VEHICLE', ['tx=Auto', 'price<=70000']],
  ['nothing from proton pls', null, ['brand!Proton']],
  ['I hate manual cars', null, ['tx!Manual']],
  ['prefer not diesel', null, ['fuel!Diesel']],
  ['no chinese cars', null, ['no-brand']],
  ['nak kereta 7 tempat duduk bawah 80 ribu', 'SEARCH_VEHICLE', ['seats>=7', 'price<=80000', 'lang:ms']],
  ['cari kereta untuk keluarga 5 orang', 'FAMILY_SEARCH', ['seats>=5', 'lang:ms']],
  ['ada mpv auto warna putih?', 'SEARCH_VEHICLE', ['body=MPV', 'tx=Auto', 'colour=White', 'lang:ms']],
  ['bajet saya rm45k', 'BUDGET_SEARCH', ['price<=45000']],
  ['my wife, 2 kids and my mum', 'FAMILY_SEARCH', ['people:5']],
  ['me plus 4 friends', 'FAMILY_SEARCH', ['people:5']],
  ['we have 3 kids', 'FAMILY_SEARCH', ['people:5']],
  ['something sporty but practical', 'SEARCH_VEHICLE', ['p:sporty']],
  ['economical and roomy', 'SEARCH_VEHICLE', ['p:fuel_economy', 'p:space']],
  ['a car that is cheap to run', 'SEARCH_VEHICLE', ['p:fuel_economy']],
  ['needs to be easy to drive in the city', 'SEARCH_VEHICLE', ['p:compact']],
  ['reliable japanese sedan', 'SEARCH_VEHICLE', ['p:reliability', 'body=Sedan']],
  ['kereta yang tahan lama dan jimat', 'SEARCH_VEHICLE', ['p:fuel_economy']],
  ['nak yang laju sikit', 'MODIFY_SEARCH', ['cmp:morePower']], // "a bit faster": relative, the test was wrong
  ['not too pricey please', null, ['p:cheap']],
  ['i really dont want anything huge', null, ['p-:space']],
  ['older is fine', 'REMOVE_PREFERENCE', ['rm:year']],
  ['colour doesnt matter', 'REMOVE_PREFERENCE', ['rm:colour']],
  ['manual is fine too', 'REMOVE_PREFERENCE', ['rm:tx']],
  ['scrap the brand filter', 'REMOVE_PREFERENCE', ['rm:brand']],
  ['ignore the mileage', 'REMOVE_PREFERENCE', ['rm:mileage']],
  ['tak payah warna', 'REMOVE_PREFERENCE', ['rm:colour']],
  ['raise the budget to 90k', 'MODIFY_SEARCH', ['price<=90000']],
  ['can go up to 120k actually', null, ['price<=120000']],
  ['change budget to rm60k', null, ['price<=60000']],
  ['something a bit cheaper?', 'MODIFY_SEARCH', ['cmp:cheaper']],
  ['any newer ones', 'MODIFY_SEARCH', ['cmp:newer']],
  ['murah sikit ada?', 'MODIFY_SEARCH', ['cmp:cheaper']],
  ['what does mild hybrid mean', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:hybrid', 'none']],
  ['is cvt reliable', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:cvt', 'none']],
  ['apa beza recon dan used', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:recon']],
  ['what does ncd mean for insurance', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:ncd']],
  ['how does a turbo work', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:turbo']],
  ['what is an EV', 'GENERAL_AUTOMOTIVE_QUESTION', ['topic:ev', 'none']],
  ['how many years can i take a car loan', 'AFFORDABILITY', ['topic:loan']],
  ['tips for buying a used car', 'MAINTENANCE_QUERY', ['topic:usedcheck']],
  ['can i do a test drive first', 'DEALER_CONTACT', ['topic:viewing']],
  ['what is my car worth as a trade in', 'DEALER_CONTACT', ['topic:tradein']],
  ['i want to speak to someone', 'DEALER_CONTACT', ['human']],
  ['boleh saya cakap dengan staff?', 'DEALER_CONTACT', ['human']],
  ['ok thanks bye', 'THANKS', ['none']],
  ['good morning!', 'GENERAL_GREETING', ['none']],
  ['let us start again', 'RESET', ['reset']],
  ['what else do you have', 'MORE_RESULTS', ['more']],
  ['show me everything', 'SHOW_NOW', ['show']],
  ['sure', 'CONFIRM_YES', ['yes']],
  ['nah', 'CONFIRM_NO', ['no']],
  ['ten', null, ['bare:10']],
  ['rm40000', null, ['bare:40000']],
  ['white or silver', 'SEARCH_VEHICLE', ['colour=White']],
  ['2019 onwards', 'SEARCH_VEHICLE', ['year>=2019']],
  ['below 80k km', 'SEARCH_VEHICLE', ['mileage<=80000']],
  ['petrol only', 'SEARCH_VEHICLE', ['fuel=Petrol']],
  ['recond alphard', 'SEARCH_VEHICLE', ['model=Alphard']],
  ['mitsubishi xpander', 'SEARCH_VEHICLE', ['model=Xpander']],
  ['nissan serena hybrid', 'SEARCH_VEHICLE', ['model=Serena', 'fuel=Hybrid']],
  ['in penang or kl', 'SEARCH_VEHICLE', ['state=Penang']],
  ['i earn 3.5k', 'AFFORDABILITY', ['salary:3500']],
  ['what can i afford with a 6k salary', 'AFFORDABILITY', ['salary:6000']],
  ['under 1200 a month', 'BUDGET_SEARCH', ['no-brand']],
  ['suv yang bukan warna hitam', 'SEARCH_VEHICLE', ['body=SUV', 'colour!Black']],
  ['no toyota, honda or nissan', null, ['brand!Toyota', 'brand!Honda', 'brand!Nissan', 'no-brand']],
];
const before = Object.fromEntries(Object.entries(score).map(([k, v]) => [k, { ...v }]));
const failedBefore = failures.length;
for (const [m, i, e] of HELD) expectMsg(m, i, e);
const heldOk = (Object.keys(score) as Area[]).reduce((n, a) => n + (score[a].ok - before[a].ok), 0);
const heldAll = (Object.keys(score) as Area[]).reduce((n, a) => n + (score[a].all - before[a].all), 0);
const heldPct = heldAll ? (100 * heldOk) / heldAll : 100;

// ── 2. Conversations ─────────────────────────────────────────────────
type Turn = { m?: string; tap?: Parameters<typeof handleAction>[0]; decision?: string; check?: (s: ConversationState, text: string, cars: string[]) => boolean; why?: string };
function convo(name: string, turns: Turn[]): void {
  let s = initialState('en');
  turns.forEach((t, i) => {
    if (t.m) messages++;
    const r = t.tap ? handleAction(t.tap, s, C) : handleMessage(t.m || '', s, C);
    s = r.state;
    if (t.decision) check('context', r.decision === t.decision, `${name} #${i + 1} "${t.m || t.tap?.kind}": wanted ${t.decision}, got ${r.decision} (${r.reply.text})`);
    if (t.check) check('context', t.check(s, r.reply.text, r.reply.cars), `${name} #${i + 1} "${t.m || t.tap?.kind}": ${t.why || 'check failed'} (${r.reply.text}) state=${s.constraints.map((c) => c.label).join('; ')}`);
  });
}
const seats = (s: ConversationState): number | undefined => s.constraints.find((c) => c.kind === 'seats' && !c.not)?.min;
const pmax = (s: ConversationState): number | undefined => s.constraints.find((c) => c.kind === 'price' && !c.not)?.max;
const excl = (s: ConversationState, b: string): boolean => s.constraints.some((c) => c.kind === 'brand' && c.not && (c.values || []).includes(b));
const posBrand = (s: ConversationState): boolean => s.constraints.some((c) => (c.kind === 'brand' || c.kind === 'model') && !c.not);

convo('spec: family of eight', [
  { m: 'I need a family car.', decision: 'ask', check: (s) => s.pending?.type === 'slot' && s.pending.slot === 'seats', why: 'asks how many people first' },
  { m: 'We have eight people.', check: (s) => seats(s) === 8, why: '8+ seats' },
  { m: 'Budget is RM40k.', check: (s) => pmax(s) === 40000 && seats(s) === 8 },
  { m: 'Actually, make it RM50k.', check: (s) => pmax(s) === 50000 && seats(s) === 8 && s.intent === 'FAMILY_SEARCH', why: 'budget replaced, rest kept' },
  { m: "Don't want a Toyota.", check: (s, _t, cars) => excl(s, 'Toyota') && pmax(s) === 50000 && seats(s) === 8 && s.priorities.some((p) => p.key === 'family_use') && cars.every((id) => byId(id).brand !== 'Toyota'), why: 'final state: family, 8+, RM50k, no Toyota' },
]);
convo('questions are not repeated', [
  { m: 'find me a family car', decision: 'ask' },
  { m: '7', check: (s) => seats(s) === 7 && s.pending?.type === 'slot' && s.pending.slot === 'budget', why: 'then budget' },
  { m: 'any', check: (s) => s.open.includes('budget') && !(s.pending?.type === 'slot' && s.pending.slot === 'budget'), why: 'budget left open, not asked again' },
  { m: 'either is fine', check: (s) => s.presented, why: 'cars shown after the last question' },
  { m: 'only black', decision: 'results', check: (s) => s.asked.length <= 3 && s.constraints.some((c) => c.kind === 'colour'), why: 'no question again once shown' },
]);
convo('just show me skips questions', [
  { m: 'i need a family car', decision: 'ask' },
  { m: 'just show me', decision: 'results' },
]);
convo('specific request shows cars at once', [
  { m: 'silver honda civic under 100k', decision: 'results', check: (_s, _t, cars) => cars.includes('c1') },
]);
convo('references', [
  { m: '7 seater mpv under 100k, just show me', decision: 'results' },
  { m: 'show me the second one', decision: 'details', check: (s) => s.selectedId === s.results[1] },
  { m: 'is it automatic', decision: 'details', check: (s) => s.selectedId === s.results[1], why: '"it" is the selected car' },
  { m: 'compare 1 and 2', decision: 'compare' },
  { m: 'contact the seller of the first one', check: (s, t) => s.selectedId === s.results[0] && /Contact/.test(t) },
]);
convo('something cheaper narrows by what was shown', [
  { m: 'suv, show me', decision: 'results' },
  { m: 'something cheaper', check: (s) => { const c = s.constraints.find((x) => x.kind === 'price'); return !!c && c.source === 'temporary' && s.constraints.some((x) => x.kind === 'body'); }, why: 'temporary price, body kept' },
  { m: 'under 120k', check: (s) => pmax(s) === 120000 && s.constraints.find((x) => x.kind === 'price')?.source === 'explicit', why: 'explicit replaces temporary' },
]);
convo('forget a brand', [
  { m: 'toyota mpv, show me', decision: 'results' },
  { m: 'forget toyota', check: (s) => !posBrand(s) && s.constraints.some((c) => c.kind === 'body'), why: 'brand gone, MPV kept' },
  { m: 'no honda', check: (s) => excl(s, 'Honda') },
  { m: 'no nissan either', check: (s) => excl(s, 'Honda') && excl(s, 'Nissan'), why: 'exclusions add up' },
  { m: 'actually honda is ok', check: (s) => !excl(s, 'Honda') && excl(s, 'Nissan'), why: 'changed their mind on Honda only' },
]);
convo('exclusion after a wish', [
  { m: 'toyota please, show me', decision: 'results' },
  { m: 'no toyota', check: (s) => excl(s, 'Toyota') && !posBrand(s), why: 'the wish goes, the exclusion stays' },
]);
convo('increase my budget without an amount', [
  { m: 'sedan under 50k, just show me', decision: 'results' },
  { m: 'increase my budget', decision: 'ask', check: (s) => s.pending?.type === 'budgetAmount' },
  { m: '80k', check: (s) => pmax(s) === 80000 && s.constraints.some((c) => c.kind === 'body') },
  { m: 'increase it by 10k', check: (s) => pmax(s) === 90000 },
]);
convo('dont mind older removes age wish', [
  { m: 'mpv not too old, show me', decision: 'results', check: (s) => s.priorities.some((p) => p.key === 'newer') },
  { m: "actually I don't mind an older one", check: (s) => !s.priorities.some((p) => p.key === 'newer') && s.constraints.some((c) => c.kind === 'body') },
]);
convo('new request replaces old one', [
  { m: 'honda civic, show me', decision: 'results' },
  { m: 'I need a car for 8 people', check: (s) => !posBrand(s) && seats(s) === 8 },
]);
convo('salary to budget', [
  { m: 'my take home is 4k', decision: 'confirm' },
  { m: 'yes', check: (s) => (pmax(s) || 0) > 50000 && s.constraints.find((c) => c.kind === 'price')?.source === 'inferred', why: 'inferred budget applied after yes' },
]);
convo('affordability of a shown car', [
  { m: 'mpv under 100k, show me', decision: 'results' },
  { m: 'can i afford the first one', decision: 'affordability', check: (s) => s.pending?.type === 'salary' },
  { m: '5000', decision: 'affordability', check: (s, t) => s.pay === 5000 && /%/.test(t) },
]);
convo('bare number is confirmed', [
  { m: '8', decision: 'confirm' },
  { m: 'yes', check: (s) => seats(s) === 8 },
]);
convo('knowledge does not change the search', [
  { m: 'suv under 100k, show me', decision: 'results' },
  { m: 'what is a cvt', decision: 'knowledge', check: (s) => s.constraints.length === 2 && !s.constraints.some((c) => c.kind === 'tx') },
]);
convo('malay conversation answers in malay', [
  { m: 'saya nak kereta keluarga', decision: 'ask', check: (s, t) => s.lang === 'ms' && /orang|tempat duduk/.test(t) },
  { m: 'kami 7 orang', check: (s, t) => seats(s) === 7 && /bajet|Bajet|kereta/.test(t) },
  { m: 'bawah 100k', check: (s) => pmax(s) === 100000 },
]);
convo('nothing found explains why', [
  { m: 'black 11 seater under 30k, show me', decision: 'none', check: (_s, t) => /rules them out|nothing meets|RM/.test(t) },
]);
convo('more pages through results', [
  { m: 'auto car under 200k, just show me', decision: 'results' },
  { tap: { kind: 'more' }, decision: 'more', check: (s) => s.shown === 8 },
  { m: 'other options', decision: 'more', check: (s) => s.shown === 12 },
]);
convo('without button drops one filter', [
  { m: 'black 11 seater under 30k, show me', decision: 'none' },
  { tap: { kind: 'without', id: 'price' }, check: (s) => !s.constraints.some((c) => c.kind === 'price') && s.constraints.some((c) => c.kind === 'seats') },
]);
convo('reset clears everything', [
  { m: 'black mpv under 90k, show me', decision: 'results' },
  { m: 'start over', decision: 'reset', check: (s) => s.constraints.length === 0 && s.priorities.length === 0 },
]);
convo('priorities rank, never filter', [
  { m: 'mpv that does not drink petrol, show me', decision: 'results', check: (s, _t, cars) => s.constraints.length === 1 && !!cars[0] && byId(cars[0]).fuel_type === 'Hybrid', why: 'the hybrid Serena ranks first' },
]);
convo('greeting then search', [
  { m: 'hi', decision: 'greet' },
  { m: 'hello, any mpv under 60k? just show me', decision: 'results' },
]);
convo('replies do not repeat word for word', [
  { m: 'hi', decision: 'greet' },
  { m: 'hello', decision: 'greet', check: (s) => Object.keys(s.lastVariant).length > 0 },
]);
// the same category never says the same thing twice in a row
{
  let s = initialState('en'); let last = '';
  let repeats = 0;
  for (let i = 0; i < 6; i++) { const r = handleMessage('thanks', s, C); s = r.state; if (r.reply.text === last) repeats++; last = r.reply.text; }
  check('context', repeats === 0, `thanks repeated word for word ${repeats} times`);
}
// feature words are reported for loading
check('context', termsNeeded('suv with sunroof', initialState('en'), C).includes('sunroof'), 'termsNeeded finds sunroof');

// ── 3. Search correctness ────────────────────────────────────────────
const QUERIES = [
  'mpv under 100k', 'no toyota, 7 seater', 'black suv', 'auto sedan under 60k', 'hybrid', 'not white, mpv',
  'no proton no perodua', 'honda', 'manual', '8 seater under 90k', 'japanese suv', 'local brands', 'diesel suv',
  'tak nak toyota, mpv bawah 150k', 'red car', 'hatchback under 50k not manual', 'anything but japanese',
  'suv 2020 and above', 'low mileage mpv', 'cheap 7 seater that does not drink petrol', 'in selangor under 100k',
  'no suv no mpv', 'electric', 'mpv not silver', 'toyota mpv not black', 'family of 8 no nissan',
];
let carsShown = 0; let wrong = 0;
for (const q of QUERIES) {
  const r = handleMessage(`${q}, just show me`, initialState('en'), C);
  const s = r.state;
  const hard = s.constraints;
  // the cars shown as matches must pass every hard filter
  const list = r.decision === 'results' ? r.reply.cars : [];
  for (const id of list) {
    carsShown++;
    const row = byId(id);
    const bad = hard.filter((c) => testRow(c, row, C.termIds) === 'fail');
    if (bad.length) { wrong++; failures.push(`[search] "${q}": ${id} breaks ${bad.map((c) => c.label).join(', ')}`); }
  }
  // the full result list too, not just the first page
  const allOk = s.results.every((id) => hard.every((c) => testRow(c, byId(id), C.termIds) !== 'fail'));
  check('search', allOk && list.length > 0 || r.decision !== 'results', `"${q}" returned cars that break a filter`);
  // and nothing that fits was left out
  const expected = ROWS.filter((row) => hard.every((c) => testRow(c, row, C.termIds) === 'pass')).map((x) => x.id).sort();
  if (r.decision === 'results') check('search', [...s.results].sort().join() === expected.join(), `"${q}" missed or added cars: got ${s.results.length}, expected ${expected.length}`);
}

// ── Report ───────────────────────────────────────────────────────────
const pct = (a: Area): number => (score[a].all ? (100 * score[a].ok) / score[a].all : 100);
const THRESHOLD: Record<Area, number> = { intent: 95, entity: 95, negation: 98, context: 100, search: 100, language: 90, knowledge: 95, removal: 95, priority: 95 };
console.log(`Car assistant: ${messages} messages tested.`);
for (const a of Object.keys(score) as Area[]) console.log(`  ${a.padEnd(10)} ${pct(a).toFixed(1).padStart(5)}%  (${score[a].ok}/${score[a].all})`);
console.log(`  false positives: ${wrong} of ${carsShown} cars shown`);
console.log(`  held-out   ${heldPct.toFixed(1).padStart(5)}%  (${heldOk}/${heldAll} checks on ${HELD.length} unseen messages, ${failures.length - failedBefore >= 0 ? '' : ''}see failures below)`);
if (failures.length) console.log(`\n${failures.length} failed:\n  ${failures.slice(0, 80).join('\n  ')}`);
const low = (Object.keys(score) as Area[]).filter((a) => pct(a) < THRESHOLD[a]);
if (messages < 500) { console.error(`Only ${messages} messages: the suite must test 500 or more.`); process.exit(1); }
if (low.length || wrong > 0) { console.error(`\nBelow threshold: ${low.join(', ') || 'false positives'}`); process.exit(1); }
console.log('All thresholds met.');
