// The car assistant's brain (ASK-2/3, owner 2026-12-05): one buyer message + what it said before
// -> what to answer. Pure and testable (`npm run test:askbot`); no AI, no network. The cars come
// from askCar.js, so the assistant can only ever show cars that are listed, at their real price.
//
// How it reads a message (askNlu.js does the first half):
//   clean the words -> fix typos -> count people -> spot "cheaper / newer / bigger" -> read the
//   filters (askCar.parseAsk) -> decide: a NEW request, or a follow-up that narrows the last one.
// It remembers the search like a person would: "7 seater" then "black" means a black 7 seater.
// "I need a car for 8 people" after a Civic search is a new request, so the Civic is forgotten.
// If a follow-up cannot fit with what came before but works on its own, it starts over and says so.
import { parseAsk, runAsk, knownWords } from './askCar.js';
import { understand } from './askNlu.js';

const GREET = /^\s*(hi+|hello+|hey+|hai+|helo|hallo|yo|salam|assalamualaikum|morning|good\s+(morning|afternoon|evening)|selamat\s+(pagi|petang|malam|tengahari))\b/i;
const THANKS = /\b(thank(s| you)?|tq(vm)?|terima\s*kasih|tenkiu|thx|ty)\b/i;
const HUMAN = /\b(human|real\s+person|a\s+person|someone|agent|customer\s+service|cs|staff|admin|call\s+me|talk\s+to|speak\s+to|manusia|orang\s+sebenar|khidmat\s+pelanggan|hubungi|contact)\b/i;
const RESET = /\b(start\s+over|new\s+search|reset|clear|forget\s+(?:it|that|everything)|cari\s+lain|mula\s+semula)\b/i;
const GREET_WORDS = /\b(hi+|hello+|hey+|hai+|helo|hallo|yo|salam|assalamualaikum|waalaikumsalam|morning|good\s+(morning|afternoon|evening)|selamat\s+(pagi|petang|malam|tengahari))(?:\s+there)?\b/gi;
const THANK_WORDS = /\b(thank(s| you)?|tq(vm)?|terima\s*kasih|tenkiu|thx|ty|so\s+much|much)\b/gi;
const MORE = /^\s*(more|show\s+more|lagi|tunjuk\s+lagi|next|lagi\s+ada|any\s+more|anything\s+else|ada\s+lagi)\s*[.!?]*\s*$/i;

export const EMPTY_MEMORY = { constraints: [], sort: null, family: false, seen: null };

// Which filters one new filter replaces. Same kind replaces ("under 100k" then "under 150k");
// a "not" filter only replaces another "not"; a brand and a model replace each other.
const slot = (c) => (c.kind === 'need' || c.kind === 'term' ? c.id : `${c.kind}${c.not ? '!' : ''}`);
const replaces = (n, c) => slot(n) === slot(c)
  || (!n.not && !c.not && ((n.kind === 'brand' && c.kind === 'model') || (n.kind === 'model' && c.kind === 'brand')))
  // "proton" after "not proton": the buyer changed their mind
  || (!n.not && c.not && n.kind === 'brand' && c.kind === 'brand' && n.value && (c.values || []).includes(n.value))
  // a head count makes "big" redundant
  || (n.kind === 'seats' && c.kind === 'need' && c.value === 'roomy');

export function mergeConstraints(prev, next) {
  const kept = (prev || []).filter((c) => !next.some((n) => replaces(n, c)));
  return [...kept, ...next];
}

// The filters that make a request a request (a colour alone is a follow-up).
const CORE = new Set(['seats', 'body', 'brand', 'model', 'price', 'need', 'fuel']);
const hasCore = (cs) => cs.some((c) => CORE.has(c.kind) && !c.not);

const dictCache = new WeakMap();
function dictionaryFor(vocab) {
  if (!vocab) return knownWords(null);
  if (!dictCache.has(vocab)) dictCache.set(vocab, knownWords(vocab));
  return dictCache.get(vocab);
}

// What the shown cars span, so "cheaper" can mean "cheaper than those".
function seenOf(result) {
  const rows = result.matches.length ? result.matches : result.maybes.map((m) => m.row);
  if (!rows.length) return null;
  const nums = (k) => rows.map((r) => Number(r[k])).filter((n) => Number.isFinite(n) && n > 0);
  const lo = (a) => (a.length ? Math.min(...a) : null);
  const hi = (a) => (a.length ? Math.max(...a) : null);
  // The middle of what was shown: "cheaper" means cheaper than the typical one, not than every one.
  const mid = (a) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b[Math.floor((b.length - 1) / 2)]; };
  return {
    minPrice: lo(nums('selling_price')), maxPrice: hi(nums('selling_price')),
    minYear: lo(nums('year')), maxYear: hi(nums('year')),
    minKm: lo(nums('mileage')), maxHp: hi(nums('horsepower')), maxSeats: hi(nums('seats')),
    midPrice: mid(nums('selling_price')), midHp: mid(nums('horsepower')), midYear: mid(nums('year')), midKm: mid(nums('mileage')),
  };
}

