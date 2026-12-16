// Loan check (IDEA-23, 2026-10-25): what to fix BEFORE any bank sees the file.
//
// A Proton SA told the owner the real pain: the buyer goes to 4-5 banks, every
// one declines, then the salesman chases more documents. The reasons (CTOS,
// CCRIS, no bank record, late payments, a new job) were knowable in the first
// two minutes. This turns those minutes into a list of gaps and their fixes.
//
// Never an approval and never a score: the bank decides. Every number is
// arithmetic on what the salesman typed, on the app's one loan formula
// (financing.js) and the Live presenter's DSR bands (liveMaths.js).
// Wording lives in src/components/loans/loanCheckCopy.js; this file returns keys.
// Run: npm run test:loancheck

import { monthlyPayment } from './financing.js';
import { DSR_TIGHT, SALARY_SHARE, dsrOf, tightCapFromPay, depositToFit, carLabel, maxTenureYears, tenuresFor } from './liveMaths.js';

// Every answer, with the option keys the screen offers. Order = screen order.
// Credit record comes first: it is what gets most files declined (the SA's answer).
export const QUESTIONS = {
  credit: [
    { key: 'late', options: ['none', 'some', 'many', 'unsure'] },
    { key: 'ccris', options: ['clean', 'issue', 'notyet'] },
    { key: 'history', options: ['yes', 'none'] },
    { key: 'guarantor', options: ['yes', 'maybe', 'no'] },
    // ELSEWHERE-1 (owner, 2026-12-16): a car loan applied for through another
    // dealer or advisor in the last 3 months. For the ADVISOR (a buyer whose loan
    // is already moving elsewhere is likely lost); it never changes the result,
    // the flags or the documents. Added after links were out: the server does not
    // require it (LATE_KEYS in loanLinkSubmit.js).
    { key: 'elsewhere', options: ['no', 'pending', 'approved', 'declined'] },
  ],
  income: [
    { key: 'earn', options: ['salary', 'commission', 'business', 'gig'] },
    { key: 'job', options: ['lt3', '3to6', '6to12', 'gt12'] },
    { key: 'confirmed', options: ['confirmed', 'probation'], only: (a) => isSalaried(a) },
  ],
};

const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// 10% is the legal floor: Hire Purchase Act 1967 s.31(1) makes the financier
// collect at least a tenth of the cash price, and KPDN has fined "zero down
// payment" offers. A 0% option modelled a loan no bank may sign (owner, 2026-12-12).
export const MIN_DEPOSIT = 10;
export const DEPOSIT_OPTIONS = [10, 20, 30];
export const YEAR_OPTIONS = [5, 7, 9];

// The car the check is about, as saved in the answers (car_year, car_new):
// banks shorten the loan as a used car ages (liveMaths.maxTenureYears).
export const carOfAnswers = (a = {}) => ({ year: a.car_year, condition: a.car_new ? 'new' : 'used' });
// The loan lengths to offer for this car. [] = too old for a bank loan.
export const yearsForAnswers = (a = {}) => tenuresFor(YEAR_OPTIONS, carOfAnswers(a));

// A maker's rebate is a discount on a NEW car: it comes off the price before the
// deposit and the loan are worked out. It is never the deposit. Used cars have none.
export const rebateOf = (a = {}) => {
  const price = num(a.price);
  const r = a.car_new ? num(a.rebate) : 0;
  return r > 0 && r < price ? r : 0;
};

export const isSalaried = (a) => a?.earn === 'salary' || a?.earn === 'commission';

// ELSEWHERE-1: the buyer's answer when it is one the advisor must see first
// ('pending' | 'approved' | 'declined'), else null (no, or not asked yet).
export const appliedElsewhere = (a = {}) =>
  ['pending', 'approved', 'declined'].includes(a?.elsewhere) ? a.elsewhere : null;


// A question the buyer has not answered counts as "not known", which is itself
// a gap: the screen only lets the salesman move on, it never guesses.
export function unanswered(answers, step) {
  return QUESTIONS[step]
    .filter((q) => !q.only || q.only(answers))
    .filter((q) => !answers?.[q.key])
    .map((q) => q.key);
}

