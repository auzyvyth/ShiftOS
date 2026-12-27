// Step 3 (ASK-4): the conversation's memory. Pure functions: (state, what the message said) ->
// the next state. Rules it keeps:
//  * Nothing the buyer said is forgotten unless they changed it, removed it or started over.
//  * A new value of the same kind REPLACES the old one ("RM40k" then "make it RM50k").
//  * An exclusion beats a wish ("Toyota" then "no Toyota" leaves only the exclusion).
//  * Every filter records where it came from: 'explicit' (said), 'inferred' (worked out, e.g.
//    from a salary) or 'temporary' ("something cheaper", replaced by the next real value).
import type { Constraint, Row } from '../../utils/askCar.js';
import type {
  CompareKey, ConversationState, Lang, Note, Pending, Priority, PriorityPref, Removal, Seen, Slot, Sort, Understanding,
} from './types.ts';

export function initialState(lang: Lang = 'en'): ConversationState {
  return {
    v: 2, intent: null, constraints: [], priorities: [], sort: null, pending: null, asked: [], open: [],
    results: [], maybes: [], shown: 0, presented: false, selectedId: null, seen: null, lang, pay: null, turn: 0, lastVariant: {}, summary: '',
  };
}

/** A fresh search keeps the language and the phrasing memory, nothing else. */
export function freshSearch(s: ConversationState): ConversationState {
  return { ...initialState(s.lang), turn: s.turn, lastVariant: s.lastVariant, pay: s.pay };
}

// ── Constraints ──────────────────────────────────────────────────────
const slotOf = (c: Constraint): string => (c.kind === 'term' ? c.id : `${c.kind}${c.not ? '!' : ''}`);
const valuesOf = (c: Constraint): string[] => (c.values ? c.values : [c.value, c.brand].filter((x): x is string => !!x));
const lc = (x: string | undefined | null): string => String(x || '').toLowerCase();

/** Does the new filter `n` replace the old filter `c`? */
function replaces(n: Constraint, c: Constraint): boolean {
  if (slotOf(n) === slotOf(c)) return true;
  // a brand and a model replace each other ("Honda" then "a Civic")
  if (!n.not && !c.not && ((n.kind === 'brand' && c.kind === 'model') || (n.kind === 'model' && c.kind === 'brand'))) return true;
  // "Proton" after "not Proton": the buyer changed their mind
  if (!n.not && c.not && n.kind === c.kind && valuesOf(c).some((v) => valuesOf(n).map(lc).includes(lc(v)))) return true;
  if (!n.not && c.not && n.kind === 'model' && c.kind === 'brand' && (c.values || []).map(lc).includes(lc(n.brand))) return true;
  // "no Toyota" after "Toyota" (or a Toyota model): the wish goes
  if (n.not && !c.not && n.kind === c.kind && valuesOf(n).some((v) => valuesOf(c).map(lc).includes(lc(v)))) return true;
  if (n.not && n.kind === 'brand' && !c.not && c.kind === 'model' && valuesOf(n).map(lc).includes(lc(c.brand))) return true;
  return false;
}

/** Merge new filters into old ones. Two exclusions of one kind add up ("no Toyota", then "no Honda"). */
export function mergeConstraints(prev: Constraint[], next: Constraint[]): Constraint[] {
  let kept = [...prev];
  for (const n of next) {
    const sameNeg = n.not && n.kind !== 'term' ? kept.find((c) => c.not && c.kind === n.kind) : undefined;
    if (sameNeg && n.kind !== 'tx' && (sameNeg.values || n.values)) {
      const values = Array.from(new Set([...valuesOf(sameNeg), ...valuesOf(n)]));
      const merged: Constraint = { ...sameNeg, values, group: undefined, label: `not ${values.join(', ')}`, source: n.source || sameNeg.source };
      kept = kept.filter((c) => c !== sameNeg && !(replaces(n, c) && c !== sameNeg));
      kept.push(merged);
      continue;
    }
    kept = kept.filter((c) => !replaces(n, c));
    kept.push(n);
  }
  return kept;
}

