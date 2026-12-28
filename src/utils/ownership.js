// Cost-of-ownership estimates for the Malaysian market.
// Formulas mirror the vetted ones in LeadDrawer (JPJ road tax + PIAM insurance
// tariff) so figures stay consistent across the app. Kept light so the public
// ComparePage can use them without pulling extra weight.

import { motorPremium, insuranceRegion } from './motorInsurance.js';
import { estimateRoadTax } from './roadTax.js';

// Round raw CC to the nearest 100 before any calculation.
// Manufacturers often declare 1998cc, 2494cc etc. for a "2.0L" or "2.5L" engine
// — the difference is a production tolerance, not a meaningfully different car.
// Without rounding, 1998cc and 2000cc yield different road-tax figures (RM478 vs
// RM480) which confuses buyers comparing essentially identical models.
function normaliseCC(cc) {
  const raw = parseFloat(cc);
  if (!raw || raw <= 0) return null;
  return Math.round(raw / 100) * 100;
}

// ─── Road tax ────────────────────────────────────────────────────────────────
// The one table, src/utils/roadTax.js (saloon and SUV / MPV scales). The copy
// that lived here overcharged every engine above 1,800cc.
export function calcRoadTaxEst(cc, bodyType) {
  const c = normaliseCC(cc);
  return c ? estimateRoadTax(c, bodyType) : null;
}

// ─── Comprehensive insurance (former motor tariff, 0% NCD) ───────────────────
// The one formula, src/utils/motorInsurance.js (by engine cc + value, East
// Malaysia rates for Sabah/Sarawak/Labuan). The copy that lived here had no cc
// and gave about half the tariff figure. No cc = null, never a guess.
export function calcInsuranceAnnual(sum, cc, state) {
  const est = motorPremium({ sumInsured: sum, cc, ncd: 0, region: insuranceRegion(state) });
  return est ? est.total : null;
}

// ─── Annual fuel cost ────────────────────────────────────────────────────────
// fuel_consumption is km/L (the car form's "Fuel Economy"), NOT L/100km.
// Without it, estimates from engine size (normalised to nearest 100cc).
// Assumes 15 000 km/year.
const FUEL_PRICE = { petrol: 2.05, ron95: 2.05, ron97: 3.47, diesel: 2.15, hybrid: 2.05 };
const ANNUAL_KM = 15000;

export function estAnnualFuel(car) {
  const ft = String(car.fuel_type || '').toLowerCase();
  if (ft.includes('electric') || ft === 'ev') return null;
  const price = FUEL_PRICE[ft] || FUEL_PRICE.petrol;
  let kmpl = parseFloat(car.fuel_consumption);
  let estimated = false;
  if (!kmpl || kmpl <= 0) {
    const c = normaliseCC(car.engine_cc);
    if (!c) return null;
    kmpl = 18000 / c; // rough heuristic: ~13.8 km/L for a 1300cc car
    estimated = true;
  }
  const rm = Math.round((ANNUAL_KM / kmpl) * price);
  return { rm, estimated };
}

// ─── Combined yearly running cost (road tax + insurance + fuel) ──────────────
// All three or nothing: a total with a part missing (hidden price, no cc) would
// look cheaper than a full one.
export function estRunningCost(car) {
  const tax = calcRoadTaxEst(car.engine_cc, car.body_type);
  const ins = calcInsuranceAnnual(car.selling_price, car.engine_cc, car.state);
  const fuel = estAnnualFuel(car);
  if (tax == null || ins == null || !fuel) return null;
  return tax + ins + fuel.rm;
}
