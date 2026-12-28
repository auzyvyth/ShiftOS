// Malaysian road tax estimate (Peninsular Malaysia, private petrol car).
// Two JPJ scales: saloon (sedan / hatchback / coupe / wagon / convertible) and
// non-saloon (SUV / MPV / pickup / van). No body type = saloon.
// Electric cars are taxed by motor power, not cc, so they return null here.
// Returns RM (annual), rounded. Returns null if cc is missing/invalid.

// [upTo cc, base RM, per cc above `from`, from]
const SALOON = [
  [1000, 20, 0, 0], [1200, 55, 0, 0], [1400, 70, 0, 0], [1600, 90, 0, 0],
  [1800, 200, 0.40, 1600], [2000, 280, 0.50, 1800], [2500, 380, 1.00, 2000],
  [3000, 880, 2.50, 2500], [Infinity, 2130, 4.50, 3000],
];
const NON_SALOON = [
  [1000, 20, 0, 0], [1200, 85, 0, 0], [1400, 100, 0, 0], [1600, 120, 0, 0],
  [1800, 300, 0.30, 1600], [2000, 360, 0.40, 1800], [2500, 440, 0.80, 2000],
  [3000, 840, 1.60, 2500], [Infinity, 1640, 1.60, 3000],
];

export function isNonSaloon(bodyType) {
  return /suv|mpv|pick-?up|van|truck|4x4/i.test(String(bodyType || ''));
}

export function estimateRoadTax(engineCc, bodyType) {
  const cc = Number(engineCc);
  if (!cc || cc <= 0) return null;
  const [, base, perCc, from] = (isNonSaloon(bodyType) ? NON_SALOON : SALOON).find(([max]) => cc <= max);
  return Math.round(base + (cc - from) * perCc);
}
