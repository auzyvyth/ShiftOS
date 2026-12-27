// The Drevo car assistant engine (ASK-4): one buyer message + the conversation so far -> the reply
// and the next state. Deterministic, no AI, no network: the cars come from the loaded stock
// (Context.rows), so it can only ever show cars that are listed, at their real listed price.
//
//   handleMessage(text, state, ctx)  a typed message
//   handleAction(action, state, ctx) a tapped button ("Show 4 more", "Without 7+ seats")
//   termsNeeded(text, state, ctx)    feature words ("sunroof") whose listing ids must be loaded first
//
// The order of decisions in handleMessage, each one ending the turn:
//   empty -> start over -> a person -> an open question being answered -> a bare number ->
//   manners only -> "more" -> a car already shown (details, compare, contact, afford) ->
//   a general question -> pay / affordability -> the search (ask a question, or show cars).
import { priceForMonthly, testRow, PASS } from '../../utils/askCar.js';
import type { Constraint, Row } from '../../utils/askCar.js';
import { calcMonthly, defaultEir } from '../../utils/financing.js';
import { maxMonthlyFromPay } from '../../utils/liveMaths.js';
import { understand } from './understand.ts';
import {
  initialState, freshSearch, applySearch, applyRemovals, slotConstraint, seenOf, mergeConstraints, isFilled,
} from './state.ts';
import { search } from './search.ts';
import type { Outcome } from './search.ts';
import { nextQuestion } from './dialogue.ts';
import { topicLines, TOPICS } from './knowledge.ts';
import {
  say, labelOf, summaryOf, priorityWords, missingWords, joinList, ACTION_LABELS, FIELD_LABELS, fill,
} from './copy.ts';
import type {
  Action, Context, ConversationState, Decision, Lang, Note, Reply, Slot, TurnResult, Understanding,
} from './types.ts';

export { initialState };
export const PER_REPLY = 4;
const fmt = (n: number): string => Math.round(n).toLocaleString('en-MY');

// ── Small builders ───────────────────────────────────────────────────
function begin(state: ConversationState | null | undefined, ctx: Context): ConversationState {
  const base = state && state.v === 2 ? state : initialState(ctx.uiLang || 'en');
  return { ...base, lastVariant: { ...base.lastVariant }, asked: [...base.asked], open: [...base.open], turn: base.turn + 1 };
}
const reply = (lines: string[], extra: Partial<Reply> = {}): Reply => {
  const ls = lines.filter(Boolean);
  return { text: ls.join(' '), lines: ls, cars: [], actions: [], handoff: '', ...extra };
};
const act = (s: ConversationState, key: string, vars: Record<string, string | number> = {}): string => fill(ACTION_LABELS[s.lang][key], vars);
const human = (s: ConversationState): Action => ({ kind: 'human', label: act(s, 'human') });
const done = (state: ConversationState, r: Reply, decision: Decision, u: Understanding | null): TurnResult => {
  const handoff = state.constraints.length || state.priorities.length
    ? summaryOf(state.constraints, 'en') + (state.priorities.length ? `${state.constraints.length ? '; ' : ''}${state.priorities.map((p) => (p.polarity === 1 ? '' : 'not ') + p.key.replace('_', ' ')).join(', ')}` : '')
    : '';
  state.summary = handoff;
  return { state, reply: { ...r, handoff: r.handoff || handoff }, understanding: u, decision };
};
const rowOf = (ctx: Context, id: string | null | undefined): Row | undefined => (id ? ctx.rows.find((r) => r.id === id) : undefined);
const carName = (r: Row): string => [r.year, r.canon?.matched ? r.canon.brand : r.brand, r.canon?.matched ? r.canon.model : r.model].filter(Boolean).join(' ');