export function mergePriorities(prev: PriorityPref[], next: PriorityPref[]): PriorityPref[] {
  const out = prev.filter((p) => !next.some((n) => n.key === p.key));
  // opposite wishes cancel: "compact" after "space"
  const OPPOSITE: Partial<Record<Priority, Priority>> = { space: 'compact', compact: 'space' };
  return [...out.filter((p) => !next.some((n) => OPPOSITE[n.key] === p.key && n.polarity === 1 && p.polarity === 1)), ...next];
}

/** A filter that answers one of the assistant's own questions. */
export function slotConstraint(slot: Slot, n: number): Constraint | null {
  if (slot === 'seats' && n >= 2 && n <= 12) return n >= 3
    ? { id: 'seats', kind: 'seats', min: n, label: `${n}+ seats`, source: 'explicit' }
    : { id: 'seats', kind: 'seats', exact: n, label: `${n} seats`, source: 'explicit' };
  if (slot === 'budget') {
    const v = n < 1000 ? n * 1000 : n;
    if (v >= 5000 && v <= 5000000) return { id: 'price', kind: 'price', max: v, label: `up to RM ${v.toLocaleString('en-MY')}`, source: 'explicit' };
  }
  return null;
}

export function priceMax(cs: Constraint[]): number | null {
  const p = cs.find((c) => c.kind === 'price' && !c.not);
  return p && p.max != null ? p.max : null;
}

export function isFilled(s: ConversationState, slot: Slot): boolean {
  if (s.open.includes(slot)) return true;
  const has = (k: Constraint['kind']): boolean => s.constraints.some((c) => c.kind === k && !c.not);
  if (slot === 'seats') return has('seats');
  if (slot === 'budget') return has('price');
  return s.constraints.some((c) => c.kind === 'tx');
}

// ── Removals ─────────────────────────────────────────────────────────
const SLOT_OF_KIND: Partial<Record<string, Slot>> = { seats: 'seats', price: 'budget', tx: 'transmission' };

export function applyRemovals(s: ConversationState, removals: Removal[]): { state: ConversationState; removed: string[]; excluded: Constraint[] } {
  let cs = [...s.constraints];
  let ps = [...s.priorities];
  const open = [...s.open];
  const removed: string[] = [];
  let excluded: Constraint[] = [];
  for (const r of removals) {
    const before = cs.length + ps.length;
    if (r.kind === 'all') { removed.push(...cs.map((c) => c.label)); cs = []; ps = []; continue; }
    if (r.kind === 'priority') {
      ps = ps.filter((p) => { if (p.key === r.priority) { removed.push(p.key); return false; } return true; });
      if (r.priority === 'newer') cs = cs.filter((c) => { if (c.kind === 'year' && c.min != null) { removed.push(c.label); return false; } return true; });
      continue;
    }
    const kinds = r.kind === 'brand' ? ['brand', 'model'] : r.kind === 'model' ? ['model'] : [r.kind];
    const v = lc(r.value);
    const next: Constraint[] = [];
    for (const c of cs) {
      if (!kinds.includes(c.kind)) { next.push(c); continue; }
      if (!v) { removed.push(c.label); continue; }
      if (c.kind === 'model' && c.models) {
        // "forget the City" of "City or Vios" keeps the Vios
        const models = c.models.filter((m) => lc(m.model) !== v && lc(m.brand) !== v);
        if (!models.length) removed.push(c.label);
        else if (models.length === c.models.length) next.push(c);
        else {
          removed.push(`${r.value}`);
          next.push({ ...c, brand: models[0].brand, model: models[0].model, models: models.length > 1 ? models : undefined, label: `${c.not ? 'not ' : ''}${models.map((m) => `${m.brand} ${m.model}`).join(' or ')}` });
        }
        continue;
      }
      const vals = valuesOf(c).map(lc);
      const hit = vals.includes(v) || lc(c.model) === v || (c.kind === 'model' && lc(c.brand) === v);
      if (!hit) { next.push(c); continue; }
      if (c.not && c.values && c.values.length > 1) {
        // "forget the Toyota part" of "no Toyota, no Honda": keep the Honda exclusion
        const values = c.values.filter((x) => lc(x) !== v);
        next.push({ ...c, values, group: undefined, label: `not ${values.join(', ')}` });
        removed.push(`not ${r.value}`);
      } else removed.push(c.label);
    }
    cs = next;
    const slot = SLOT_OF_KIND[r.kind];
    if (slot && !v && !open.includes(slot)) open.push(slot);
    if (before === cs.length + ps.length && r.orExclude) excluded = [...excluded, ...r.orExclude];
  }
  if (excluded.length) cs = mergeConstraints(cs, excluded);
  return { state: { ...s, constraints: cs, priorities: ps, open }, removed, excluded };
}

