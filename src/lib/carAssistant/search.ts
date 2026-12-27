// Step 4 (ASK-4): find the cars. Two layers, never mixed up:
//  1. HARD filters (what the buyer said: seats, budget, brand, "not Toyota"...) go through the
//     askCar matcher. A car that breaks one is out. A car whose seller left that field blank is a
//     "maybe", kept apart and labelled, never passed off as a match.
//  2. SOFT priorities ("doesn't drink petrol", "easy to maintain") only ORDER the cars that passed.
//     They never remove one, and the reply says what the order was based on.
// When nothing passes, the outcome says which filter rules the cars out and what is nearest, so
// the reply can explain it instead of quietly dropping what the buyer asked for.
import { runAsk, testRow, PASS, BRAND_GROUPS } from '../../utils/askCar.js';
import type { Constraint, Row } from '../../utils/askCar.js';
import type { Context, ConversationState, Priority } from './types.ts';

/** How much each wish weighs in the order. Change here, nowhere else. */
export const RANK_WEIGHTS: Record<Priority, number> = {
  family_use: 1.2, space: 1.2, fuel_economy: 1.0, low_maintenance: 0.9, reliability: 0.8, cheap: 0.9,
  newer: 0.8, low_mileage: 0.7, performance: 1.0, sporty: 1.0, compact: 0.9, offroad: 1.1, comfort: 0.6,
};

const num = (v: unknown): number | null => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? null : n; };
const lc = (v: unknown): string => String(v == null ? '' : v).toLowerCase();
const LOCAL = new Set(BRAND_GROUPS.local.brands.map(lc));
const JAPANESE = new Set(BRAND_GROUPS.japanese.brands.map(lc));
const KOREAN = new Set(BRAND_GROUPS.korean.brands.map(lc));

interface Span { lo: number; hi: number }
function span(rows: Row[], k: keyof Row): Span | null {
  const v = rows.map((r) => num(r[k])).filter((n): n is number => n != null && n > 0);
  return v.length ? { lo: Math.min(...v), hi: Math.max(...v) } : null;
}
const scale = (v: number | null, s: Span | null, invert = false): number | null => {
  if (v == null || !s) return null;
  if (s.hi === s.lo) return 0.5;
  const x = (v - s.lo) / (s.hi - s.lo);
  return invert ? 1 - x : x;
};

/**
 * How well one car fits one wish, 0..1, or null when the listing does not say (scored as neutral).
 * Each rule reads only columns a listing has. Brand-based rules (running costs) are a general
 * ranking, never a claim about one car, and the reply words them that way.
 */
export function fit(p: Priority, r: Row, spans: Record<string, Span | null>): number | null {
  const seats = num(r.seats); const cc = num(r.engine_cc); const hp = num(r.horsepower);
  const body = r.body_type || null; const fuel = lc(r.fuel_type); const brand = lc(r.canon?.brand || r.brand);
  switch (p) {
    case 'space':
    case 'family_use': {
      if (seats != null && seats >= 7) return 1;
      if (body === 'MPV') return 0.95;
      if (body === 'SUV') return seats != null && seats >= 6 ? 0.9 : 0.7;
      if (body === 'Pickup') return 0.5;
      if (body === 'Sedan') return p === 'family_use' ? 0.5 : 0.4;
      if (body === 'Hatchback') return 0.25;
      if (body === 'Coupe') return 0;
      return seats != null ? Math.min(1, seats / 7) : null;
    }
    case 'fuel_economy': {
      if (/electric/.test(fuel)) return 1;
      if (/hybrid/.test(fuel)) return fuel.includes('mild') ? 0.75 : 0.95;
      if (cc == null) return null;
      if (cc <= 1300) return 0.85;
      if (cc <= 1600) return 0.7;
      if (cc <= 2000) return 0.45;
      if (cc <= 2500) return 0.25;
      return 0.1;
    }
    case 'low_maintenance': {
      const b = LOCAL.has(brand) ? 1 : JAPANESE.has(brand) ? 0.8 : KOREAN.has(brand) ? 0.6 : brand ? 0.3 : null;
      if (b == null) return null;
      const eng = cc == null ? 0 : cc <= 1600 ? 0.1 : cc > 2500 ? -0.15 : 0;
      return Math.max(0, Math.min(1, b + eng));
    }
    case 'reliability': {
      // judged only on what a listing proves: age and distance, not brand reputation
      const y = scale(num(r.year), spans.year); const k = scale(num(r.mileage), spans.mileage, true);
      if (y == null && k == null) return null;
      return ((y ?? 0.5) + (k ?? 0.5)) / 2;
    }
    case 'newer': return scale(num(r.year), spans.year);
    case 'low_mileage': return scale(num(r.mileage), spans.mileage, true);
    case 'cheap': return scale(num(r.selling_price), spans.selling_price, true);
    case 'performance':
    case 'sporty': {
      if (hp != null) return Math.min(1, hp / 300);
      if (body === 'Coupe') return 0.8;
      if (body === 'MPV' || body === 'Pickup') return 0.1;
      return cc != null ? Math.min(1, cc / 3000) : null;
    }
    case 'compact': {
      if (body === 'Hatchback') return 1;
      if (body === 'Sedan') return cc != null && cc <= 1600 ? 0.7 : 0.5;
      if (body === 'Coupe') return 0.6;
      if (body === 'SUV') return 0.25;
      if (body === 'MPV' || body === 'Pickup') return 0;
      return cc != null ? (cc <= 1500 ? 0.7 : 0.3) : null;
    }
    case 'offroad': {
      if (!body) return null;
      return body === 'Pickup' ? 1 : body === 'SUV' ? 0.9 : 0;
    }
    case 'comfort': {
      if (!body) return null;
      const b = body === 'MPV' || body === 'Sedan' ? 0.8 : body === 'SUV' ? 0.7 : body === 'Hatchback' ? 0.4 : 0.3;
      const y = scale(num(r.year), spans.year);
      return y == null ? b : (b + y) / 2;
    }
    default: return null;
  }
}