function noteLines(s: ConversationState, notes: Note[]): string[] {
  const out: string[] = [];
  for (const n of notes) {
    if (n.key === 'fixed' && n.fixes?.length) out.push(say(s, 'fixed', { list: joinList(n.fixes.map((f) => `"${f.from}" as "${f.to}"`), s.lang) }));
    else if (n.key === 'newSearch') out.push(say(s, 'newSearch'));
    else if (n.key === 'budgetChanged' && n.to != null && n.from != null) out.push(say(s, 'budgetChanged', { to: fmt(n.to), from: fmt(n.from) }));
    else if (n.key === 'removed' && n.labels?.length) out.push(say(s, 'removed', { what: joinList(n.labels, s.lang) }));
    else if (n.key === 'excluded' && n.labels?.length) out.push(say(s, 'excluded', { what: joinList(n.labels.map((l) => l.replace(/^not /, s.lang === 'ms' ? 'bukan ' : 'no ')), s.lang) }));
  }
  return out;
}

// ── Showing cars ─────────────────────────────────────────────────────
function present(s: ConversationState, ctx: Context, out: Outcome, pre: string[], u: Understanding | null): TurnResult {
  const lines = [...pre];
  const actions: Action[] = [];
  s.results = out.matches.map((r) => r.id);
  s.maybes = out.maybes.map((m) => m.row.id);
  s.presented = true;
  s.pending = null;
  s.selectedId = null;
  const what = summaryOf(s.constraints, s.lang);
  if (what) lines.push(say(s, 'understood', { what }));
  if (out.dropped.length) lines.push(say(s, 'dropped', { words: joinList(out.dropped.map((w) => `"${w}"`), s.lang) }));
  let cars: string[] = [];
  let decision: Decision;
  if (out.newCars) lines.push(say(s, 'results.newCars'));
  if (out.matches.length) {
    decision = 'results';
    // STOCK-VS-CATALOGUE: new-car model cards are a catalogue, so they are never counted out loud as cars.
    const models = out.matches.filter((r) => r.is_model_card).length;
    const units = out.matches.length - models;
    if (!models) lines.push(units === 1 ? say(s, 'results.one') : say(s, 'results.many', { n: units }));
    else if (!units) lines.push(models === 1 ? say(s, 'results.oneModel') : say(s, 'results.models', { n: models }));
    else lines.push(say(s, 'results.mixed', { c: units, m: models }));
    if (s.priorities.length && !s.sort && out.matches.length > 1) lines.push(say(s, 'results.ranked', { by: priorityWords(s) }));
    cars = s.results.slice(0, PER_REPLY);
    s.shown = cars.length;
    s.seen = seenOf(out.matches.slice(0, Math.max(PER_REPLY, cars.length)));
    if (out.maybes.length) {
      lines.push(say(s, 'results.alsoMaybe', { n: out.maybes.length, missing: missingWords(out.maybes.flatMap((m) => m.missing), s.lang) }));
    }
    const left = s.results.length - s.shown;
    if (left > 0) actions.push({ kind: 'more', label: act(s, 'more', { n: Math.min(PER_REPLY, left) }) });
    if (out.maybes.length) actions.push({ kind: 'maybes', label: act(s, 'maybes', { n: out.maybes.length }) });
  } else if (out.maybes.length) {
    decision = 'maybes';
    lines.push(say(s, 'maybes.intro', { n: out.maybes.length, missing: missingWords(out.maybes.flatMap((m) => m.missing), s.lang) }));
    s.results = s.maybes; s.maybes = [];
    cars = s.results.slice(0, PER_REPLY);
    s.shown = cars.length;
    s.seen = seenOf(out.maybes.slice(0, PER_REPLY).map((m) => m.row));
    const left = s.results.length - s.shown;
    if (left > 0) actions.push({ kind: 'more', label: act(s, 'more', { n: Math.min(PER_REPLY, left) }) });
  } else {
    decision = 'none';
    s.shown = 0;
    // ONE line (ASK-6): the nearest-cars header when cars follow, else what rules it out, else the cheapest, else the plain "nothing".
    const top = out.blockers[0];
    const c = top ? s.constraints.find((x) => x.id === top.id) : undefined;
    // A named brand or model that nothing listed carries is said by name, with that brand's other cars.
    const gone = s.constraints.find((x) => (x.kind === 'brand' || x.kind === 'model') && !x.not && !ctx.rows.some((r) => testRow(x, r) === PASS));
    const sameBrand = gone?.kind === 'model' && gone.brand
      ? search({ ...s, constraints: s.constraints.map((x) => (x === gone ? { id: 'brand', kind: 'brand' as const, value: gone.brand, label: gone.brand || '' } : x)) }, ctx).matches.slice(0, 3)
      : [];
    if (gone) {
      lines.push(say(s, 'none.unlisted', { x: labelOf(gone, s.lang) }));
      if (sameBrand.length) {
        lines.push(say(s, 'none.sameBrand', { brand: gone.brand || '' }));
        cars = sameBrand.map((r) => r.id);
      } else if (out.nearest && c === gone) {
        lines.push(say(s, 'none.nearest', { label: labelOf(c, s.lang) }));
        cars = out.nearest.ids;
      }
    } else if (out.nearest && c) {
      lines.push(say(s, 'none.nearest', { label: labelOf(c, s.lang) }));
      cars = out.nearest.ids;
    } else if (top && c && out.applied.length > 1) lines.push(say(s, 'none.blocker', { label: labelOf(c, s.lang), n: top.count }));
    else if (out.closestPrice != null) lines.push(say(s, 'none.closestPrice', { p: fmt(out.closestPrice) }));
    else lines.push(say(s, 'none.intro'));
    for (const b of out.blockers.slice(0, 2)) {
      const bc = s.constraints.find((x) => x.id === b.id);
      if (bc && out.applied.length > 1) actions.push({ kind: 'without', id: b.id, label: act(s, 'without', { label: labelOf(bc, s.lang), n: b.count }) });
    }
    actions.push(human(s));
  }
  if (decision !== 'none' && s.constraints.length + s.priorities.length > 0) actions.push({ kind: 'reset', label: act(s, 'reset') });
  return done(s, reply(lines, { cars, actions }), decision, u);
}