// ── "Cheaper", "newer"... against what was just shown ────────────────
const roundK = (n: number): number => Math.round(n / 1000) * 1000;
const fmt = (n: number): string => n.toLocaleString('en-MY');

export function compareTo(keys: CompareKey[], seen: Seen | null, constraints: Constraint[]): { add: Constraint[]; priorities: PriorityPref[]; sort: Sort | null } {
  const add: Constraint[] = []; const priorities: PriorityPref[] = []; let sort: Sort | null = null;
  const t = (c: Constraint): Constraint => ({ ...c, source: 'temporary' });
  for (const k of keys) {
    if (k === 'cheaper') {
      if (seen && seen.midPrice && seen.midPrice > 2000) { const max = roundK(seen.midPrice - 1000); add.push(t({ id: 'price', kind: 'price', max, label: `up to RM ${fmt(max)}` })); } else sort = 'price_asc';
    } else if (k === 'pricier') {
      if (seen && seen.midPrice) { const min = roundK(seen.midPrice + 1000); add.push(t({ id: 'price', kind: 'price', min, label: `from RM ${fmt(min)}` })); } else sort = 'price_desc';
    } else if (k === 'newer') {
      if (seen && seen.midYear) add.push(t({ id: 'year', kind: 'year', min: seen.midYear + 1, label: `${seen.midYear + 1} or newer` })); else sort = 'newest';
    } else if (k === 'lessKm') {
      if (seen && seen.midKm && seen.midKm > 1000) { const max = seen.midKm - 1; add.push(t({ id: 'mileage', kind: 'mileage', max, label: `up to ${fmt(max)} km` })); } else sort = 'mileage_asc';
    } else if (k === 'bigger') {
      const had = constraints.find((c) => c.kind === 'seats' && !c.not);
      const base = had ? (had.min || had.exact || 0) : (seen && seen.maxSeats ? seen.maxSeats : 0);
      if (base >= 2 && base < 9) add.push(t({ id: 'seats', kind: 'seats', min: base + 1, label: `${base + 1}+ seats` }));
      else priorities.push({ key: 'space', polarity: 1, source: 'temporary' });
    } else if (k === 'morePower') {
      if (seen && seen.midHp) add.push(t({ id: 'hp', kind: 'hp', min: seen.midHp + 1, label: `${seen.midHp + 1} hp or more` }));
      else priorities.push({ key: 'performance', polarity: 1, source: 'temporary' });
    }
  }
  return { add, priorities, sort };
}

/** What the shown cars span, so "cheaper" means cheaper than the typical one shown. */
export function seenOf(rows: Row[]): Seen | null {
  if (!rows.length) return null;
  const nums = (k: keyof Row): number[] => rows.map((r) => Number(r[k])).filter((n) => Number.isFinite(n) && n > 0);
  const mid = (a: number[]): number | null => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b[Math.floor((b.length - 1) / 2)]; };
  const seats = nums('seats');
  return { midPrice: mid(nums('selling_price')), midYear: mid(nums('year')), midKm: mid(nums('mileage')), midHp: mid(nums('horsepower')), maxSeats: seats.length ? Math.max(...seats) : null };
}

// ── One message applied ──────────────────────────────────────────────
const CORE = new Set(['seats', 'body', 'brand', 'model', 'price', 'fuel']);
const SEARCH_INTENTS = new Set(['FAMILY_SEARCH', 'SEARCH_VEHICLE', 'BUDGET_SEARCH']);

