// Step 2 (ASK-4): one message -> what it says (`Understanding`). No memory is changed here; state.ts
// applies it. The order of the passes matters, because each pass removes what it understood so the
// next one cannot read it twice:
//   manners ("hi", "thanks") -> normalise -> language -> typos -> general question? -> references
//   ("the second one") -> removals ("forget Toyota", "I don't mind older") -> money talk (salary,
//   "increase my budget") -> relative wishes ("cheaper") -> head count -> priorities ("doesn't drink
//   petrol") with their own negation -> negation words made plain ("don't want" -> "not") -> the
//   filter reader (askCar.parseAsk) -> intents + confidence.
import { parseAsk, knownWords, CATALOGUE_WORDS, testRow, PASS } from '../../utils/askCar.js';
import type { Constraint, Vocab } from '../../utils/askCar.js';
import {
  NEGATOR, PRIORITY_PHRASES, DONT_MIND, REMOVE, FAMILY_WORDS, CORRECTION, BUDGET_UP, BUDGET_DOWN, YES, NO, ANY,
  SHOW_NOW, ordinalOf, LAST_REF, PRONOUN_REF, DETAILS_ASK, COMPARE_ASK, FIRST_N, AFFORD, SALARY, SALARY_AFTER,
  MS_MARKERS, EN_MARKERS,
} from './lexicon.ts';
import { normalize, fixTypos, people, isNewRequest, comparisons } from './normalize.ts';
import { topicOf, TOPICS } from './knowledge.ts';
import type {
  CompareKey, ConversationState, Context, Intent, Lang, Note, Priority, PriorityPref, Reference, Removal, Understanding,
} from './types.ts';