const roundK = (n) => Math.round(n / 1000) * 1000;
// "cheaper", "newer"... -> filters (or a sort, when nothing was shown yet).
function compareTo(keys, seen, constraints) {
  const add = []; let sort = null;
  for (const k of keys) {
    if (k === 'cheaper') {
      if (seen && seen.midPrice > 2000) { const max = roundK(seen.midPrice - 1000); add.push({ id: 'price', kind: 'price', max, label: `up to RM ${max}` }); } else sort = 'price_asc';
    } else if (k === 'pricier') {
      if (seen && seen.midPrice) { const min = roundK(seen.midPrice + 1000); add.push({ id: 'price', kind: 'price', min, label: `from RM ${min}` }); } else sort = 'price_desc';
    } else if (k === 'newer') {
      if (seen && seen.midYear) add.push({ id: 'year', kind: 'year', min: seen.midYear + 1, label: `${seen.midYear + 1} or newer` }); else sort = 'newest';
    } else if (k === 'lessKm') {
      if (seen && seen.midKm > 1000) { const max = seen.midKm - 1; add.push({ id: 'mileage', kind: 'mileage', max, label: `up to ${max} km` }); } else sort = 'mileage_asc';
    } else if (k === 'bigger') {
      const had = constraints.find((c) => c.kind === 'seats' && !c.not);
      const base = had ? (had.min || had.exact || 0) : (seen && seen.maxSeats ? seen.maxSeats : 0);
      if (base >= 2 && base < 9) add.push({ id: 'seats', kind: 'seats', min: base + 1, label: `${base + 1}+ seats` });
      else add.push({ id: 'need:roomy', kind: 'need', value: 'roomy', label: 'roomy' });
    } else if (k === 'morePower') {
      if (seen && seen.midHp) add.push({ id: 'hp', kind: 'hp', min: seen.midHp + 1, label: `${seen.midHp + 1} hp or more` });
      else add.push({ id: 'need:sporty', kind: 'need', value: 'sporty', label: 'sporty' });
    }
  }
  return { add, sort };
}

// One pass of reading. Shared by think() and termsFor() so both see the same filters.
function read(raw, memory, vocab) {
  let text = String(raw == null ? '' : raw).trim().slice(0, 200);
  let mem = memory || EMPTY_MEMORY;
  let reset = false;
  if (RESET.test(text)) { reset = true; mem = EMPTY_MEMORY; text = text.replace(RESET, ' ').trim(); }
  const u = understand(text, { dictionary: dictionaryFor(vocab) });
  const parsed = parseAsk(u.text, vocab);
  const cmp = compareTo(u.compare, mem.seen, mem.constraints || []);
  const fresh = mergeConstraints(parsed.constraints, cmp.add);
  return { text, reset, mem, u, parsed, cmp, fresh };
}

/**
 * think(text, memory, { rows, vocab, termIds }) -> {
 *   intent: 'greet' | 'thanks' | 'human' | 'reset' | 'more' | 'faq' | 'unclear' | 'results' | 'maybes' | 'none',
 *   memory, parsed, result, closest: [{ id, label, count }], newHint, dropped,
 *   notes: [{ key, ... }]   what it understood, for the reply to say ("counted 5 people")
 *   faq: key                for intent 'faq' (and as a note when a question rides on a search)
 * }
 * Call termsFor() first to learn which equipment words need ids (termIds).
 */