// The whole result. `answers` = the question keys above plus
// pay, commit, price, dep (%), years, eir. `listings` = the seller's own cars,
// for "your cars that fit this pay".
export function assessReadiness(answers = {}, { listings = [] } = {}) {
  const a = answers;
  // `price` from here on is what the buyer pays: list price less any new-car rebate.
  const listPrice = num(a.price);
  const rebate = rebateOf(a);
  const price = listPrice - rebate;
  const net = num(a.pay);
  const commit = num(a.commit);
  const eir = num(a.eir);
  // Never under the legal 10% (an old check saved 0%), never longer than a bank
  // lends on a car this age.
  const depPct = Math.max(MIN_DEPOSIT, Number(a.dep) || MIN_DEPOSIT);
  const maxYears = maxTenureYears(carOfAnswers(a));
  const asked = Number(a.years) || 7;
  const years = maxYears > 0 ? Math.min(asked, maxYears) : asked;
  const months = years * 12;

  const deposit = Math.round((price * depPct) / 100);
  const loan = Math.max(0, price - deposit);
  const monthly = monthlyPayment(loan, eir, months);
  const dsr = dsrOf(monthly, commit, net);
  const band = dsr == null ? null : dsr <= SALARY_SHARE ? 'comfortable' : dsr <= DSR_TIGHT ? 'tight' : 'heavy';
  const cap = tightCapFromPay(net, commit);
  const depositNeeded = band === 'heavy' && cap > 0 ? depositToFit({ price, cap, eir, years }) : null;

  // tone: red = do not apply yet, amber = fix first, info = know this, nothing to fix.
  const flags = [];
  const add = (key, tone, params = {}) => flags.push({ key, tone, params });
  if (maxYears < 1) add('carTooOld', 'red');
  if (a.late === 'many') add('lateMany', 'red');
  if (a.late === 'some') add('lateSome', 'amber');
  if (a.late === 'unsure') add('lateUnsure', 'amber');
  if (a.ccris === 'notyet') add('ccrisNotYet', 'amber');
  if (a.ccris === 'issue') add('ccrisIssue', 'amber');
  if (a.history === 'none') add(a.guarantor === 'yes' ? 'thinGuarantor' : 'thinFile', a.guarantor === 'yes' ? 'info' : 'amber');
  if (a.job === 'lt3') add('newJob', 'amber');
  else if (isSalaried(a) && a.confirmed === 'probation') add('probation', 'amber');
  if (a.earn === 'gig') add('gig', 'info');
  if (a.earn === 'business') add('business', 'info');
  if (band === 'heavy') {
    const pct = Math.round(dsr * 100);
    if (depositNeeded != null && depositNeeded < price) add('dsrHeavy', 'amber', { pct, deposit: depositNeeded });
    else add('dsrMaxed', 'red', { pct });
  } else if (band === 'tight') {
    add('dsrTight', 'info', { pct: Math.round(dsr * 100) });
  }

  const red = flags.filter((f) => f.tone === 'red').length;
  const amber = flags.filter((f) => f.tone === 'amber').length;
  const outcome = red ? 'hold' : amber ? 'fix' : 'ready';

  // Cheaper cars from the seller's own stock that keep the DSR at or under 60%,
  // same deposit %, years and rate. Only offered when this car is too heavy.
  const fitCars = band === 'heavy' && cap > 0
    ? (listings || [])
      .filter((c) => c && c.status !== 'sold' && c.status !== 'archived' && !c.is_model_card)
      .map((c) => {
        const p = Number(c.selling_price) || 0;
        const m = monthlyPayment(p - Math.round((p * depPct) / 100), eir, months);
        return { id: c.id, label: carLabel(c), price: p, monthly: m };
      })
      .filter((c) => c.price > 0 && c.price < price && c.monthly <= cap)
      .sort((x, y) => y.price - x.price)
      .slice(0, 4)
    : [];

  return { listPrice, rebate, price, deposit, loan, monthly, years, maxYears, eir, dsr, band, depositNeeded, flags, outcome, fixCount: amber + red, fitCars };
}

// What the buyer brings, built from the answers so the hard-case papers are
// asked for once, up front. Keys; labels in loanCheckCopy.js (docs.*).
export function docsFor(a = {}, result = assessReadiness(a)) {
  const docs = ['ic'];
  if (isSalaried(a)) docs.push('payslips', 'epf');
  if (a.earn === 'business') docs.push('ssm', 'formB');
  if (a.earn === 'gig') docs.push('gigStatement');
  const sixMonths = !isSalaried(a) || a.earn === 'commission' || a.history === 'none';
  docs.push(sixMonths ? 'bank6' : 'bank3');
  if (isSalaried(a) && (a.job === 'lt3' || a.confirmed === 'probation')) docs.push('offerLetter');
  const weak = a.history === 'none' || a.late === 'some' || a.late === 'many' || a.job === 'lt3' || result.band === 'heavy';
  if (a.guarantor && a.guarantor !== 'no' && weak) docs.push('guarantor');
  if (a.ccris !== 'clean') docs.push('ccrisReport');
  return docs;
}

