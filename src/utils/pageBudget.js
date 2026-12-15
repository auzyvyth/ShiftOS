// "What fits your budget?" on a Premium seller's page (BUDGET-1, 2026-10-23).
// The SAME engine as the Live presenter's Budget tab (liveMaths.budgetMatches),
// so a buyer on the page and a viewer on the live get the same monthly for the
// same car. Pure: no React, no Supabase. `npm run test:pagebudget`.
//
// Defaults, not seller settings (owner, 2026-10-23): the seller's own rates live
// on their device (Live), which a buyer's browser cannot read. New Proton and
// Perodua at 4.8% EIR, every other car at DEFAULT_EIR, reducing balance.
import { useTranslation } from 'react-i18next';
import { budgetMatches, maxMonthlyFromPay, tenuresFor, SALARY_SHARE } from './liveMaths.js';
import { defaultEir, RATE_BASIS } from './financing.js';

export const PAGE_TENURES = [5, 7, 9];
export const PAGE_DEPOSITS = [0, 0.1, 0.2];
export const MONTHLY_PRESETS = [700, 900, 1200];
export const PAY_PRESETS = [3000, 4000, 5000];
export const salaryPct = Math.round(SALARY_SHARE * 100);

export const pageRate = defaultEir; // RATE-ONE: the same starting rate as every other screen

// cars: the page's `listings` array; #N = position in it, the same number the
// cards and the live use. Every priced car counts, whatever its price (owner,
// 2026-10-25: calcMonthly has no cap, so the page has none either).
export function pageBudget(cars, { mode = 'monthly', amount, depositPct = 0.1, nowYear } = {}) {
  const maxMonthly = mode === 'pay' ? maxMonthlyFromPay(amount) : Math.floor(Number(amount) || 0);
  if (!maxMonthly || maxMonthly <= 0) return { maxMonthly: null, fits: [], above: [] };
  const priced = (cars || [])
    .map((c, i) => ({ ...c, _n: i + 1 }))
    .filter((c) => {
      const p = Number(c.selling_price) || 0;
      return p > 0;
    });
  const { fits, above } = budgetMatches(priced, {
    maxMonthly,
    depositFor: (_car, price) => Math.round(price * (Number(depositPct) || 0)),
    years: Math.max(...PAGE_TENURES),
    yearsFor: (c) => Math.max(0, ...tenuresFor(PAGE_TENURES, c, nowYear)),
    rateOf: (c) => ({ rate: pageRate(c), basis: RATE_BASIS }),
  });
  return { maxMonthly, fits, above };
}

// Facts the BUYER chose, nothing promised: no approval, no rate, no instalment quoted back as an
// offer. The page puts the listing block (the car, price, Listing ID, link) above it (WA-LINK-2).
export function budgetMessage({ mode, amount, depositPct }, lang = 'en') {
  const amt = `RM${Math.round(Number(amount) || 0).toLocaleString('en-MY')}`;
  const pct = Math.round((Number(depositPct) || 0) * 100);
  if (lang === 'ms') {
    const d = pct > 0 ? `, dengan deposit ${pct}%` : ', tanpa deposit';
    return mode === 'pay' ? `Gaji bersih saya sekitar ${amt} sebulan${d}.` : `Bajet saya sekitar ${amt} sebulan${d}.`;
  }
  const dep = pct > 0 ? `, with ${pct}% down` : ', with no deposit';
  return mode === 'pay'
    ? `My take-home pay is about ${amt} a month${dep}.`
    : `My budget is about ${amt} a month${dep}.`;
}