function ask(s: ConversationState, slot: Slot, out: Outcome, pre: string[], u: Understanding | null): TurnResult {
  s.asked = [...s.asked, slot];
  s.pending = { type: 'slot', slot };
  const lines = [...pre];
  const pool = out.matches.length + out.maybes.length;
  const anyModel = [...out.matches, ...out.maybes.map((m) => m.row)].some((r) => r.is_model_card);
  if (s.asked.length > 1 && pool > 0) lines.push(say(s, anyModel ? 'ask.countOptions' : 'ask.count', { n: pool }));
  lines.push(say(s, `ask.${slot}`));
  const actions: Action[] = [];
  if (slot === 'transmission') {
    actions.push({ kind: 'say', label: act(s, 'auto'), text: s.lang === 'ms' ? 'automatik' : 'automatic' });
    actions.push({ kind: 'say', label: act(s, 'manual'), text: 'manual' });
    actions.push({ kind: 'say', label: act(s, 'any'), text: s.lang === 'ms' ? 'mana-mana' : 'any' });
  }
  actions.push({ kind: 'say', label: act(s, 'show'), text: s.lang === 'ms' ? 'tunjuk terus' : 'just show me' });
  return done(s, reply(lines, { actions }), 'ask', u);
}

/** Search what the state describes, then ask the next question or show the cars. */
function searchAndAnswer(s: ConversationState, ctx: Context, pre: string[], u: Understanding | null): TurnResult {
  const out = search(s, ctx);
  const q = nextQuestion(s, u, out);
  if (q) return ask(s, q, out, pre, u);
  return present(s, ctx, out, pre, u);
}

// ── Cars already shown ───────────────────────────────────────────────
function pickCars(s: ConversationState, u: Understanding): string[] {
  const ref = u.reference;
  if (!ref) return [];
  const list = s.results;
  if (ref.type === 'ordinal') return list[ref.index] ? [list[ref.index]] : [];
  if (ref.type === 'last') return list.length ? [list[Math.min(s.shown, list.length) - 1]] : [];
  if (ref.type === 'pronoun') return s.selectedId ? [s.selectedId] : [];
  return ref.indices.map((i) => list[i]).filter(Boolean);
}

