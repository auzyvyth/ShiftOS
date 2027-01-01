// NEWCAR-CMP (owner 2026-12-31): the rules for comparing new models on /compare and for listing the advisors
// who sell one. Used by pages/ComparePage.jsx and components/offers/AdvisorSheet.jsx.
// Pure (one pure import), so `npm run test:newcarcompare` runs without the project's packages.
import { rebateFor } from './offerPrice.js';

// "5 years / 150,000 km" -> { years: 5, km: '150,000' }. "unlimited km" -> km: 'unlimited'. Unknown = null.
export function warrantyParts(text) {
  const t = String(text || '');
  const years = /(\d+)\s*year/i.exec(t);
  if (!years) return null;
  const km = /([\d,]+)\s*km/i.exec(t);
  return { years: Number(years[1]), km: /unlimited/i.test(t) ? 'unlimited' : km ? km[1] : null };
}

export const warrantyMonths = (text) => {
  const w = warrantyParts(text);
  return w ? w.years * 12 : null;
};

const num = (v) => (Number(v) > 0 ? Number(v) : null);

// What one variant HAS, from new_car_models.specs. The safety and features lists name what a car has, and a
// name that is missing is not proof the car lacks it, so every answer is a value or null, never "no".
export function specFacts(specs) {
  const safety = Array.isArray(specs?.safety) ? specs.safety : [];
  const features = Array.isArray(specs?.features) ? specs.features : [];
  const s = safety.join(' | ');
  const sensorLine = safety.find((x) => /parking sensor/i.test(x));
  const screenLine = features.find((x) => /touchscreen/i.test(x));
  const inch = screenLine ? /([\d.]+)-inch/i.exec(screenLine) : null;
  return {
    airbags: num(specs?.airbags),
    boot: num(specs?.boot_l),
    ps: num(specs?.power_ps),
    nm: num(specs?.torque_nm),
    kml: num(specs?.fuel_kml),
    cc: num(specs?.engine_cc),
    length: num(specs?.length_mm),
    width: num(specs?.width_mm),
    height: num(specs?.height_mm),
    wheelbase: num(specs?.wheelbase_mm),
    tank: num(specs?.fuel_tank_l),
    ncap: specs?.ncap || null,
    warranty: warrantyParts(specs?.warranty),
    aeb: /autonomous emergency braking/i.test(s) ? true : null,
    blind: /blind spot/i.test(s) ? true : null,
    lane: /lane (keeping|departure)/i.test(s) ? true : null,
    camera: /360/.test(s) ? '360' : /reverse camera/i.test(s) ? 'rear' : null,
    sensors: sensorLine ? (/rear parking/i.test(sensorLine) && !/front/i.test(sensorLine) ? 'rear' : 'both') : null,
    screen: screenLine ? { inch: inch ? inch[1] : null, carplay: /carplay/i.test(screenLine) } : null,
    keyless: features.some((x) => /keyless/i.test(x)) ? true : null,
  };
}

// Advisors for one model: the buyer's state first, then those with an offer (bigger rebate first), then the
// database's own order (verified, then reply speed). `offerOf(advisor)` is their live get_deals row or null.
export function sortAdvisors(list, offerOf, buyerState, variantId) {
  const near = (a) => (buyerState && a.state === buyerState ? 1 : 0);
  const worth = (a) => {
    const o = offerOf(a);
    return o ? rebateFor(o, variantId) : -1;
  };
  return (list || []).map((a, i) => [a, i])
    .sort((x, y) => near(y[0]) - near(x[0]) || worth(y[0]) - worth(x[0]) || x[1] - y[1])
    .map(([a]) => a);
}

// The smallest and biggest rebate among the advisors' offers for one variant, or null when none has a rebate.
export function rebateRange(list, offerOf, variantId) {
  const all = (list || []).map((a) => rebateFor(offerOf(a), variantId)).filter((r) => r > 0);
  return all.length ? { min: Math.min(...all), max: Math.max(...all) } : null;
}

// The plain facts for the top of an all-new comparison: [{ key, index }], only where ONE car is ahead and
// every car has the figure. No score and no "best value": for new cars that would rest on price alone.
export function newCarFacts(cols) {
  if ((cols || []).length < 2) return [];
  const sole = (key, get, lowWins) => {
    const vals = cols.map(get);
    if (vals.some((v) => v == null)) return null;
    const best = lowWins ? Math.min(...vals) : Math.max(...vals);
    return vals.filter((v) => v === best).length === 1 ? { key, index: vals.indexOf(best) } : null;
  };
  return [
    sole('cheapest', (c) => num(c.price), true),
    sole('airbags', (c) => c.facts.airbags, false),
    sole('boot', (c) => c.facts.boot, false),
    sole('power', (c) => c.facts.ps, false),
  ].filter(Boolean);
}
