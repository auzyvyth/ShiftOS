// Who the compare page ranks, and why. Pure, tested in tests/compareRank.test.mjs.
//
// Two rules. A value we don't have (hidden price, no mileage) never counts as
// zero. And a sold car, or a new car model card (a brand's catalogue, not stock),
// never competes with cars that are for sale.
import { isCatalogueCard } from './stock.js';
import { calcMonthly } from './financing.js';
import { calcRoadTaxEst, estRunningCost } from './ownership.js';

const positive = (v) => (Number(v) > 0 ? Number(v) : null);
export const askOf = (c) => positive(c.selling_price);   // a hidden price arrives null
export const kmOf = (c) => positive(c.mileage);
const yearOf = (c) => positive(c.year);
const warrantyOf = (c) => Number(c.warranty_months) || 0;
export const gradeNum = (g) => {
  const m = String(g || '').match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
};
export const isSold = (c) => c.status === 'sold';

// The cars that may win a chip or a green cell. Model cards compete only when
// there is no real car on the page.
export function comparePool(cars) {
  const open = cars.filter((c) => !isSold(c));
  const stock = open.filter((c) => !isCatalogueCard(c));
  return stock.length ? stock : open;
}

// Weighted value score 0-100: mileage 35%, price 30%, year 25%, warranty 5%, grade 5%.
// Each metric is scaled across the known values only; unknown or all-equal = 50.
function scale(val, all, lowWins) {
  const vals = all.filter((v) => v != null);
  if (val == null || vals.length < 2) return 50;
  const min = Math.min(...vals), max = Math.max(...vals);
  if (max === min) return 50;
  const pct = ((val - min) / (max - min)) * 100;
  return lowWins ? 100 - pct : pct;
}

function valueScore(car, cars) {
  const part = (get, lowWins) => scale(get(car), cars.map(get), lowWins);
  return Math.round(
    part(kmOf, true) * 0.35 +
    part(askOf, true) * 0.30 +
    part(yearOf, false) * 0.25 +
    part(warrantyOf, false) * 0.05 +
    part((c) => gradeNum(c.auction_grade), false) * 0.05
  );
}

// Best Value needs a shown price, so a car without one is not ranked.
export function getVerdict(cars) {
  const ranked = comparePool(cars).filter((c) => askOf(c) != null);
  if (ranked.length < 2) return null;
  const scores = new Map(ranked.map((c) => [c.id, valueScore(c, ranked)]));
  const [car, runnerUp] = [...ranked].sort((a, b) => scores.get(b.id) - scores.get(a.id));
  return { car, runnerUp, ranked, scores };
}

// True when `car` alone has the best value, and every car has one to compare.
function soleBest(car, cars, get, lowWins) {
  const vals = cars.map(get);
  if (cars.length < 2 || vals.some((v) => v == null)) return false;
  const best = lowWins ? Math.min(...vals) : Math.max(...vals);
  return get(car) === best && vals.filter((v) => v === best).length === 1;
}

// i18n keys under cmp.str for the chips on one car.
export function strengthKeys(car, cars) {
  const pool = comparePool(cars);
  if (!pool.includes(car)) return [];
  const wins = (get, lowWins) => soleBest(car, pool, get, lowWins);
  return [
    wins(askOf, true) && 'cheapest',
    wins(kmOf, true) && 'lowestKm',
    wins(yearOf, false) && 'newest',
    warrantyOf(car) > 0 && wins(warrantyOf, false) && 'bestWarranty',
    wins((c) => calcRoadTaxEst(c.engine_cc, c.body_type), true) && 'lowestTax',
    wins(estRunningCost, true) && 'cheapestRun',
  ].filter(Boolean).slice(0, 3);
}

// The words after "offers the best overall value". '' = nothing specific to say.
export function verdictReasons({ car: winner, runnerUp, ranked }, t) {
  const gap = (a, b) => (a != null && b != null ? a - b : null);
  const cheaperBy = askOf(runnerUp) - askOf(winner);
  const kmLess = gap(kmOf(runnerUp), kmOf(winner));
  const newerBy = gap(yearOf(winner), yearOf(runnerUp));
  const than = { year: runnerUp.year, model: runnerUp.model };
  const fewerKm = () => t('cmp.rsn.fewerKm', { n: Math.round(kmLess / 1000) });
  const newer = () => t('cmp.rsn.newer', { n: newerBy });

  // Cheaper, and not behind on mileage or year.
  if (cheaperBy >= 0 && (kmLess ?? 0) >= 0 && (newerBy ?? 0) >= 0) {
    const parts = [];
    if (cheaperBy > 500) parts.push(t('cmp.rsn.cheaper', { n: cheaperBy.toLocaleString('en-MY') }));
    if (kmLess > 5000) parts.push(fewerKm());
    if (newerBy > 0) parts.push(newer());
    if (parts.length) return t('cmp.rsn.than', { parts: parts.join(' · '), ...than });
  }
  // Costs more, but newer or less used.
  if (cheaperBy < 0) {
    const extra = (calcMonthly(winner.selling_price, winner) || 0) - (calcMonthly(runnerUp.selling_price, runnerUp) || 0);
    const gains = [];
    if (kmLess > 10000) gains.push(fewerKm());
    if (newerBy > 0) gains.push(newer());
    if (gains.length && extra > 0) {
      return t('cmp.rsn.forOnly', { gains: gains.join(' + '), m: extra.toLocaleString('en-MY'), ...than });
    }
  }
  // Mixed: name what the winner alone is best at.
  const gains = [];
  if (soleBest(winner, ranked, kmOf, true)) gains.push(t('cmp.rsn.lowestMileage'));
  if (soleBest(winner, ranked, yearOf, false)) gains.push(t('cmp.rsn.newestYear'));
  if (warrantyOf(winner) > 0 && soleBest(winner, ranked, warrantyOf, false)) gains.push(t('cmp.rsn.bestWarranty'));
  return gains.join(', ');
}