export function think(raw, memory = EMPTY_MEMORY, { rows = [], vocab, termIds } = {}) {
  const base = { parsed: null, result: null, closest: [], newHint: false, dropped: [], notes: [], faq: null };
  let mem = memory || EMPTY_MEMORY;
  const out = (intent, extra = {}) => ({ ...base, intent, memory: mem, ...extra });
  const raw0 = String(raw == null ? '' : raw).trim().slice(0, 200);
  if (!raw0) return out('unclear');

  if (RESET.test(raw0) && !raw0.replace(RESET, ' ').replace(/[\s,.!?]+/g, '').match(/[a-z0-9]{2,}/i)) {
    mem = EMPTY_MEMORY;
    return out('reset');
  }
  if (MORE.test(raw0)) return out('more');
  if (HUMAN.test(raw0)) return out('human');

  // "hi", "thanks" around a search are manners, not search words.
  const greeted = GREET.test(raw0);
  const thanked = THANKS.test(raw0);
  const rest = raw0.replace(GREET_WORDS, ' ').replace(THANK_WORDS, ' ').replace(/[\s,.!?]+/g, ' ').trim();
  if (!rest) return out(thanked ? 'thanks' : greeted ? 'greet' : 'unclear');

  const r = read(rest, mem, vocab);
  // "Can I trade in my old Myvi?" is about THEIR car, not one to buy: answer, do not search.
  if (r.u.faq === 'tradein' || r.u.faq === 'bot') return out('faq', { faq: r.u.faq, notes: [] });
  if (r.reset) mem = EMPTY_MEMORY;
  const notes = [...r.u.notes];
  const fresh = r.fresh;
  const sortNow = r.parsed.sort || r.cmp.sort;

  if (!fresh.length && !sortNow && !r.parsed.family) {
    if (r.u.faq) return out('faq', { faq: r.u.faq, notes });
    if (thanked) return out('thanks', { parsed: r.parsed });
    if (greeted) return out('greet', { parsed: r.parsed });
    return out('unclear', { parsed: r.parsed, newHint: r.parsed.newHint, notes });
  }

  // A new request starts from scratch; anything else narrows what we had.
  const startFresh = r.u.isNew && hasCore(fresh) && (mem.constraints || []).length > 0;
  const prior = startFresh ? EMPTY_MEMORY : mem;
  if (startFresh) notes.push({ key: 'newSearch' });

  const build = (from) => ({
    constraints: mergeConstraints(from.constraints || [], fresh),
    sort: sortNow || from.sort || null,
    family: r.parsed.family || !!from.family,
  });
  let next = build(prior);
  let result = runAsk(next, rows, { termIds });

  // A follow-up that fits nothing together with the old filters, but finds cars on its own:
  // the buyer has moved on. Start over and say which old filters were let go.
  if (!startFresh && (prior.constraints || []).length && !result.matches.length && !result.maybes.length && hasCore(fresh)) {
    const alone = build(EMPTY_MEMORY);
    const res2 = runAsk(alone, rows, { termIds });
    if (res2.matches.length || res2.maybes.length) {
      const gone = (prior.constraints || []).filter((c) => !alone.constraints.some((n) => n.id === c.id));
      notes.push({ key: 'restarted', gone });
      next = alone; result = res2;
    }
  }

  // A word nobody mentions is forgotten, so it does not haunt the next message.
  if (result.dropped.length) next = { ...next, constraints: next.constraints.filter((c) => !(c.kind === 'term' && result.dropped.includes(c.value))) };
  next.seen = seenOf(result);
  mem = next;
  if (r.u.faq) notes.push({ key: 'faq', faq: r.u.faq });
  const closest = result.relax.filter((x) => x.count > 0).sort((a, b) => b.count - a.count).slice(0, 2);
  const intent = result.matches.length ? 'results' : result.maybes.length ? 'maybes' : 'none';
  return { ...base, intent, memory: mem, parsed: r.parsed, result, closest, newHint: r.parsed.newHint, dropped: result.dropped, notes, faq: r.u.faq };
}

// The equipment words ("sunroof") this message would search for, so the caller can fetch their ids.
export function termsFor(raw, memory, vocab) {
  const rest = String(raw || '').replace(GREET_WORDS, ' ').replace(THANK_WORDS, ' ');
  const r = read(rest, memory, vocab);
  const all = mergeConstraints(r.reset ? [] : (memory?.constraints || []), r.fresh);
  return Array.from(new Set(all.filter((c) => c.kind === 'term').map((c) => c.value)));
}

// Drop one remembered filter (the "without X" button).
export function forget(memory, id) {
  return { ...memory, constraints: (memory?.constraints || []).filter((c) => c.id !== id) };
}

export function rerun(memory, { rows = [], termIds } = {}) {
  const result = runAsk({ constraints: memory.constraints, sort: memory.sort, family: memory.family }, rows, { termIds });
  const closest = result.relax.filter((x) => x.count > 0).sort((a, b) => b.count - a.count).slice(0, 2);
  const intent = !memory.constraints.length ? 'reset' : result.matches.length ? 'results' : result.maybes.length ? 'maybes' : 'none';
  return { intent, memory: { ...memory, seen: seenOf(result) }, parsed: null, result, closest, newHint: false, dropped: result.dropped, notes: [], faq: null };
}
