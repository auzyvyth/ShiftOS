// LEAD-CAR (owner, 1 Jan 2027: "the lead doesn't say which car, let's fix it").
// Which of the seller's own cars is a Facebook / Instagram buyer asking about?
//
// A comment on a post Drevo sent already carries its car (zernio-webhook carOfPost). A private
// message, or a comment on the seller's own post, does not. This reads the buyer's words and
// answers ONLY when exactly one of the seller's cars for sale fits: a Drevo car link, or the
// model's name (a year in the message must match, and chooses between two of the same model).
// When in doubt it answers null and the lead stays blank; the seller taps "Link a car". A wrong car is worse than none.
//
// Pure: no network, no database. `npm run test:carfromtext`.
// Connects to: zernio-webhook/index.ts (handleInbox), which passes the id to social_lead_ingest().

const ENDINGS = '(?:nya|ke|kah)?';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "HR-V" -> hr, v   "X50" -> x, 50   "e.MAS 7" -> e, mas, 7
const parts = (name) => String(name || '').toLowerCase().match(/\p{L}+|\p{N}+/gu) || [];
const pattern = (words) => words.map(esc).join('[\\s.\\-]{0,2}');

// Every place the words appear, as [start, end] of the model itself.
function spans(text, words) {
  if (!words.length) return [];
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${pattern(words)}(?=${ENDINGS}(?![\\p{L}\\p{N}]))`, 'giu');
  return [...text.matchAll(re)].map((m) => [m.index, m.index + m[0].length]);
}

// "IS", "NX", "911", "3" are ordinary words or numbers on their own: they need the brand in front.
const needsBrand = (words) => {
  const joined = words.join('');
  return /^\p{N}+$/u.test(joined) || (/^\p{L}+$/u.test(joined) && joined.length <= 2);
};

// Another model hides behind a longer name: a seller with only a Seal is not being asked about it
// when the buyer writes "Seal 6". [model as one word]: the word that makes it a different car.
const OTHER_MODEL = {
  civic: 'type[\\s\\-]?r', city: 'hatchback', corolla: 'cross', yaris: 'cross', seal: '6',
  s70: 'rs', j5: 'ev', j7: 'phev', emas7: 'phev', omodac9: 'phev', t2: 'i[\\s\\-]?dm',
};
const isOtherModel = (text, car, [start, end]) => {
  const key = parts(car.model).join('');
  if (key === 'yaris' && /gr[\s.\-]{0,2}$/i.test(text.slice(0, start))) return true;
  return !!OTHER_MODEL[key] && new RegExp(`^[\\s.\\-]{0,2}${OTHER_MODEL[key]}(?![\\p{L}\\p{N}])`, 'iu').test(text.slice(end));
};

// The car page links in the message: https://drevo.my/cars/<slug>
const linkedSlugs = (text) => [...text.matchAll(/drevo\.my\/cars\/([a-z0-9-]+)/gi)].map((m) => m[1].toLowerCase());

/**
 * cars: the seller's own cars for sale, [{ id, brand, model, year, slug }].
 * Returns one car id, or null.
 */
export function carFromText(text, cars) {
  const t = String(text || '');
  const list = Array.isArray(cars) ? cars.filter((c) => c && c.id) : [];
  if (!t.trim() || !list.length) return null;

  const slugs = linkedSlugs(t);
  if (slugs.length) {
    const linked = list.filter((c) => c.slug && slugs.includes(String(c.slug).toLowerCase()));
    return linked.length === 1 ? linked[0].id : null;
  }

  // Find each model named. "Civic Type R" swallows the "Civic" inside it.
  const found = [];
  for (const car of list) {
    const model = parts(car.model);
    const words = needsBrand(model) ? [...parts(car.brand), ...model] : model;
    for (const span of spans(t, words)) found.push({ car, span });
  }
  const inside = (a, b) => a[0] >= b[0] && a[1] <= b[1] && a[1] - a[0] < b[1] - b[0];
  const named = found.filter((f) => !found.some((o) => inside(f.span, o.span)) && !isOtherModel(t, f.car, f.span));
  let hits = [...new Set(named.map((f) => f.car))];

  // A year in the message ("myvi 2022") must be the car's year.
  const years = t.match(/(?<![\p{N},.])(?:19|20)\d{2}(?![\p{N},.])/gu) || [];
  if (years.length) hits = hits.filter((c) => !c.year || years.includes(String(c.year)));

  return hits.length === 1 ? hits[0].id : null;
}