const GREET = /^\s*(?:hi+|hello+|hey+|hai+|helo|hallo|yo|salam|assalamualaikum|morning|good\s+(?:morning|afternoon|evening)|selamat\s+(?:pagi|petang|malam|tengahari))\b/;
const GREET_WORDS = /\b(?:hi+|hello+|hey+|hai+|helo|hallo|yo|salam|assalamualaikum|waalaikumsalam|morning|good\s+(?:morning|afternoon|evening)|selamat\s+(?:pagi|petang|malam|tengahari))(?:\s+there)?\b/g;
const THANKS = /\b(?:thank(?:s|\s+you)?|tq(?:vm)?|terima\s*kasih|tenkiu|thanks)\b/;
const THANK_WORDS = /\b(?:thank(?:s|\s+you)?|tq(?:vm)?|terima\s*kasih|tenkiu|so\s+much)\b/g;
const HUMAN = /\b(?:human|real\s+person|a\s+person|someone\s+(?:real|to\s+help)|live\s+agent|customer\s+service|customer\s+support|cs|your\s+(?:staff|team|admin)|talk\s+to\s+(?:a\s+|an\s+|someone|somebody|staff|admin|agent|person)|speak\s+to\s+(?:a\s+|an\s+|someone|somebody|staff|admin|agent|person)|call\s+me|manusia|orang\s+sebenar|khidmat\s+pelanggan|nak\s+cakap\s+dengan\s+orang|cakap\s+dengan\s+(?:orang|staff|admin))\b/;
const RESET = /\b(?:start\s+over|start\s+again|new\s+search|reset|clear\s+(?:all|everything|it)|forget\s+(?:it|that|everything|all)|cari\s+lain|mula\s+semula|mula\s+balik)\b/;
const MORE = /^(?:what\s+else(?:\s+(?:do\s+you\s+have|is\s+there|have\s+you\s+got|ada))?|more|show\s+more|lagi|tunjuk\s+lagi|next|lagi\s+ada|any\s+more|anything\s+else|ada\s+lagi|more\s+please|other\s+options?|others?|lain|yang\s+lain|pilihan\s+lain|show\s+me\s+(?:more|others?|other\s+options?)|what\s+else)[\s.!?]*$/;
const ANY_FAMILY = /(?:^|\s)(?:any|apa[\s-]apa|mana[\s-]mana|whatever)\s+(colou?r|brand|year|gearbox|gear|transmission|warna|jenama|make|model|state|location|negeri|mileage|body|type|fuel)(?:\s+(?:is\s+)?(?:fine|ok|okay|boleh|pun\s+boleh|also\s+can))?(?=\s|$|[,.!?])/g;
const FIRST_TIME = /\b(?:first\s+(?:time|car|owner|hand)|second[\s-]?hand|kereta\s+pertama|pertama\s+kali)\b/;
const IS_OK = /(?:^|\s)((?:[a-z0-9-]+\s+)?[a-z0-9-]+)\s+(?:is|are)\s+(?:also\s+)?(?:ok(?:ay)?|fine|alright|acceptable)(?=\s|$|[,.!?])|(?:^|\s)([a-z0-9-]+)\s+pun\s+(?:boleh|ok)(?=\s|$|[,.!?])/g;
const NOT_MATTER = /(?:^|\s)(colou?r|brand|year|age|budget|price|mileage|gearbox|transmission|state|location|warna|jenama|tahun|bajet|harga|negeri)\s+(?:does\s+not|do\s+not|tak|tidak)\s+(?:matter|kisah|penting|important)(?=\s|$|[,.!?])/g;
const RUN_COST = /(?:^|\s)(?:(?:cheap|inexpensive|murah|low)\s+(?:to\s+|nak\s+)?run(?:ning)?(?:\s+costs?)?|low\s+running\s+costs?|kos\s+(?:jalan|guna)\s+(?:rendah|murah))(?=\s|$|[,.!?])/g;
const DELTA = /\bby\s+(?:another\s+)?(?:rm\s*)?(\d+(?:\.\d+)?)\s*(k)?\b/;
const MONEY_ONLY = /^(?:(?:my\s+)?(?:budget|bajet|max|maximum|up\s+to|around|about|below|under|bawah|dalam)\s+(?:is\s+)?)?(?:rm\s*)?(\d+(?:\.\d+)?)\s*(k|m)?(?:\s+(?:je|jelah|only|sahaja|max|maximum|ringgit))?$/;
const COUNT_ONLY = /^(?:we\s+are\s+|kami\s+|ada\s+)?(\d{1,2})(?:\s+(?:of\s+us|people|orang|pax|persons?|seats?|seater))?$/;

// Words worth fixing a typo into, beyond car names: the assistant's own concept words.
const EXTRA_DICT = ('auto economical efficient spacious comfortable reliable automatic manual budget family cheaper ' +
  'sporty compact hybrid electric diesel petrol transmission maintenance mileage seater people kereta keluarga ' +
  'murah jimat minyak selesa automatik bajet').split(' ');

const dictCache = new WeakMap<object, string[]>();
const NO_VOCAB = {};
function dictionaryFor(vocab: Vocab | null): string[] {
  const key = vocab || NO_VOCAB;
  let d = dictCache.get(key);
  if (!d) { d = Array.from(new Set([...knownWords(vocab), ...EXTRA_DICT])); dictCache.set(key, d); }
  return d;
}

// "macam alphard", "like a vios" (never "macam mana", which is "how")
const LIKE = /(?:^|\s)(?:macam(?!\s+mana)|seperti|like|similar\s+to)\s+(?!mana\b)[a-z0-9]/;

