// USAGE-PAGE: the arrows and the "Needs work" list of Console > Usage. Pure, tested: npm run test:usage.

// Change against the period before, in whole percent. null = nothing to compare with.
export function change(cur, prev) {
  if (!prev) return null;
  return Math.round(((Number(cur) - prev) / prev) * 100);
}

export const FELL = -20;     // "fell 20% or more"
export const MIN_BEFORE = 5; // ...from at least this many, so 2 becoming 1 is not a warning
export const MAX_ITEMS = 3;

// items: [{ key, name, cur, prev, tip, of }]. `of` = how many could have used it (sellers who said
// yes); give it only once counting has run long enough to mean something.
export function needsWork(items, max = MAX_ITEMS) {
  const fell = items
    .filter((x) => x.prev >= MIN_BEFORE && change(x.cur, x.prev) <= FELL)
    .sort((a, b) => change(a.cur, a.prev) - change(b.cur, b.prev));
  const rare = items
    .filter((x) => x.of >= MIN_BEFORE && x.cur <= x.of / 10 && !fell.includes(x))
    .sort((a, b) => a.cur - b.cur);
  return [
    ...fell.map((x) => ({ ...x, why: "fell" })),
    ...rare.map((x) => ({ ...x, why: "rare" })),
  ].slice(0, max);
}

// Puts the counted rows on the full list of names, so nothing is missing for having zero.
// `comparable` = false when counting had not started for the whole period before.
export function fill(names, rows, keyOf, comparable = true) {
  const byKey = new Map((rows || []).map((r) => [keyOf(r), r]));
  return names.map(([key, name]) => {
    const r = byKey.get(key);
    return { key, name, cur: Number(r?.cur) || 0, prev: comparable ? Number(r?.prev) || 0 : 0 };
  });
}