const FIELDS: (keyof Row)[] = ['selling_price', 'year', 'mileage', 'transmission', 'fuel_type', 'body_type', 'seats', 'engine_cc', 'horsepower', 'colour', 'state', 'condition', 'previous_owners'];
function fieldValue(r: Row, k: keyof Row, lang: Lang): string | null {
  const v = r[k];
  if (v == null || v === '') return null;
  switch (k) {
    case 'selling_price': return `RM ${fmt(Number(v))}`;
    case 'mileage': return `${fmt(Number(v))} km`;
    case 'engine_cc': return `${fmt(Number(v))} cc`;
    case 'horsepower': return `${v} hp`;
    case 'condition': return v === 'recon' ? 'Recon' : v === 'used' ? (lang === 'ms' ? 'Terpakai' : 'Used') : String(v);
    default: return String(v);
  }
}
const fieldLabel = (k: keyof Row, lang: Lang): string => FIELD_LABELS[lang][k === 'selling_price' ? 'price' : String(k)] || String(k);

function details(s: ConversationState, ctx: Context, id: string, u: Understanding): TurnResult {
  const r = rowOf(ctx, id);
  if (!r) return done(s, reply([say(s, 'details.none')]), 'details', u);
  s.selectedId = id;
  const rows: { label: string; value: string }[] = [];
  const missing: string[] = [];
  for (const k of FIELDS) {
    const v = fieldValue(r, k, s.lang);
    if (v == null) { if (k !== 'previous_owners' && k !== 'condition') missing.push(fieldLabel(k, s.lang).toLowerCase()); continue; }
    rows.push({ label: fieldLabel(k, s.lang), value: v });
  }
  const lines = [`${carName(r)}${r.variant ? ` ${r.variant}` : ''}.`, say(s, 'details.intro')];
  if (missing.length) lines.push(say(s, 'details.missing', { what: joinList(missing, s.lang) }));
  lines.push(say(s, 'details.after'));
  return done(s, reply(lines, { cars: [id], details: { id, rows, missing } }), 'details', u);
}

function compareCars(s: ConversationState, ctx: Context, ids: string[], u: Understanding): TurnResult {
  const rows = ids.map((id) => rowOf(ctx, id)).filter((r): r is Row => !!r);
  if (rows.length < 2) return done(s, reply([say(s, 'compare.need')]), 'compare', u);
  const table = FIELDS.map((k) => ({ label: fieldLabel(k, s.lang), values: rows.map((r) => fieldValue(r, k, s.lang) || '–') }))
    .filter((row) => row.values.some((v) => v !== '–'));
  const head = rows.map((r) => carName(r)).join(' vs ');
  return done(s, reply([say(s, 'compare.intro'), head], { cars: rows.map((r) => r.id), compare: { ids: rows.map((r) => r.id), rows: table } }), 'compare', u);
}

function affordCar(s: ConversationState, ctx: Context, id: string, u: Understanding): TurnResult {
  const r = rowOf(ctx, id);
  const price = r ? Number(r.selling_price) : NaN;
  if (!r || !Number.isFinite(price) || price <= 0) return done(s, reply([say(s, 'details.none')]), 'affordability', u);
  s.selectedId = id;
  const m = calcMonthly(price, r);
  if (!m) return done(s, reply([say(s, 'details.none')]), 'affordability', u);
  const rate = defaultEir(r); // RATE-ONE: the sentence quotes the rate the maths used
  const pay = u.salary ?? s.pay;
  if (pay) {
    s.pay = pay;
    return done(s, reply([say(s, 'afford.car', { car: carName(r), price: fmt(price), m: fmt(m), pay: fmt(pay), pct: Math.round((m / pay) * 100), r: rate })], { cars: [id] }), 'affordability', u);
  }
  s.pending = { type: 'salary' };
  return done(s, reply([say(s, 'afford.carNoPay', { car: carName(r), price: fmt(price), m: fmt(m), r: rate })], { cars: [id] }), 'affordability', u);
}

