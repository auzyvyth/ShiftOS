// One search box for model + variant on the Find me form (FINDME-4, owner 2026-12-20:
// "for models name and variant, I think it be better if it's just 1 field").
//
// Plain version: the buyer has already tapped a brand card. They then type any part of
// the name ("x50 flag", "civic", "myvi av") and this ranks the rows of THAT brand:
//   - new cars: one row per model ("all variants") and one per variant, from
//     new_car_models (the official price list, the same rows /new-cars reads);
//   - used cars: one row per model from CAR_DATA (used cars carry no variant).
// Pure functions, no network and no AI, so tests/findMeSearch.test.mjs can run it.
// Called from src/pages/findme/FindMeWizard.jsx (ModelStep).

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim();

// Small typo tolerance: one letter wrong, missing or extra, for words of 4+ letters.
function nearlyEqual(a, b) {
  if (a === b) return true;
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; let j = 0; let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i += 1; j += 1; continue; }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1; else if (b.length > a.length) j += 1; else { i += 1; j += 1; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

// How well one typed word fits a row's words: 3 starts a word, 2 sits inside one, 1 is a near miss.
function wordScore(q, words) {
  let best = 0;
  for (const w of words) {
    if (w.startsWith(q)) best = Math.max(best, 3);
    else if (q.length >= 2 && w.includes(q)) best = Math.max(best, 2);
    else if (nearlyEqual(q, w.slice(0, q.length + 1)) || nearlyEqual(q, w)) best = Math.max(best, 1);
  }
  return best;
}

// Rows for one brand. `catalogue` = new_car_models rows [{ brand, model, variant }];
// `usedModels` = CAR_DATA[brand]. Returns [{ model, variant }] with variant null = "any".
export function modelOptions({ condition, brand, catalogue = [], usedModels = [] }) {
  if (condition === 'new') {
    const out = [];
    const seen = new Set();
    for (const r of catalogue) {
      if (r.brand !== brand || !r.model) continue;
      if (!seen.has(r.model)) { seen.add(r.model); out.push({ model: r.model, variant: null }); }
    }
    for (const r of catalogue) {
      if (r.brand === brand && r.model && r.variant) out.push({ model: r.model, variant: r.variant });
    }
    return out;
  }
  return [...new Set(usedModels)].map((m) => ({ model: m, variant: null }));
}

// Rank options against what the buyer typed. Every typed word must fit somewhere.
// An empty query lists the models only (no variants), in catalogue order.
export function searchModels(options, query, limit = 8) {
  const words = norm(query).split(' ').filter(Boolean);
  if (words.length === 0) return options.filter((o) => !o.variant).slice(0, limit);
  const scored = [];
  options.forEach((o, i) => {
    const hay = norm(`${o.model} ${o.variant || ''}`).split(' ').filter(Boolean);
    const joined = norm(`${o.model} ${o.variant || ''}`).replace(/ /g, '');
    let total = 0;
    for (const q of words) {
      const s = Math.max(wordScore(q, hay), joined.includes(q) ? 2 : 0);
      if (s === 0) return;
      total += s;
    }
    // A model row beats its own variants when the query names the model only.
    const modelOnly = !o.variant && words.every((q) => wordScore(q, norm(o.model).split(' ')) > 0);
    scored.push({ o, score: total + (modelOnly ? 1 : 0), i });
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, limit).map((x) => x.o);
}

export const optionLabel = (o) => (o.variant ? `${o.model} ${o.variant}` : o.model);
