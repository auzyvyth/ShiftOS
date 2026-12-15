// NEWS-4 Loan check link pop-up rules. Run: npm run test:loancheck-news
import { myDay, practiceCar, practiceCars, isPracticeModel, defaultVariant, practiceName, shouldOffer, guideStep, STEP_NO, expiredPractice, practiceStageAfterSend } from '../src/utils/loanCheckNews.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};

// Malaysian day: 23:30 UTC is already the next day in KL.
is('day: KL rolls at 16:00 UTC', [myDay(Date.parse('2026-12-12T15:59:00Z')), myDay(Date.parse('2026-12-12T16:00:00Z'))], ['2026-12-12', '2026-12-13']);

// Practice car.
const cars = [
  { id: 'card', is_model_card: true, selling_price: 90000, status: 'available' },
  { id: 'new', condition: 'new', selling_price: 80000, status: 'available' },
  { id: 'unit', new_car_unit: true, selling_price: 80000, status: 'available' },
  { id: 'free', condition: 'used', selling_price: 0, status: 'available' },
  { id: 'sold', condition: 'used', selling_price: 50000, status: 'sold' },
  { id: 'resv', condition: 'used', selling_price: 61500, status: 'reserved' },
  { id: 'myvi', condition: 'used', selling_price: 52800, status: 'available' },
];
is('car: a used, priced, available car', practiceCar(cars)?.id, 'myvi');
is('car: reserved when nothing is available', practiceCar(cars.filter((c) => c.id !== 'myvi'))?.id, 'resv');
is('car: none usable = null', practiceCar(cars.slice(0, 5)), null);
is('car: recon counts as used', practiceCar([{ id: 'r', condition: 'recon', selling_price: 1, status: 'available' }])?.id, 'r');

// POPUP-ORDER (owner, 2026-12-16): a new-car MODEL card counts when there is no used car.
const cards = [
  { id: 'm-sold', condition: 'new', new_car_model_id: 'x', selling_price: 70000, status: 'sold' },
  { id: 'm-free', condition: 'new', new_car_model_id: 'x', selling_price: 0, status: 'available' },
  { id: 'm-priv', condition: 'new', new_car_model_id: 'x', selling_price: 70000, status: 'private' },
  { id: 'm-unit', condition: 'new', new_car_model_id: 'x', new_car_unit: true, selling_price: 70000, status: 'available' },
  { id: 'm-resv', condition: 'new', new_car_model_id: 'x', selling_price: 70000, status: 'reserved' },
  { id: 's70', condition: 'new', new_car_model_id: 'y', selling_price: 73800, status: 'available' },
];
is('model card: used only = old behaviour unchanged', practiceCar([...cards, ...cars])?.id, 'myvi');
is('model card: picked when no used car', practiceCar(cards)?.id, 's70');
is('model card: reserved when nothing available', practiceCar(cards.filter((c) => c.id !== 's70'))?.id, 'm-resv');
is('model card: sold, unpriced, private and units never', practiceCar(cards.slice(0, 4)), null);
is('model card: the 19 advisors case (only model cards) has a car', !!practiceCar([cards[5]]), true);
is('cars: used first, then model cards', practiceCars([cards[5], ...cars]).map((c) => c.id), ['myvi', 'resv', 's70']);
is('isPracticeModel', [isPracticeModel(cards[5]), isPracticeModel(cars[6]), isPracticeModel(cards[3])], [true, false, false]);
is('variant: cheapest priced', defaultVariant([{ model_id: 'a', price: 80000 }, { model_id: 'b', price: 0 }, { model_id: 'c', price: 73800 }])?.model_id, 'c');
is('variant: none', defaultVariant([]), null);

// Name.
is('name: ms', practiceName('Hafiz Ahmad', 'ms'), 'Hafiz (latihan)');
is('name: en', practiceName('Hafiz Ahmad', 'en'), 'Hafiz (practice)');
is('name: none', practiceName('', 'en'), 'Practice');

// When the intro opens.
const base = { isPremium: true, isLinked: false, seen: false, laterDay: null, today: '2026-12-13', hasCar: true, sentRealLink: false };
is('offer: standalone Premium', shouldOffer(base), true);
is('offer: not Lite', shouldOffer({ ...base, isPremium: false }), false);
is('offer: not under a dealer', shouldOffer({ ...base, isLinked: true }), false);
is('offer: never after finishing', shouldOffer({ ...base, seen: true }), false);
is('offer: "Later" holds for today', shouldOffer({ ...base, laterDay: '2026-12-13' }), false);
is('offer: back the next day', shouldOffer({ ...base, laterDay: '2026-12-12' }), true);
is('offer: not without a car to practise on', shouldOffer({ ...base, hasCar: false }), false);
is('offer: not for a seller who already sent a link', shouldOffer({ ...base, sentRealLink: true }), false);
is('offer: forced', shouldOffer({ forced: true }), true);

// Steps, practice.
const lead = { id: 'L1' };
const p = (o) => guideStep({ mode: 'practice', activeTab: 'leads', lead, check: null, openLeadId: 'L1', ...o });
is('step: not on Leads', p({ activeTab: 'dashboard', lead: null }), 'leads');
is('step: on Leads, no practice lead yet', p({ lead: null, openLeadId: null }), 'practice');
is('step: lead made, panel closed', p({ openLeadId: null }), 'openLead');
is('step: another lead open', p({ openLeadId: 'L9' }), 'openLead');
is('step: panel open, not sent', p({}), 'send');
is('step: sent, waiting (any tab)', p({ activeTab: 'dashboard', check: { link_sent_at: 'x' } }), 'answer');
is('step: buyer opened it', p({ check: { link_sent_at: 'x', opened_at: 'y' } }), 'answer');
is('step: finished = done, any tab', p({ activeTab: 'listings', openLeadId: null, check: { link_sent_at: 'x', completed_at: 'z' } }), 'done');
is('step: outcome also = done', p({ check: { link_sent_at: 'x', outcome: 'ready' } }), 'done');

// Steps, real buyer.
const t0 = Date.parse('2026-12-13T01:00:00Z');
const r = (o) => guideStep({ mode: 'real', activeTab: 'leads', lead: null, check: null, openLeadId: null, startedAt: t0, ...o });
is('real: pick a buyer', r({}), 'pick');
is('real: panel open = send', r({ openLeadId: 'B1', check: null }), 'send');
is('real: a link sent BEFORE choosing does not count', r({ openLeadId: 'B1', check: { link_sent_at: '2026-12-12T01:00:00Z' } }), 'send');
is('real: sent after choosing = finished', r({ openLeadId: 'B1', check: { link_sent_at: '2026-12-13T01:01:00Z' } }), 'sentReal');
is('real: off Leads', r({ activeTab: 'dashboard' }), 'leads');

is('numbers: buyer page is 5', [STEP_NO.leads, STEP_NO.practice, STEP_NO.send, STEP_NO.answer], [1, 2, 3, 4]);

// Practice lead kept after the walkthrough.
const now = Date.parse('2026-12-20T00:00:00Z');
const day = 86400000;
is('practice: 8 days old is cleared, 2 days old stays', expiredPractice({ A: now - 8 * day, B: now - 2 * day }, now), ['A']);
is('practice: a broken date is cleared', expiredPractice({ C: 'x' }, now), ['C']);
is('practice: nothing saved', expiredPractice(null, now), []);
is('practice: send moves New to Contacted', practiceStageAfterSend('new'), 'contacted');
is('practice: a lead already moved on stays put', practiceStageAfterSend('viewing_booked'), null);

console.log(`loanCheckNews: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
