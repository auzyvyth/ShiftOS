// Loan check link (LOANCHECK-1 v2): the buyer's answers, cleaned, and the result
// worked out from them. ONE file, used by the buyer page (to show the result)
// and by api/enquiry.js `kind: 'loan_link'` (to work it out again on the server:
// what is saved never comes from the browser's own sums).
// Run: npm run test:loanlink

import { QUESTIONS, DEPOSIT_OPTIONS, YEAR_OPTIONS, assessReadiness, docsFor, unanswered, isSalaried } from './loanReadiness.js';
import { DEFAULT_EIR } from './financing.js';

export const LINK_STEPS = ['pay', 'record', 'car'];
const MAX_MONEY = 1e6;

const money = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), MAX_MONEY) : 0;
};

// Keep only known keys and known options; money as whole ringgit. Anything
// else in the body is dropped, never stored.
export function cleanLinkAnswers(raw = {}) {
  const a = {};
  for (const q of [...QUESTIONS.credit, ...QUESTIONS.income]) {
    const v = raw?.[q.key];
    if (typeof v === 'string' && q.options.includes(v)) a[q.key] = v;
  }
  if (!isSalaried(a)) delete a.confirmed;
  a.pay = money(raw?.pay);
  a.commit = money(raw?.commit);
  const dep = Number(raw?.dep);
  a.dep = DEPOSIT_OPTIONS.includes(dep) ? dep : 10;
  const years = Number(raw?.years);
  a.years = YEAR_OPTIONS.includes(years) ? years : 7;
  return a;
}

// Every question answered and a take-home pay a bank would read.
export const linkAnswersComplete = (a) =>
  a.pay >= 500 && unanswered(a, 'credit').length === 0 && unanswered(a, 'income').length === 0;

// The result, on the car's price from the database. `car` = { price, label }.
export function linkResult(answers, car = {}) {
  return resultOn({ ...answers, price: Number(car.price) || 0, eir: DEFAULT_EIR });
}

// LEAD-VARIANT: the seller picked (or changed) the variant AFTER the check was
// done. Same answers, the new car price; keeps the check's own rate (an
// in-person check may have typed one). Returns the loan_checks columns to save.
export function repriceCheck(answers, price) {
  const r = resultOn({ ...answers, price: Number(price) || 0, eir: Number(answers?.eir) || DEFAULT_EIR });
  return { answers: r.answers, outcome: r.outcome, fix_count: r.fixCount, monthly: r.monthly, dsr: r.dsr, band: r.band, docs: r.docs };
}

function resultOn(a) {
  const r = assessReadiness(a);
  return {
    answers: a,
    outcome: r.outcome,
    fixCount: r.fixCount,
    monthly: Math.round(r.monthly || 0),
    dsr: r.dsr == null ? null : Math.round(r.dsr * 1000) / 1000,
    band: r.band,
    deposit: r.deposit,
    flags: r.flags,
    docs: docsFor(a, r),
  };
}