export interface Applied {
  state: ConversationState;
  notes: Note[];
  /** the search itself changed (filters, wishes or order) */
  changed: boolean;
  /** asked to change the budget without saying to what */
  needsAmount: 'up' | 'down' | null;
}

/**
 * Apply the search part of a message: new filters, wishes, removals, relative wishes, budget moves.
 * `u.constraints` must already have any unsure (to-be-confirmed) filters taken out by the engine.
 */
export function applySearch(s0: ConversationState, u: Understanding): Applied {
  const notes: Note[] = [];
  let s = s0;
  const said = u.constraints;
  const core = said.some((c) => !c.not && CORE.has(c.kind)) || u.people != null || u.family;
  // A fresh request ("I need a 7 seater") puts the last search aside; a follow-up adds to it.
  if (u.isNewRequest && !u.correction && core && (s.constraints.length || s.priorities.length)) {
    s = freshSearch(s);
    notes.push({ key: 'newSearch' });
  }
  const before = JSON.stringify([s.constraints, s.priorities, s.sort]);

  // removals first: "forget Toyota, show me Honda"
  if (u.removals.length) {
    const r = applyRemovals(s, u.removals);
    s = r.state;
    if (r.removed.length) notes.push({ key: 'removed', labels: r.removed });
    if (r.excluded.length) notes.push({ key: 'excluded', labels: r.excluded.map((c) => c.label) });
  }

  // budget moves
  let needsAmount: 'up' | 'down' | null = null;
  let cs = [...said];
  const oldMax = priceMax(s.constraints);
  if (u.budgetShift) {
    const stated = cs.find((c) => c.kind === 'price');
    if (!stated) {
      if (u.budgetDelta && oldMax) {
        const to = Math.max(5000, oldMax + (u.budgetShift === 'up' ? u.budgetDelta : -u.budgetDelta));
        cs.push({ id: 'price', kind: 'price', max: to, label: `up to RM ${fmt(to)}`, source: 'explicit' });
      } else needsAmount = u.budgetShift;
    }
  }
  const newMax = priceMax(cs);
  if (newMax != null && oldMax != null && newMax !== oldMax) notes.push({ key: 'budgetChanged', from: oldMax, to: newMax });

  // "cheaper", "newer"
  const cmp = compareTo(u.compare, s.seen, s.constraints);
  cs = mergeConstraints(cmp.add, cs); // a stated value beats a relative one
  // drop temporary filters a real value replaces
  const merged = mergeConstraints(s.constraints, cs);
  // exclusions that took a wish away
  for (const n of cs) if (n.not && s.constraints.some((c) => !c.not && replaces(n, c))) notes.push({ key: 'excluded', labels: [n.label] });

  s = {
    ...s,
    constraints: merged,
    priorities: mergePriorities(s.priorities, [...u.priorities, ...cmp.priorities]),
    sort: u.sort || cmp.sort || s.sort,
  };
  // a family search stays one until a new search starts
  const primary = u.intents.find((x) => SEARCH_INTENTS.has(x.intent))?.intent;
  if (u.family || u.people != null) s.intent = 'FAMILY_SEARCH';
  else if (primary && s.intent !== 'FAMILY_SEARCH') s.intent = s.intent === 'SEARCH_VEHICLE' && primary === 'BUDGET_SEARCH' ? 'SEARCH_VEHICLE' : primary;
  if (u.family && !s.priorities.some((p) => p.key === 'family_use')) s.priorities = [...s.priorities, { key: 'family_use', polarity: 1, source: 'inferred' }];
  const changed = JSON.stringify([s.constraints, s.priorities, s.sort]) !== before;
  if (changed) { s.results = []; s.maybes = []; s.shown = 0; s.selectedId = null; }
  return { state: s, notes, changed, needsAmount };
}

/** Keep the pending question in the state, or clear it. */
export const withPending = (s: ConversationState, pending: Pending | null): ConversationState => ({ ...s, pending });