export function scoreRow(r: Row, s: ConversationState, spans: Record<string, Span | null>): number {
  let total = 0;
  for (const p of s.priorities) {
    const f = fit(p.key, r, spans);
    const v = f == null ? 0.5 : p.polarity === 1 ? f : 1 - f;
    total += v * (RANK_WEIGHTS[p.key] ?? 1);
  }
  return total;
}

export interface Outcome {
  /** sure matches, best first */
  matches: Row[];
  /** none failed, but a field the buyer asked about is blank */
  maybes: { row: Row; missing: string[] }[];
  /** filters actually applied (feature words nobody mentions are dropped and reported) */
  applied: Constraint[];
  dropped: string[];
  /** with nothing found: what each filter costs ("without X there would be N") */
  blockers: { id: string; label: string; count: number }[];
  /** the cheapest car that meets everything except the budget */
  closestPrice: number | null;
  /** cars that fit everything except the one top blocker, to offer clearly labelled */
  nearest: { id: string; label: string; ids: string[] } | null;
  /** the wishes that ordered the list */
  rankedBy: Priority[];
  /** these results are new-car model cards: the price is a starting price */
  newCars?: boolean;
}

// Japan's 660cc kei cars carry the same body labels as full-size cars but are far smaller.
const KEI = new Set(['movecanbus', 'move', 'tanto', 'taft', 'nbox', 'none', 'nwgn', 'spacia', 'wagonr', 'hustler', 'dayz', 'roox', 'pixis']);
const keiName = (m: string | undefined | null): boolean => KEI.has(lc(m ?? '').replace(/[^a-z0-9]/g, ''));

/** "Like an Alphard" asks for that size of car, so kei cars stay out unless one is named. */
function sameSize(s: ConversationState, rows: Row[]): Row[] {
  const like = s.constraints.find((c) => c.not && c.like);
  if (!like || keiName(like.model)) return rows;
  if (s.constraints.some((c) => (c.kind === 'model' || c.kind === 'brand') && !c.not)) return rows;
  return rows.filter((r) => !keiName(r.canon?.model || r.model));
}

/** A seller who left the body type blank still listed a known model: go by its other listings. */
function fillBody(rows: Row[]): Row[] {
  const key = (r: Row) => `${r.canon?.brand || r.brand} ${r.canon?.model || r.model}`.toLowerCase();
  const stated = new Map<string, Set<string>>();
  for (const r of rows) if (r.body_type) stated.set(key(r), (stated.get(key(r)) || new Set<string>()).add(r.body_type));
  return rows.map((r) => {
    const b = r.body_type ? undefined : stated.get(key(r));
    return b && b.size === 1 ? { ...r, body_type: [...b][0] } : r;
  });
}

/**
 * Run the search the state describes. Used and recon cars answer first. New-car model cards
 * answer when the buyer asked for a new car, or when no used car fits (which covers a model
 * that is only sold new here). "used" or "recon" keeps them out.
 */
export function search(s: ConversationState, ctx: Context): Outcome {
  const all = sameSize(s, fillBody(ctx.rows || []));
  const cards = all.filter((r) => r.is_model_card);
  if (!cards.length) return searchRows(s, ctx, all);
  let units = all.filter((r) => !r.is_model_card);
  if (s.constraints.some((c) => c.kind === 'condition' && !c.not)) return searchRows(s, ctx, units);
  // "myvi atau axia": a named model with no used car listed stands beside the used ones as new.
  const onlyNew = s.constraints
    .filter((c) => c.kind === 'model' && !c.not)
    .flatMap((c) => (c.models || [{ brand: c.brand || '', model: c.model || '' }]).map((m) => ({ ...c, models: undefined, ...m })))
    .filter((c) => !units.some((r) => testRow(c, r) === PASS));
  if (onlyNew.length && !s.wantsNew) units = units.concat(cards.filter((r) => onlyNew.some((c) => testRow(c, r) === PASS)));
  const pools = s.wantsNew ? [cards, units] : [units, cards];
  const first = searchRows(s, ctx, pools[0]);
  const flag = (found: Outcome) => {
    const o = onePerModel(found);
    return { ...o, newCars: (o.matches.length ? o.matches : o.maybes.map((m) => m.row)).some((r) => r.is_model_card) };
  };
  if (first.matches.length || first.maybes.length) return flag(first);
  const second = searchRows(s, ctx, pools[1]);
  return second.matches.length || second.maybes.length ? flag(second) : first;
}