/** Swap the named model for its body type, minus that model, under its usual price if "cheaper". */
function likeThat(constraints: Constraint[], compare: CompareKey[], text: string, ctx: Context): void {
  const i = constraints.findIndex((c) => c.kind === 'model' && !c.not && !c.models);
  if (i < 0) return;
  const model = constraints[i];
  const same = ctx.rows.filter((r) => testRow(model, r) === PASS);
  const bodies = same.map((r) => r.body_type).filter((b): b is string => !!b);
  const body = bodies.sort((a, b) => bodies.filter((x) => x === b).length - bodies.filter((x) => x === a).length)[0];
  if (!body) return; // nothing listed to judge by: the reply says it is not listed
  constraints.splice(i, 1,
    { id: 'body', kind: 'body', values: [body], label: body, source: 'explicit', confidence: 1 },
    { ...model, id: 'model!', not: true, like: true, label: `not ${model.brand} ${model.model}` });
  const prices = same.map((r) => Number(r.selling_price)).filter((n) => n > 0).sort((a, b) => a - b);
  const cheaper = compare.includes('cheaper') || /\b(?:cheaper|murah)\b/.test(text);
  if (cheaper && prices.length && !constraints.some((c) => c.kind === 'price')) {
    const max = Math.floor((prices[Math.floor(prices.length / 2)] - 1000) / 1000) * 1000;
    if (max > 0) constraints.push({ id: 'price', kind: 'price', max, label: `up to RM ${max.toLocaleString('en-MY')}`, source: 'inferred', confidence: 1 });
    compare.splice(0, compare.length, ...compare.filter((k) => k !== 'cheaper'));
  }
}

/** Which language the message is in, by marker words. A tie keeps the conversation's language. */
export function detectLang(text: string, fallback: Lang): Lang {
  let ms = 0; let en = 0;
  for (const w of text.split(/[^a-z]+/)) {
    if (!w) continue;
    if (MS_MARKERS.has(w)) ms++;
    if (EN_MARKERS.has(w)) en++;
  }
  if (ms > en) return 'ms';
  if (en > ms) return 'en';
  return fallback;
}

const NEG_BEFORE = new RegExp(`(?:^|\\s)${NEGATOR}\\s+(?:anything\\s+|something\\s+)?(?:a\\s+|an\\s+|the\\s+|any\\s+|kereta\\s+|car\\s+|too\\s+|terlalu\\s+|that\\s+|very\\s+|so\\s+)?$`);
const NEG_ANY = new RegExp(`(?:^|\\s)${NEGATOR}(?=\\s)`, 'g');

/** What a removal phrase points at: "toyota" -> brand Toyota, "budget" -> price, "older" -> year. */
function targetsOf(phrase: string, vocab: Vocab | null): Removal[] {
  const out: Removal[] = [];
  const words = phrase.trim().split(/\s+/);
  for (const w of words) {
    const fam = FAMILY_WORDS[w];
    if (fam === 'all') return [{ kind: 'all' }];
    if (fam) {
      out.push({ kind: fam as Removal['kind'] });
      if (fam === 'year') out.push({ kind: 'priority', priority: 'newer' });
      if (fam === 'price') out.push({ kind: 'priority', priority: 'cheap' });
      return out;
    }
  }
  for (const p of PRIORITY_PHRASES) {
    p.re.lastIndex = 0;
    if (p.re.test(` ${phrase} `)) { out.push({ kind: 'priority', priority: p.key }); p.re.lastIndex = 0; return out; }
    p.re.lastIndex = 0;
  }
  const parsed = parseAsk(phrase, vocab);
  for (const c of parsed.constraints) {
    if (c.kind === 'term') continue;
    out.push({ kind: c.kind, value: c.value || c.model || c.brand || (c.values && c.values[0]) || undefined });
  }
  return out;
}