/** Salary -> a budget the buyer confirms before it is searched. */
function budgetFromPay(s: ConversationState, pay: number, u: Understanding, pre: string[] = []): TurnResult {
  s.pay = pay;
  const monthly = maxMonthlyFromPay(pay);
  const max = monthly ? priceForMonthly(monthly) : null;
  if (!monthly || !max) return done(s, reply([...pre, say(s, 'ask.salary')]), 'affordability', u);
  const c: Constraint = { id: 'price', kind: 'price', max, label: `up to RM ${fmt(max)}`, source: 'inferred' };
  s.pending = { type: 'confirm', what: 'budgetFromSalary', constraints: [c], label: `RM ${fmt(max)}` };
  const yesNo: Action[] = [{ kind: 'yes', label: act(s, 'yes') }, { kind: 'no', label: act(s, 'no') }];
  return done(s, reply([...pre, say(s, 'confirm.salary', { pay: fmt(pay), m: fmt(monthly), max: fmt(max) })], { actions: yesNo }), 'confirm', u);
}

// ── The turn ─────────────────────────────────────────────────────────
const SEARCH = new Set(['SEARCH_VEHICLE', 'FAMILY_SEARCH', 'BUDGET_SEARCH', 'MODIFY_SEARCH', 'REMOVE_PREFERENCE']);
const VAGUE_CAR = /\b(?:car|cars|kereta|vehicle|kenderaan|ride|wheels)\b/;
const hasIntent = (u: Understanding, i: string): boolean => u.intents.some((x) => x.intent === i);

