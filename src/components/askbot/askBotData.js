// Reads for the car assistant (ASK-2). Three, all on the public view, all through publicClient
// (a public read must never wait on a login): a lean index of the live stock (no photos, kept
// 5 min, loaded only when the chat opens), the ids of cars mentioning a feature word, and the
// few cards a reply shows. Nothing is written; nothing private is selected.
import { publicClient } from '../../supabaseClient';
import { withTimeout } from '../../config/marketplaceConfig';
import { buildVocab, indexRow, INDEX_FIELDS } from '../../utils/askCar';

const LIVE = ['available', 'reserved'];
const INDEX_TTL = 5 * 60 * 1000;
const CARD_FIELDS = 'id,slug,listing_title,brand,model,variant,year,selling_price,mileage,state,images,condition,is_model_card';

let indexCache = null;
let indexInflight = null;
export function loadIndex() {
  if (indexCache && Date.now() - indexCache.at < INDEX_TTL) return Promise.resolve(indexCache);
  if (indexInflight) return indexInflight;
  indexInflight = withTimeout(
    publicClient.from('public_car_listings').select(INDEX_FIELDS)
      .in('status', LIVE) // new-car model cards too: the assistant offers them when no used car fits
      .order('created_at', { ascending: false }).limit(1500),
  ).then(({ data, error }) => {
    if (error) throw error;
    const rows = (data || []).map(indexRow);
    indexCache = { at: Date.now(), rows, vocab: buildVocab(rows) };
    return indexCache;
  }).finally(() => { indexInflight = null; });
  return indexInflight;
}

// Which cars mention a word in options / features / specs / variant. A failed read is left out of
// the map, so the word stays a strict filter instead of being dropped as "nobody has it".
const termCache = new Map();
async function loadTerm(term) {
  if (termCache.has(term)) return termCache.get(term);
  const s = term.replace(/[^a-z0-9 -]/g, '').trim().slice(0, 24);
  if (!s) { const none = new Set(); termCache.set(term, none); return none; }
  try {
    const { data, error } = await withTimeout(
      publicClient.from('public_car_listings').select('id')
        .in('status', LIVE)
        .or(`options.ilike.%${s}%,features.ilike.%${s}%,specs.ilike.%${s}%,variant.ilike.%${s}%`)
        .limit(1500),
    );
    if (error) return null;
    const ids = new Set((data || []).map((r) => r.id));
    termCache.set(term, ids);
    return ids;
  } catch { return null; }
}
export async function loadTerms(words) {
  const map = new Map();
  const got = await Promise.all((words || []).slice(0, 3).map(loadTerm));
  (words || []).slice(0, 3).forEach((w, i) => { if (got[i]) map.set(w, got[i]); });
  return map;
}

// The cards a reply shows, in the order asked for.
const cardCache = new Map();
export async function loadCards(ids) {
  const missing = ids.filter((id) => !cardCache.has(id));
  if (missing.length) {
    const { data, error } = await withTimeout(
      publicClient.from('public_car_listings').select(CARD_FIELDS).in('id', missing),
    );
    if (error) throw error;
    (data || []).forEach((c) => cardCache.set(c.id, {
      id: c.id, slug: c.slug, title: c.listing_title || `${c.year || ''} ${c.brand || ''} ${c.model || ''}`.trim(),
      variant: c.variant || '', price: c.selling_price, mileage: c.mileage, state: c.state,
      brand: c.brand, condition: c.condition, isModelCard: !!c.is_model_card, // RATE-ONE: the card's monthly starts at this car's rate
      img: Array.isArray(c.images) ? c.images[0] || null : null,
    }));
  }
  return ids.map((id) => cardCache.get(id)).filter(Boolean);
}