/** Ordinals for a comparison: "compare 1 and 3", "first and second", "the top two". */
function ordinalsFor(text: string): number[] {
  const idx: number[] = [];
  const WORD: Record<string, number> = { first: 0, '1st': 0, pertama: 0, second: 1, '2nd': 1, kedua: 1, third: 2, '3rd': 2, ketiga: 2, fourth: 3, '4th': 3, keempat: 3, fifth: 4, '5th': 4, kelima: 4 };
  for (const m of text.matchAll(/\b(first|1st|pertama|second|2nd|kedua|third|3rd|ketiga|fourth|4th|keempat|fifth|5th|kelima|[1-5])\b/g)) {
    const i = m[1] in WORD ? WORD[m[1]] : parseInt(m[1], 10) - 1;
    if (!idx.includes(i)) idx.push(i);
  }
  const top = text.match(/\b(?:first|top)\s+(2|3)\b/);
  if (top) return Array.from({ length: parseInt(top[1], 10) }, (_, i) => i);
  if (idx.length < 2 && FIRST_N.test(text)) return [0, 1];
  return idx;
}

const NEED_TO_PRIORITY: Record<string, Priority> = { eco: 'fuel_economy', roomy: 'space', small: 'compact', offroad: 'offroad', sporty: 'sporty' };

