// SELLER-PROOF: a count shown to the public is rounded DOWN and printed with a
// "+", so it is never bigger than the truth and never needs a daily edit.
// Under 5 sellers nothing is shown (a small number reads as weak, not honest).
// 5-9 -> 5, 10 and up -> the tens (22 -> 20).
export function roundSellers(n) {
  if (!Number.isFinite(n) || n < 5) return null;
  return n < 10 ? 5 : Math.floor(n / 10) * 10;
}
export const sellersLabel = (n) => {
  const r = roundSellers(n);
  return r == null ? null : `${r}+`;
};

// Live cars: same idea, rounded down to the tens, nothing under 20.
export function roundCars(n) {
  if (!Number.isFinite(n) || n < 20) return null;
  return Math.floor(n / 10) * 10;
}
