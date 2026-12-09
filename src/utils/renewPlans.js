import { PLAN_CONFIG } from './planConfig.js';

// The three renewal plans a Premium seller sees in the renewal pop-up
// (RenewSheet). ONE place for the maths, tested by tests/renewPlans.test.mjs.
//
// Founder prices apply while founding spots are open, or forever to a seller
// who has already paid once (owner, 2026-11-03: "yours while you stay").
// A 6- or 12-month prepay takes ONE founding spot and keeps the founder price
// for the whole period. spotsLeft null = not known (the count function is not
// live yet): we treat founding as open, which is true today (4 of 10 taken).
//
// `standard` is RM49 x months: the crossed-out number. `save` is what the
// seller saves against it; 0 means no strike-through is shown.
export function renewPlans({ founder = false, spotsLeft = null } = {}) {
  const P = PLAN_CONFIG.salesman_full;
  const founding = founder || spotsLeft == null || spotsLeft > 0;
  const pay = founding
    ? { 1: P.price, 6: P.sixMonthPrice, 12: P.yearlyPrice }
    : { 1: P.listPrice, 6: P.standardSixMonthPrice, 12: P.standardYearlyPrice };
  return [1, 6, 12].map((months) => {
    const standard = P.listPrice * months;
    return {
      months,
      pay: pay[months],
      standard,
      save: Math.max(0, standard - pay[months]),
      perMonth: Math.round((pay[months] / months) * 100) / 100,
      founding,
    };
  });
}

// The date Premium would run to if they renew now: from the current end date
// (they keep the days they already have), never from today.
export function renewedUntil(end, months) {
  const d = new Date(end);
  d.setMonth(d.getMonth() + months);
  return d;
}