export function understand(raw: unknown, prev: ConversationState, ctx: Context): Understanding {
  const raw0 = String(raw == null ? '' : raw).trim().slice(0, 240);
  const notes: Note[] = [];
  const norm0 = normalize(raw0);
  const greeted = GREET.test(norm0);
  const thanked = THANKS.test(norm0);
  let rest = norm0.replace(GREET_WORDS, ' ').replace(THANK_WORDS, ' ').replace(/\s+/g, ' ').replace(/^[\s,.!?]+|[\s,!]+$/g, '').trim();
  const lang = detectLang(norm0, prev.lang || ctx.uiLang || 'en');
  const human = HUMAN.test(rest);
  const reset = RESET.test(rest);
  if (reset) rest = rest.replace(RESET, ' ').replace(/\s+/g, ' ').trim();
  const bare = rest.replace(/[.!?]+$/, '').trim();
  const more = MORE.test(bare);
  const yesNo: 'yes' | 'no' | null = YES.test(bare) ? 'yes' : NO.test(bare) ? 'no' : null;
  const answerAny = ANY.test(bare);
  const showNow = SHOW_NOW.test(rest);
  if (showNow) rest = rest.replace(SHOW_NOW, ' ');

  // Typos, against the stock's own words. A long word two letters off is applied but kept unsure.
  const typo = fixTypos(rest.replace(/\s+/g, ' ').trim(), dictionaryFor(ctx.vocab), CATALOGUE_WORDS);
  let text = typo.text;
  if (typo.fixes.length) notes.push({ key: 'fixed', fixes: typo.fixes.map((f) => ({ from: f.from, to: f.to, distance: f.distance })) });
  const unsureFixes = typo.fixes.filter((f) => !f.sure).map((f) => ({ from: f.from, to: f.to }));
  const full = text;

  const correction = CORRECTION.test(` ${text} `);
  const newRequest = isNewRequest(text);

  // A general question ("what is a CVT", "how often should I service").
  const topic = topicOf(text);

  // References to cars already shown.
  let reference: Reference | null = null;
  const hasResults = prev.results.length > 0;
  const asksCompare = COMPARE_ASK.test(text);
  const asksDetails = DETAILS_ASK.test(text);
  if (hasResults && !FIRST_TIME.test(text)) {
    const shortMsg = text.split(' ').length <= 6;
    if (asksCompare) {
      const idx = ordinalsFor(text);
      if (idx.length >= 2) reference = { type: 'pair', indices: idx.slice(0, 3) };
    }
    if (!reference && LAST_REF.test(text)) reference = { type: 'last' };
    if (!reference) {
      const o = ordinalOf(text);
      if (o != null && (shortMsg || asksDetails || AFFORD.test(text) || /seller|dealer|penjual|contact|book|view/.test(text))) reference = { type: 'ordinal', index: o };
    }
    if (!reference && prev.selectedId && PRONOUN_REF.test(text) && (asksDetails || AFFORD.test(text) || shortMsg)) reference = { type: 'pronoun' };
  }

  // Removals: "I don't mind an older car", "forget Toyota", "any colour".
  const removals: Removal[] = [];
  text = ` ${text} `.replace(DONT_MIND, (_m, phrase: string) => { removals.push(...targetsOf(phrase, ctx.vocab)); return ' '; });
  text = text.replace(ANY_FAMILY, (_m, fam: string) => {
    const kind = FAMILY_WORDS[fam] || (fam === 'gear' ? 'tx' : fam === 'body' || fam === 'type' ? 'body' : fam);
    removals.push({ kind: kind as Removal['kind'] });
    return ' ';
  });
  text = text.replace(NOT_MATTER, (_m, fam: string) => { removals.push(...targetsOf(fam, ctx.vocab)); return ' '; });
  text = text.replace(IS_OK, (m, a: string | undefined, b: string | undefined) => {
    const t = targetsOf((a || b || '').replace(/^(?:actually|but|and|tapi)\s+/, ''), ctx.vocab).filter((r) => r.kind !== 'all');
    if (!t.length) return m;
    removals.push(...t);
    return ' ';
  });
  text = text.replace(REMOVE, (m, phrase: string) => {
    const t = targetsOf(phrase, ctx.vocab);
    // "do not need a manual" removes a manual wish if there is one; if there is none, the state
    // applies it as "not manual" instead.
    if (/need|perlu|payah/.test(m) && t.length) {
      const ex = parseAsk(`not ${phrase}`, ctx.vocab).constraints
        .filter((c) => c.not || c.kind === 'term')
        .map((c): Constraint => (c.not ? { ...c, source: 'explicit' } : { ...c, id: `term!:${c.value}`, not: true, label: `without "${c.value}"`, source: 'explicit' }));
      if (ex.length) t[0].orExclude = ex;
    }
    removals.push(...t);
    return ' ';
  });

  // "nothing above RM120k" is a ceiling, "nothing below" a floor
  text = text.replace(/\b(?:nothing|not|none|no)\s+(?:above|over|more\s+than|exceeding|lebih\s+dari)\b/g, 'under')
    .replace(/\b(?:nothing|not|none|no)\s+(?:below|under|less\s+than|kurang\s+dari)\b/g, 'from');

  // Money talk.
  let salary: number | null = null;
  const sm = text.match(SALARY) || text.match(SALARY_AFTER);
  if (sm) {
    const v = parseFloat(sm[1]) * (sm[2] ? 1000 : 1);
    if (v >= 1000 && v <= 200000) { salary = Math.round(v); text = text.replace(sm[0], ' '); }
  }
  const budgetShift: 'up' | 'down' | null = BUDGET_UP.test(text) ? 'up' : BUDGET_DOWN.test(text) ? 'down' : null;
  let budgetDelta: number | null = null;
  if (budgetShift) {
    const dm = text.match(DELTA);
    if (dm) { budgetDelta = Math.round(parseFloat(dm[1]) * (dm[2] ? 1000 : 1)); text = text.replace(dm[0], ' '); }
    text = text.replace(BUDGET_UP, ' ').replace(BUDGET_DOWN, ' ');
  }

  // Bare answers: "8", "40k", "rm 50k".
  let bareNumber: number | null = null;
  const tb = text.replace(/[,.!?]/g, ' ').replace(/\s+/g, ' ').trim();
  const mm = tb.match(MONEY_ONLY);
  const cm = tb.match(COUNT_ONLY);
  if (cm && !/k|rm/.test(tb)) bareNumber = parseInt(cm[1], 10);
  else if (mm) bareNumber = Math.round(parseFloat(mm[1]) * (mm[2] === 'k' ? 1000 : mm[2] === 'm' ? 1000000 : 1));

  // "cheaper", "newer" than what was shown.
  const cmp = comparisons(text);
  text = cmp.text;

  // Head count.
  let peopleN: number | null = null;
  const p = people(text);
  if (p) { text = p.text; peopleN = p.n; notes.push({ key: p.how === 'counted' ? 'counted' : 'people', n: p.n }); }

  // Priorities, each with its own negation ("tak nak kereta besar").
  const priorities: PriorityPref[] = [];
  let family = false;
  // "cheap to run" is two wishes: fuel and upkeep
  text = text.replace(RUN_COST, () => {
    for (const key of ['fuel_economy', 'low_maintenance'] as Priority[]) if (!priorities.some((x) => x.key === key)) priorities.push({ key, polarity: 1, source: 'explicit' });
    return ' ';
  });
  const s0 = ` ${text} `;
  let s = s0;
  for (const ph of PRIORITY_PHRASES) {
    s = s.replace(ph.re, (m: string, ...args: unknown[]) => {
      const off = args[args.length - 2] as number;
      const before = s.slice(0, off + (m.startsWith(' ') ? 1 : 0));
      const neg = NEG_BEFORE.test(before);
      if (!priorities.some((x) => x.key === ph.key)) priorities.push({ key: ph.key, polarity: neg ? -1 : 1, source: 'explicit' });
      if (ph.key === 'family_use' && !neg) family = true;
      // "big enough for my family" is a space wish AND a family one
      if (!neg && ph.key !== 'family_use' && /family|keluarga/.test(m)) {
        family = true;
        if (!priorities.some((x) => x.key === 'family_use')) priorities.push({ key: 'family_use', polarity: 1, source: 'explicit' });
      }
      // "cheap" also tells the reader to sort by price, so it stays in the text
      return ph.key === 'cheap' ? m : (neg ? ' not-said ' : ' ');
    });
  }
  text = s.replace(/(?:^|\s)not-said(?=\s|$)/g, ' ');
  // A negator left with nothing after it ("tak nak" + a removed priority) is dropped.
  text = text.replace(new RegExp(`(?:^|\\s)${NEGATOR}\\s*$`), ' ');

  // Negation made plain for the filter reader: "do not want a Toyota" -> "not toyota",
  // "no toyota or honda" -> "not toyota not honda".
  text = ` ${text} `.replace(/\.(?!\d)/g, ' ').replace(NEG_ANY, ' not ').replace(/\s+/g, ' ');
  text = text.replace(/\bnot\s+(?:a\s+|an\s+|any\s+)?(?:warna|colou?r|kereta|car|cars|jenis|jenama|brand|model)\s+/g, 'not ');
  for (let i = 0; i < 3; i++) {
    text = text.replace(/\bnot\s+(?:a\s+|an\s+|any\s+)?([a-z0-9-]+)\s*(?:,|\bor\b|\band\b|\bnor\b|\batau\b|\bdan\b)\s+(?!not\b)([a-z0-9-]+)/g, (m, a: string, b: string) => {
      // only a list of the same kind: "no toyota or honda", not "not a toyota, auto"
      const kindOf = (w: string): string | undefined => parseAsk(w, ctx.vocab).constraints.find((c) => ['brand', 'colour', 'body', 'fuel', 'tx', 'model'].includes(c.kind))?.kind;
      const ka = kindOf(a); const kb = kindOf(b);
      const same = ka && kb && (ka === kb || (ka === 'brand' && kb === 'model') || (ka === 'model' && kb === 'brand'));
      return same ? `not ${a} and not ${b}` : m;
    });
  }

  // "not warna hitam" -> "not hitam"; "not white mpv" -> "not white and mpv" so the reader does not
  // swallow the word after a negated one
  text = text.replace(/,/g, ' ').replace(/\s+/g, ' ');
  text = text.replace(/\bnot\s+(?:a\s+|an\s+|any\s+)?([a-z0-9-]+)\s+(?!not\b|and\b|or\b)(?=[a-z0-9])/g, (m, a: string) => {
    const one = parseAsk(a, ctx.vocab).constraints.filter((c) => c.kind !== 'term');
    return one.length ? `not ${a} and ` : m;
  });
  const parsed = parseAsk(text.trim(), ctx.vocab);
  // "new driver" / "baru dapat lesen" are about the buyer, not the car
  const newCar = parsed.newHint && !/\b(?:new\s+(?:driver|job|licen[cs]e|baby|to)|baru\s+(?:dapat|kerja|lesen|beli|pindah|kahwin))\b/.test(full);
  const constraints: Constraint[] = [];
  for (const c0 of parsed.constraints) {
    let c: Constraint = { ...c0, source: 'explicit', confidence: 1 };
    // A need the reader still found becomes a priority (ranked, never filtered on).
    if (c.kind === 'need') {
      const key = NEED_TO_PRIORITY[c.value || ''];
      if (key && !priorities.some((x) => x.key === key)) priorities.push({ key, polarity: 1, source: 'explicit' });
      continue;
    }
    // "not alphard", "without sunroof": the reader only negates brands, colours, bodies, fuel, gearbox.
    if ((c.kind === 'term' || c.kind === 'model') && !c.not) {
      const word = (c.kind === 'term' ? c.value || '' : (c.model || '')).toLowerCase();
      if (word && new RegExp(`\\bnot\\s+(?:a\\s+|an\\s+|the\\s+|${(c.brand || '').toLowerCase() || 'x'}\\s+)?${word.replace(/[^a-z0-9 ]/g, '.')}\\b`).test(text)) {
        c = c.kind === 'term'
          ? { ...c, id: `term!:${c.value}`, not: true, label: `without "${c.value}"` }
          : { ...c, id: 'model!', not: true, label: `not ${c.brand} ${c.model}` };
      }
    }
    // A brand family the reader found through a typo fix it was not sure of: keep it, but say so.
    const unsure = unsureFixes.find((f) => [c.value, c.model, c.brand, c.group, ...(c.values || [])].some((v) => v && String(v).toLowerCase().includes(f.to)));
    if (unsure) c.confidence = 0.6;
    constraints.push(c);
  }
  if (parsed.family) family = true;
  // "something like an Alphard but cheaper": the same kind of car, not that car again.
  if (LIKE.test(full)) likeThat(constraints, cmp.found, full, ctx);
  // 10 to 12 people (vans): the filter reader stops at 9
  const big = peopleN != null && peopleN >= 10 ? peopleN : Number((text.match(/\b(1[0-2])\s*(?:-\s*)?(?:seaters?|seats?|tempat\s+duduk)\b/) || [])[1] || 0);
  if (big >= 10 && !constraints.some((c) => c.kind === 'seats')) {
    for (let i = constraints.length - 1; i >= 0; i--) if (constraints[i].kind === 'term' && constraints[i].value === String(big)) constraints.splice(i, 1);
    constraints.push({ id: 'seats', kind: 'seats', min: big, label: `${big}+ seats`, source: 'explicit', confidence: 1 });
  }
  // "what is a CVT", "is a hybrid good": the subject of a question is not a search filter,
  // unless the message also asks for cars ("what is a CVT, show me one under 80k").
  if (topic && topic.mode === 'define' && !newRequest && !SHOW_NOW.test(full)) {
    for (let i = constraints.length - 1; i >= 0; i--) {
      if (['tx', 'fuel', 'body', 'condition', 'hp', 'cc', 'mileage', 'term'].includes(constraints[i].kind)) constraints.splice(i, 1);
    }
    if (!constraints.length) priorities.length = 0;
  }
  // A seat count of 6+ means a family-sized car: no need for a "space" wish beside it.
  const seats = constraints.find((c) => c.kind === 'seats' && !c.not);
  if (seats && (seats.min || seats.exact || 0) >= 6) {
    const i = priorities.findIndex((x) => x.key === 'space' && x.polarity === 1);
    if (i >= 0) priorities.splice(i, 1);
  }

  // ── Intents ────────────────────────────────────────────────────────
  const intents: { intent: Intent; confidence: number }[] = [];
  const add = (intent: Intent, confidence: number): void => {
    const had = intents.find((x) => x.intent === intent);
    if (had) had.confidence = Math.max(had.confidence, confidence); else intents.push({ intent, confidence });
  };
  const hard = constraints.filter((c) => !c.not);
  const searchy = hard.length > 0 || priorities.length > 0 || peopleN != null || parsed.sort != null;
  if (reset) add('RESET', 0.95);
  if (greeted) add('GENERAL_GREETING', 0.9);
  if (thanked) add('THANKS', 0.9);
  if (human) add('DEALER_CONTACT', 0.95);
  if (more) add('MORE_RESULTS', 0.95);
  if (showNow) add('SHOW_NOW', 0.9);
  if (yesNo === 'yes') add('CONFIRM_YES', 0.9);
  if (yesNo === 'no') add('CONFIRM_NO', 0.85);
  if (topic) add(topic.intent, topic.mode === 'define' ? 0.9 : 0.85);
  // two named models can be compared before anything has been shown
  const twoModels = constraints.some((c) => c.kind === 'model' && !c.not && (c.models?.length || 0) > 1);
  if (reference?.type === 'pair' || (asksCompare && (hasResults || twoModels) && !topic)) add('COMPARE_VEHICLES', reference ? 0.95 : 0.6);
  else if (reference) add(/seller|dealer|penjual|contact|book|view|hubungi/.test(full) ? 'DEALER_CONTACT' : AFFORD.test(full) ? 'AFFORDABILITY' : 'VEHICLE_DETAILS', 0.9);
  if (salary != null || (AFFORD.test(full) && !topic)) add('AFFORDABILITY', salary != null ? 0.9 : 0.75);
  if (removals.length) add('REMOVE_PREFERENCE', 0.9);
  if (correction || budgetShift || cmp.found.length) add('MODIFY_SEARCH', 0.85);
  if (searchy) {
    const onlyPrice = hard.length > 0 && hard.every((c) => c.kind === 'price') && !priorities.length && peopleN == null;
    if (family || peopleN != null || priorities.some((x) => x.key === 'family_use')) add('FAMILY_SEARCH', 0.9);
    else if (onlyPrice) add('BUDGET_SEARCH', 0.9);
    else add('SEARCH_VEHICLE', 0.85);
  }
  if (!intents.length && bareNumber != null) add(prev.pending ? 'MODIFY_SEARCH' : 'UNKNOWN', prev.pending ? 0.8 : 0.4);
  if (!intents.length && answerAny) add('MODIFY_SEARCH', 0.7);

  // How much of the message was understood: content words the reader could not place lower it.
  const content = rest.split(/\s+/).filter((w) => w.length > 2).length || 1;
  const ignoredWords = parsed.ignored.filter((w) => w.length > 2);
  let confidence = intents.length ? Math.max(...intents.map((x) => x.confidence)) : 0.2;
  if (searchy) confidence = Math.min(confidence, Math.max(0.35, 1 - ignoredWords.length / content));
  if (unsureFixes.length) confidence = Math.min(confidence, 0.6);
  if (!intents.length) add('UNKNOWN', 0.2);
  intents.sort((a, b) => b.confidence - a.confidence);

  return {
    raw: raw0, text: text.trim(), lang, intents, constraints, priorities, sort: parsed.sort, removals, reference,
    compare: cmp.found, topic: topic ? topic.key : null, correction, isNewRequest: newRequest, budgetShift, budgetDelta,
    yesNo, answerAny, showNow, bareNumber, salary, newCar, people: peopleN, family, greeted, thanked, human, reset, more,
    notes, ignored: parsed.ignored, confidence, unsureFixes,
  };
}

/** True when a topic key exists (tests). */
export const hasTopic = (key: string): boolean => TOPICS.some((t) => t.key === key);