export function handleMessage(text: string, state: ConversationState | null | undefined, ctx: Context, opts: { keepLang?: boolean } = {}): TurnResult {
  let s = begin(state, ctx);
  const raw = String(text == null ? '' : text).trim();
  if (!raw) return done(s, reply([say(s, 'unclear')]), 'unclear', null);
  const u = understand(raw, s, ctx);
  if (!opts.keepLang) s.lang = u.lang;
  const searchy = u.intents.some((x) => SEARCH.has(x.intent)) || u.constraints.length > 0 || u.priorities.length > 0;

  // Start over.
  if (u.reset && !searchy) {
    s = freshSearch(s);
    return done(s, reply([say(s, 'reset')]), 'reset', u);
  }
  if (u.reset) s = freshSearch(s);

  // A person.
  if (u.human) return done(s, reply([say(s, 'human')], { actions: [human(s)] }), 'human', u);

  // An open question being answered.
  const pending = s.pending;
  if (pending) {
    if (pending.type === 'confirm') {
      if (u.yesNo === 'yes') {
        s.pending = null;
        s.constraints = mergeConstraints(s.constraints, pending.constraints);
        return searchAndAnswer(s, ctx, [], u);
      }
      if (u.yesNo === 'no') {
        s.pending = null;
        if (pending.what === 'budgetFromSalary') return done(s, reply([say(s, 'ask.budget')]), 'ask', u);
        return s.constraints.length || s.priorities.length ? searchAndAnswer(s, ctx, [], u) : done(s, reply([say(s, 'unclear')]), 'unclear', u);
      }
      s.pending = null; // anything else: they moved on
    } else if (pending.type === 'slot') {
      if (u.answerAny || (u.yesNo === 'no' && pending.slot === 'transmission')) {
        s.pending = null;
        s.open = [...s.open, pending.slot];
        return searchAndAnswer(s, ctx, [], u);
      }
      if (u.bareNumber != null && !u.constraints.length) {
        const c = slotConstraint(pending.slot, u.bareNumber);
        if (c) {
          s.pending = null;
          s.constraints = mergeConstraints(s.constraints, [c]);
          return searchAndAnswer(s, ctx, [], u);
        }
      }
      if (u.showNow) {
        s.pending = null;
        return present(s, ctx, search(s, ctx), [], u);
      }
      s.pending = null; // a worded answer ("8 people", "RM40k", "auto") goes through the search below
    } else if (pending.type === 'budgetAmount') {
      s.pending = null;
      const said = u.constraints.find((c) => c.kind === 'price');
      const n = said?.max ?? (u.bareNumber != null ? (u.bareNumber < 1000 ? u.bareNumber * 1000 : u.bareNumber) : null);
      if (n) {
        const c: Constraint = { id: 'price', kind: 'price', max: n, label: `up to RM ${fmt(n)}`, source: 'explicit' };
        const from = s.constraints.find((x) => x.kind === 'price' && !x.not)?.max;
        s.constraints = mergeConstraints(s.constraints, [c]);
        const pre = from ? [say(s, 'budgetChanged', { to: fmt(n), from: fmt(from) })] : [];
        return searchAndAnswer(s, ctx, pre, u);
      }
    } else if (pending.type === 'salary') {
      s.pending = null;
      const pay = u.salary ?? (u.bareNumber != null && u.bareNumber >= 1000 ? u.bareNumber : u.bareNumber != null && u.bareNumber < 100 ? u.bareNumber * 1000 : null);
      if (pay) {
        if (s.selectedId) return affordCar(s, ctx, s.selectedId, { ...u, salary: pay });
        return budgetFromPay(s, pay, u);
      }
    }
  }

  // A bare number with no question open: ask what it is.
  if (u.bareNumber != null && !u.constraints.length && !u.people && !searchy) {
    const n = u.bareNumber;
    const yesNo: Action[] = [{ kind: 'yes', label: act(s, 'yes') }, { kind: 'no', label: act(s, 'no') }];
    if (n >= 2 && n <= 12) {
      const c = slotConstraint('seats', n);
      if (c) { s.pending = { type: 'confirm', what: 'seats', constraints: [c], label: String(n) }; return done(s, reply([say(s, 'confirm.seats', { n })], { actions: yesNo }), 'confirm', u); }
    }
    const c = slotConstraint('budget', n);
    if (c && c.max) { s.pending = { type: 'confirm', what: 'budget', constraints: [c], label: fmt(c.max) }; return done(s, reply([say(s, 'confirm.budget', { n: fmt(c.max) })], { actions: yesNo }), 'confirm', u); }
    return done(s, reply([say(s, 'unclear')], { actions: [human(s)] }), 'unclear', u);
  }

  // Manners only.
  if (!searchy && !u.more && !u.reference && !u.topic && u.salary == null && !hasIntent(u, 'AFFORDABILITY') && !hasIntent(u, 'COMPARE_VEHICLES')) {
    if (u.thanked) return done(s, reply([say(s, 'thanks')]), 'thanks', u);
    if (u.greeted) return done(s, reply([say(s, s.turn <= 1 ? 'hello' : 'greet')]), 'greet', u);
  }

  // More of the same list.
  if (u.more && !searchy) return more(s, ctx, u);

  // "supra or gr86, which has more power": one listed car of each, side by side.
  const named = u.constraints.find((x) => x.kind === 'model' && !x.not && (x.models?.length || 0) > 1);
  if (named?.models && hasIntent(u, 'COMPARE_VEHICLES')) {
    const rows = named.models.map((m) => ctx.rows.filter((r) => testRow({ ...named, models: undefined, brand: m.brand, model: m.model }, r) === PASS)
      .sort((a, b) => Number(!!a.is_model_card) - Number(!!b.is_model_card) || Number(b.horsepower || 0) - Number(a.horsepower || 0))[0]).filter((r): r is Row => !!r);
    if (rows.length >= 2) {
      s = applySearch(s, u).state;
      s.results = rows.map((r) => r.id); s.maybes = []; s.shown = rows.length; s.presented = true; s.pending = null;
      return compareCars(s, ctx, s.results.slice(0, 3), u);
    }
  }

  // A car already shown.
  const picked = pickCars(s, u);
  if (hasIntent(u, 'COMPARE_VEHICLES') && !u.topic) {
    if (picked.length >= 2) return compareCars(s, ctx, picked, u);
    if (s.results.length < 2) return done(s, reply([say(s, s.results.length ? 'compare.one' : 'compare.need')]), 'compare', u);
    if (s.results.length >= 2 && !u.reference) return compareCars(s, ctx, s.results.slice(0, 2), u);
  }
  if (picked.length === 1) {
    const id = picked[0];
    if (hasIntent(u, 'DEALER_CONTACT')) {
      s.selectedId = id;
      return done(s, reply([say(s, 'contact.car')], { cars: [id] }), 'details', u);
    }
    if (hasIntent(u, 'AFFORDABILITY')) return affordCar(s, ctx, id, u);
    if (!searchy || hasIntent(u, 'VEHICLE_DETAILS')) return details(s, ctx, id, u);
  }

  // Money: a take-home pay, or "can I afford".
  if (u.salary != null && !u.constraints.some((c) => c.kind === 'price')) {
    if (s.selectedId && hasIntent(u, 'AFFORDABILITY') && !searchy) return affordCar(s, ctx, s.selectedId, u);
    return budgetFromPay(s, u.salary, u);
  }

  // A general question. If it also carries a search, answer it first, then search.
  const topicPre: string[] = [];
  if (u.topic) {
    const lines = topicLines(u.topic, s.lang);
    const t = TOPICS.find((x) => x.key === u.topic);
    if (!searchy) {
      if (t?.intent === 'AFFORDABILITY' && !u.salary) s.pending = { type: 'salary' };
      const extra = t?.intent === 'GENERAL_AUTOMOTIVE_QUESTION' && !s.constraints.length ? [say(s, 'knowledge.after')] : [];
      const actions: Action[] = t?.intent === 'DEALER_CONTACT' && (u.topic === 'tradein' || u.topic === 'warranty') ? [human(s)] : [];
      return done(s, reply([...lines, ...extra], { actions }), 'knowledge', u);
    }
    topicPre.push(...lines);
  }
  if (hasIntent(u, 'AFFORDABILITY') && !searchy) {
    s.pending = { type: 'salary' };
    return done(s, reply([say(s, 'ask.salary')]), 'affordability', u);
  }

  // The search.
  if (searchy || (u.isNewRequest && VAGUE_CAR.test(u.text))) {
    // filters read through an unsure typo fix wait for a yes
    const unsure = u.constraints.filter((c) => (c.confidence ?? 1) < 1);
    const sure: Understanding = unsure.length ? { ...u, constraints: u.constraints.filter((c) => (c.confidence ?? 1) >= 1) } : u;
    const applied = applySearch(s, sure);
    s = applied.state;
    if (u.newCar) s.wantsNew = true;
    if (u.constraints.some((x) => x.kind === 'condition' && !x.not)) s.wantsNew = false;
    if (!s.intent) s.intent = 'SEARCH_VEHICLE';
    const pre = [...topicPre, ...noteLines(s, [...u.notes.filter((n) => n.key === 'fixed' && !unsure.length), ...applied.notes])];
    if (u.notes.some((n) => n.key === 'counted')) pre.push(say(s, 'counted', { n: u.people || 0 }));
    if (unsure.length) {
      const fix = u.unsureFixes[0];
      s.pending = { type: 'confirm', what: 'typo', constraints: unsure, label: fix ? fix.to : labelOf(unsure[0], s.lang) };
      return done(s, reply([...pre, say(s, 'confirm.typo', { x: labelOf(unsure[0], s.lang) })], { actions: [{ kind: 'yes', label: act(s, 'yes') }, { kind: 'no', label: act(s, 'no') }] }), 'confirm', u);
    }
    if (applied.needsAmount) {
      s.pending = { type: 'budgetAmount', direction: applied.needsAmount };
      return done(s, reply([...pre, say(s, `ask.budgetAmount.${applied.needsAmount}`)]), 'ask', u);
    }
    // Only a removal, and it removed nothing: say so rather than re-show the same list.
    if (!applied.changed && hasIntent(u, 'REMOVE_PREFERENCE') && !u.constraints.length && !u.priorities.length) {
      return done(s, reply([...pre, say(s, 'removed.nothing')]), 'removed', u);
    }
    if (!s.constraints.length && !s.priorities.length && !s.intent) return done(s, reply([say(s, 'unclear')]), 'unclear', u);
    if (s.turn <= 1 && !s.constraints.length && s.intent && !isFilled(s, 'budget')) pre.unshift(say(s, 'vague'));
    if (u.showNow) return present(s, ctx, search(s, ctx), pre, u);
    return searchAndAnswer(s, ctx, pre, u);
  }

  if (u.showNow && (s.constraints.length || s.priorities.length)) return present(s, ctx, search(s, ctx), [], u);
  return done(s, reply([say(s, 'unclear')], { actions: [human(s)] }), 'unclear', u);
}

