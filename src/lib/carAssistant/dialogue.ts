// Step 5 (ASK-4): ask, or show? The owner's call (2026-12-05): a vague request ("find me a family
// car") gets a few short questions first, one at a time, then the cars. The rules:
//  * Never ask what was already answered, already asked, or answered "any".
//  * Only ask a question whose answer would actually narrow THIS stock: no gearbox question when
//    every car that fits is automatic, no budget question when they all cost about the same.
//  * A specific request (a brand or model, or three or more filters) gets cars at once.
//  * "Just show me" skips the rest. Once cars were shown for a search, no more questions.
//  * At most three questions per search.
import type { Row } from '../../utils/askCar.js';
import { isFilled } from './state.ts';
import type { Outcome } from './search.ts';
import type { ConversationState, Slot, Understanding } from './types.ts';

const MAX_QUESTIONS = 3;
/** with this few cars, just show them */
const FEW = 6;

const isAuto = (r: Row): boolean | null => {
  const t = String(r.transmission || '').toLowerCase();
  if (!t) return null;
  return ['auto', 'automatic', 'at', 'cvt', 'dct'].includes(t);
};

/** Would knowing this slot split the cars that fit now? */
function splits(slot: Slot, pool: Row[]): boolean {
  if (slot === 'seats') return true; // a family's size always matters
  if (slot === 'transmission') {
    let a = 0; let m = 0;
    for (const r of pool) { const x = isAuto(r); if (x === true) a++; else if (x === false) m++; }
    return a > 0 && m > 0 && Math.min(a, m) / (a + m) >= 0.1;
  }
  const prices = pool.map((r) => Number(r.selling_price)).filter((n) => Number.isFinite(n) && n > 0);
  if (prices.length < 2) return false;
  return Math.max(...prices) / Math.min(...prices) >= 1.6;
}

export function isSpecific(s: ConversationState): boolean {
  const hard = s.constraints.filter((c) => !c.not && c.source !== 'temporary');
  if (hard.some((c) => c.kind === 'model' || (c.kind === 'brand' && !c.group))) return true;
  return hard.length >= 3;
}

/** The next question to ask before showing cars, or null to show them now. */
export function nextQuestion(s: ConversationState, u: Understanding | null, out: Outcome): Slot | null {
  if (u?.showNow || s.presented) return null;
  if (s.intent !== 'FAMILY_SEARCH' && s.intent !== 'SEARCH_VEHICLE' && s.intent !== 'BUDGET_SEARCH') return null;
  if (s.asked.length >= MAX_QUESTIONS || isSpecific(s)) return null;
  const pool = [...out.matches, ...out.maybes.map((m) => m.row)];
  const order: Slot[] = s.intent === 'FAMILY_SEARCH' ? ['seats', 'budget', 'transmission'] : ['budget', 'transmission'];
  // family size first even with few cars: it decides which cars are even possible
  for (const slot of order) {
    if (isFilled(s, slot) || s.asked.includes(slot)) continue;
    if (slot !== 'seats' && pool.length <= FEW) continue;
    if (!splits(slot, pool)) continue;
    return slot;
  }
  return null;
}
