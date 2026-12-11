// RECON-PAGE P0: pure rules for the recon ledger on a Premium mini page. Run: npm run test:reconpage
// Every value is something the seller typed in the car form (auction grade, mileage, origin). The page
// prints it under a fixed "As stated by <name>. Drevo has not checked it." line; nothing here checks it.

export function isReconCar(car) {
  return !!car && (car.is_recon === true || String(car.condition || '').toLowerCase() === 'recon');
}

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// USED-RECON (owner, 2026-12-11: "recon and used car is basically the same, tie them together"): a used car is any
// pre-owned car that is not recon. A new car, and a brand advisor's model card, is neither.
export function isUsedCar(car) {
  if (!car || isReconCar(car)) return false;
  if (car.is_model_card || car.new_car_model_id) return false;
  return String(car.condition || '').toLowerCase() !== 'new';
}

// One stock group on a Recon page: recon AND used cars.
export const isStockCar = (car) => isReconCar(car) || isUsedCar(car);

// Splits a list into the stock group (recon + used) and the rest (new cars, model cards), keeping each list's order.
export function splitRecon(cars) {
  const recon = [], other = [];
  for (const c of cars || []) (isStockCar(c) ? recon : other).push(c);
  return { recon, other };
}

// The stock group's heading follows what is in it: only recon keeps the auction-sheet title; any used car in it
// says what both are. Keys into RECON_COPY.
export function stockHeadingKeys(cars) {
  const list = cars || [];
  const recon = list.some(isReconCar), used = list.some(isUsedCar);
  if (recon && !used) return { eyebrow: 'stockEyebrow', title: 'stockTitle' };
  return { eyebrow: recon ? 'stockEyebrowMixed' : 'stockEyebrowUsed', title: 'stockTitleUsed' };
}

// The three ledger cells of one car. A missing value is null, never a guess.
export function reconLedger(car) {
  const km = Number(car?.mileage);
  return {
    grade: clean(car?.auction_grade, 8) || null,
    interior: clean(car?.interior_grade, 8) || null,
    mileage: Number.isFinite(km) && km > 0 ? Math.round(km) : null,
    origin: clean(car?.import_country, 24) || null,
  };
}

// A page shows the recon ledger only on a Premium page (Lite keeps its basic cards) and only for recon cars.
export function showReconLedger(car, pageBasic) {
  return !pageBasic && isReconCar(car);
}

// "White · 2.5L · Selangor": only the parts the car has.
export function reconSubline(car) {
  const cc = Number(car?.engine_cc);
  const litre = Number.isFinite(cc) && cc >= 600 ? `${(Math.round(cc / 100) / 10).toFixed(1)}L` : null;
  return [clean(car?.colour, 20), litre, clean(car?.state, 24)].filter(Boolean).join(' \u00b7 ');
}

// RECON-TOP (owner, 2026-12-11): what the Recon top shows. The seller unticks cars (hide = ids) and may put their
// cover photo first. Cars keep the page's order (the seller's #N). At most RECON_TOP_CARS cars. Never empty when
// there is a car: if every car is unticked and no cover, all cars show (an empty top would drop the whole look).
export const RECON_TOP_CARS = 5;
export function reconTopSlides(cars, { hide = [], coverUrl = null, cover = false } = {}) {
  const withPhoto = (cars || []).filter((c) => Array.isArray(c?.images) && c.images.some(Boolean));
  const hidden = new Set(hide || []);
  const picked = withPhoto.filter((c) => !hidden.has(c.id));
  const coverOn = !!(cover && coverUrl);
  const list = (picked.length || coverOn ? picked : withPhoto).slice(0, RECON_TOP_CARS);
  return [...(coverOn ? [{ id: 'cover', cover: true, url: coverUrl }] : []), ...list];
}