function more(s: ConversationState, ctx: Context, u: Understanding | null): TurnResult {
  if (!s.results.length) return done(s, reply([say(s, s.constraints.length ? 'more.none' : 'more.nothing')]), 'more', u);
  const next = s.results.slice(s.shown, s.shown + PER_REPLY);
  if (!next.length) return done(s, reply([say(s, 'more.none')], { actions: [{ kind: 'reset', label: act(s, 'reset') }] }), 'more', u);
  s.shown += next.length;
  const left = s.results.length - s.shown;
  const actions: Action[] = left > 0 ? [{ kind: 'more', label: act(s, 'more', { n: Math.min(PER_REPLY, left) }) }] : [];
  if (s.maybes.length) actions.push({ kind: 'maybes', label: act(s, 'maybes', { n: s.maybes.length }) });
  void ctx;
  return done(s, reply([say(s, 'more.intro')], { cars: next, actions }), 'more', u);
}

export type TapAction = { kind: 'more' } | { kind: 'maybes' } | { kind: 'without'; id: string } | { kind: 'reset' } | { kind: 'human' };

/** A tapped button. ("say" buttons are sent as messages with keepLang.) */
export function handleAction(a: TapAction, state: ConversationState | null | undefined, ctx: Context): TurnResult {
  let s = begin(state, ctx);
  if (a.kind === 'more') return more(s, ctx, null);
  if (a.kind === 'human') return done(s, reply([say(s, 'human')], { actions: [human(s)] }), 'human', null);
  if (a.kind === 'reset') { s = freshSearch(s); return done(s, reply([say(s, 'reset')]), 'reset', null); }
  if (a.kind === 'maybes') {
    const ids = s.maybes;
    const out = search(s, ctx);
    const rows = out.maybes;
    s.results = ids; s.maybes = []; s.shown = Math.min(PER_REPLY, ids.length);
    const lines = [say(s, 'maybes.list', { missing: missingWords(rows.flatMap((m) => m.missing), s.lang) })];
    const left = ids.length - s.shown;
    return done(s, reply(lines, { cars: ids.slice(0, PER_REPLY), actions: left > 0 ? [{ kind: 'more', label: act(s, 'more', { n: Math.min(PER_REPLY, left) }) }] : [] }), 'maybes', null);
  }
  // without
  const c = s.constraints.find((x) => x.id === a.id);
  const r = applyRemovals(s, c ? [{ kind: c.kind, value: c.value || c.model || (c.values ? c.values[0] : undefined) }] : []);
  s = { ...r.state, constraints: s.constraints.filter((x) => x.id !== a.id) };
  const pre = c ? [say(s, 'removed', { what: labelOf(c, s.lang) })] : [];
  return present(s, ctx, search(s, ctx), pre, null);
}

/** Feature words ("sunroof") this message would search for, so their listing ids can be loaded. */
export function termsNeeded(text: string, state: ConversationState | null | undefined, ctx: Context): string[] {
  const s = begin(state, ctx);
  const u = understand(text, s, ctx);
  const applied = applySearch(u.reset ? freshSearch(s) : s, u);
  return Array.from(new Set(applied.state.constraints.filter((c) => c.kind === 'term').map((c) => c.value || '')))
    .filter((w) => w && !(ctx.termIds && ctx.termIds.has(w)));
}