/**
 * Several sellers list the same new model, and their cards look the same. Show each model once,
 * in the place its first card held: the cheapest card, picked at random on a tie so the
 * enquiries are shared between sellers.
 */
function onePerModel(o: Outcome): Outcome {
  const key = (r: Row) => `${r.brand} ${r.model}`.toLowerCase();
  const sellers = new Map<string, Row[]>();
  const maybeRows = o.maybes.map((m) => m.row);
  for (const r of [...o.matches, ...maybeRows]) {
    if (r.is_model_card) sellers.set(key(r), [...(sellers.get(key(r)) || []), r]);
  }
  const picked = new Set<Row>();
  const matched = new Set(o.matches.filter((r) => r.is_model_card).map(key));
  for (const [name, rows] of sellers) {
    // A sure match beats a "maybe" card of the same model.
    const pool = matched.has(name) ? rows.filter((r) => o.matches.includes(r)) : rows;
    const low = Math.min(...pool.map((r) => Number(r.selling_price) || Infinity));
    const cheapest = pool.filter((r) => (Number(r.selling_price) || Infinity) === low);
    picked.add(cheapest[Math.floor(Math.random() * cheapest.length)]);
  }
  const seen = new Set<string>();
  const once = <T,>(list: T[], row: (x: T) => Row): T[] => list.flatMap((x) => {
    const r = row(x);
    if (!r.is_model_card) return [x];
    const name = key(r);
    if (seen.has(name)) return [];
    const chosen = list.find((y) => picked.has(row(y)) && key(row(y)) === name);
    if (!chosen) return [];
    seen.add(name);
    return [chosen];
  });
  const matches = once(o.matches, (r) => r);
  return { ...o, matches, maybes: once(o.maybes, (m) => m.row) };
}

function searchRows(s: ConversationState, ctx: Context, rows: Row[]): Outcome {
  const family = s.priorities.some((p) => p.key === 'family_use' && p.polarity === 1);
  const res = runAsk({ constraints: s.constraints, sort: s.sort, family }, rows, { termIds: ctx.termIds });
  let matches = res.matches;
  let maybes = res.maybes;
  const rankedBy = s.priorities.map((p) => p.key);
  // Wishes order the list unless the buyer asked for an order ("cheapest first").
  if (s.priorities.length && !s.sort) {
    const pool = [...matches, ...maybes.map((m) => m.row)];
    const spans = { year: span(pool, 'year'), mileage: span(pool, 'mileage'), selling_price: span(pool, 'selling_price') };
    const score = new Map<string, number>();
    for (const r of pool) score.set(r.id, scoreRow(r, s, spans));
    const pos = new Map<string, number>(pool.map((r, i) => [r.id, i]));
    const by = (a: Row, b: Row): number => ((score.get(b.id) ?? 0) - (score.get(a.id) ?? 0)) || ((pos.get(a.id) ?? 0) - (pos.get(b.id) ?? 0));
    matches = [...matches].sort(by);
    maybes = [...maybes].sort((a, b) => by(a.row, b.row));
  }

  let blockers: Outcome['blockers'] = [];
  let closestPrice: number | null = null;
  let nearest: Outcome['nearest'] = null;
  if (!matches.length && !maybes.length && res.constraints.length) {
    if (res.constraints.length === 1) {
      const c = res.constraints[0];
      blockers = [{ id: c.id, label: c.label, count: rows.length }];
    } else {
      blockers = res.relax.filter((x) => x.count > 0).sort((a, b) => b.count - a.count);
    }
    const price = res.constraints.find((c) => c.kind === 'price' && !c.not);
    if (price) {
      const others = runAsk({ constraints: res.constraints.filter((c) => c.id !== price.id), sort: 'price_asc' }, rows, { termIds: ctx.termIds });
      const prices = others.matches.map((r) => num(r.selling_price)).filter((n): n is number => n != null);
      if (prices.length) closestPrice = Math.min(...prices);
    }
    const top = blockers[0];
    if (top && res.constraints.length > 1) {
      const without = runAsk({ constraints: res.constraints.filter((c) => c.id !== top.id), sort: s.sort, family }, rows, { termIds: ctx.termIds });
      const ids = without.matches.slice(0, 3).map((r) => r.id);
      if (ids.length) nearest = { id: top.id, label: top.label, ids };
    }
  }
  return { matches, maybes, applied: res.constraints, dropped: res.dropped, blockers, closestPrice, nearest, rankedBy };
}
