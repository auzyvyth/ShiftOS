// RUNNING-PLATES (owner 2026-12-16): JPJ's latest running plate number per area, shown on Premium
// new-car pages. ONE rules file, shared by the Console paste box (platform/RunningPlatesTab.jsx) and the
// public block (agent/site/PlatesBlock.jsx). `npm run test:runningplates`.
//
// How the list is kept: the owner copies a whole page (Ctrl+A) that lists the numbers and pastes it in
// Console. `parsePaste` picks the area names and plate codes out of the messy text; `diffPlates` compares
// them with the list on the pages now: a plate still in the paste stays, one no longer there drops off,
// a new one is added. Nothing is fetched from JPJ or any other site by code (JPJ's page sits behind a code
// check; getting past it is out). The paste is by hand.
//
// The table is `running_plates`, written ONLY by `save_running_plates` (superadmin), migration
// 20261217a_running_plates.sql. QUEUED, NOT APPLIED: keep DB_RUNNING_PLATES false until it runs, in the
// same release, or every Premium page asks the DB for a table that is not there.
export const DB_RUNNING_PLATES = false;

// A list not checked for this long is hidden from the public pages (owner: "no sold plates are shown").
export const STALE_HOURS = 72;

export const JPJ_LOOKUP_URL = 'https://www.jpj.gov.my/en/inquiry-of-latest-registration-number/';

export const REGIONS = ['peninsular', 'sarawak', 'sabah'];

// id, region, the names a page may use for it, and the letters its plates start with (a plate whose
// letters do not fit the area is never paired with it, so a stray code on the page cannot land on Johor).
export const AREAS = [
  { id: 'johor', region: 'peninsular', name: 'Johor', names: ['johor', 'johor bahru'], prefix: /^J/ },
  { id: 'kedah', region: 'peninsular', name: 'Kedah', names: ['kedah'], prefix: /^K(?!V)/ },
  { id: 'langkawi', region: 'peninsular', name: 'Langkawi', names: ['langkawi'], prefix: /^KV/ },
  { id: 'kelantan', region: 'peninsular', name: 'Kelantan', names: ['kelantan'], prefix: /^D/ },
  { id: 'kuala_lumpur', region: 'peninsular', name: 'Kuala Lumpur', names: ['kuala lumpur', 'w.p. kuala lumpur', 'wp kuala lumpur', 'wilayah persekutuan kuala lumpur'], prefix: /^[VW]/ },
  { id: 'melaka', region: 'peninsular', name: 'Melaka', names: ['melaka', 'malacca'], prefix: /^M/ },
  { id: 'negeri_sembilan', region: 'peninsular', name: 'Negeri Sembilan', names: ['negeri sembilan', 'n. sembilan', 'n.sembilan'], prefix: /^N/ },
  { id: 'pahang', region: 'peninsular', name: 'Pahang', names: ['pahang'], prefix: /^C/ },
  { id: 'perak', region: 'peninsular', name: 'Perak', names: ['perak'], prefix: /^A/ },
  { id: 'perlis', region: 'peninsular', name: 'Perlis', names: ['perlis'], prefix: /^R/ },
  { id: 'pulau_pinang', region: 'peninsular', name: 'Pulau Pinang', names: ['pulau pinang', 'penang', 'p. pinang', 'p.pinang'], prefix: /^P/ },
  { id: 'selangor', region: 'peninsular', name: 'Selangor', names: ['selangor'], prefix: /^B/ },
  { id: 'terengganu', region: 'peninsular', name: 'Terengganu', names: ['terengganu'], prefix: /^T/ },
  { id: 'putrajaya', region: 'peninsular', name: 'Putrajaya', names: ['putrajaya', 'w.p. putrajaya'], prefix: /^F/ },
  { id: 'kuching', region: 'sarawak', name: 'Kuching', names: ['kuching'], prefix: /^Q/ },
  { id: 'sibu', region: 'sarawak', name: 'Sibu', names: ['sibu'], prefix: /^Q/ },
  { id: 'miri', region: 'sarawak', name: 'Miri', names: ['miri'], prefix: /^Q/ },
  { id: 'sri_aman', region: 'sarawak', name: 'Sri Aman', names: ['sri aman'], prefix: /^Q/ },
  { id: 'sarikei', region: 'sarawak', name: 'Sarikei', names: ['sarikei'], prefix: /^Q/ },
  { id: 'bintulu', region: 'sarawak', name: 'Bintulu', names: ['bintulu'], prefix: /^Q/ },
  { id: 'limbang', region: 'sarawak', name: 'Limbang', names: ['limbang'], prefix: /^Q/ },
  { id: 'kota_samarahan', region: 'sarawak', name: 'Kota Samarahan', names: ['kota samarahan', 'samarahan'], prefix: /^Q/ },
  { id: 'kapit', region: 'sarawak', name: 'Kapit', names: ['kapit'], prefix: /^Q/ },
  { id: 'mukah', region: 'sarawak', name: 'Mukah', names: ['mukah'], prefix: /^Q/ },
  { id: 'betong', region: 'sarawak', name: 'Betong', names: ['betong'], prefix: /^Q/ },
  { id: 'kota_kinabalu', region: 'sabah', name: 'Kota Kinabalu', names: ['kota kinabalu'], prefix: /^S/ },
  { id: 'sandakan', region: 'sabah', name: 'Sandakan', names: ['sandakan'], prefix: /^S/ },
  { id: 'kudat', region: 'sabah', name: 'Kudat', names: ['kudat'], prefix: /^S/ },
  { id: 'tawau', region: 'sabah', name: 'Tawau', names: ['tawau'], prefix: /^S/ },
  { id: 'beaufort', region: 'sabah', name: 'Beaufort', names: ['beaufort'], prefix: /^S/ },
  { id: 'keningau', region: 'sabah', name: 'Keningau', names: ['keningau'], prefix: /^S/ },
  { id: 'lahad_datu', region: 'sabah', name: 'Lahad Datu', names: ['lahad datu'], prefix: /^S/ },
  { id: 'labuan', region: 'sabah', name: 'Labuan', names: ['labuan', 'w.p. labuan'], prefix: /^L/ },
];
const AREA_BY_ID = Object.fromEntries(AREAS.map((a) => [a.id, a]));
const ORDER = Object.fromEntries(AREAS.map((a, i) => [a.id, i]));

export const areaName = (id) => AREA_BY_ID[id]?.name || id;

// Same shape as the DB check: 1-3 letters, a number that does not start with 0, an optional letter.
export const PLATE_RE = /^[A-Z]{1,3}[1-9][0-9]{0,3}[A-Z]?$/;
export function normPlate(s) {
  const p = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return PLATE_RE.test(p) ? p : null;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const canon = (s) => String(s).toLowerCase().replace(/[.\s]+/g, '');
// Every name, longest first, so "Kota Samarahan" wins over "Samarahan" and "Johor Bahru" over "Johor".
// Dots and spaces inside a name are loose ("W.P. Kuala Lumpur" = "WP Kuala Lumpur").
const NAME_LIST = AREAS.flatMap((a) => a.names.map((n) => ({ id: a.id, key: canon(n), n }))).sort((x, y) => y.key.length - x.key.length);
const ID_BY_KEY = Object.fromEntries(NAME_LIST.map((x) => [x.key, x.id]));
const NAME_RE = new RegExp(`(?<![A-Za-z])(${NAME_LIST.map((x) => x.n.split(/[.\s]+/).filter(Boolean).map(esc).join('[.\\s]*')).join('|')})(?![A-Za-z])`, 'gi');
const nameToId = (m) => ID_BY_KEY[canon(m)] || null;
// A plate as a page writes it: capital letters, then the number, then maybe one capital letter; spaces allowed.
const PLATE_TOKEN = /(?<![A-Za-z0-9])([A-Z]{1,3}) ?([1-9][0-9]{0,3})(?: ?([A-Z]))?(?![A-Za-z0-9])/g;
// The text a source puts where an area has no new number.
const NO_UPDATE = /no update|not updated|tiada kemas ?kini|tiada maklumat/i;
// How far after an area's name its plate may sit (a long gap means the pairing is a guess).
const MAX_GAP = 160;

// Text -> { found: [{area, region, plate}], noUpdate: [area ids], areasSeen: n }.
// An area is paired with the first plate after its name that fits its letters, before the next area's name.
export function parsePaste(text) {
  const src = String(text || '').slice(0, 200000);
  const hits = [];
  for (const m of src.matchAll(NAME_RE)) {
    const id = nameToId(m[0]);
    if (id) hits.push({ id, start: m.index, end: m.index + m[0].length });
  }
  const found = [];
  const noUpdate = [];
  const done = new Set();
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (done.has(h.id)) continue;
    const stop = Math.min(i + 1 < hits.length ? hits[i + 1].start : src.length, h.end + MAX_GAP);
    const seg = src.slice(h.end, stop);
    const area = AREA_BY_ID[h.id];
    let plate = null;
    let at = -1;
    for (const p of seg.matchAll(PLATE_TOKEN)) {
      const code = `${p[1]}${p[2]}${p[3] || ''}`;
      if (area.prefix.test(code) && PLATE_RE.test(code)) { plate = code; at = p.index; break; }
    }
    const before = at >= 0 ? seg.slice(0, at) : seg;
    if (NO_UPDATE.test(before)) { done.add(h.id); noUpdate.push(h.id); continue; }
    if (!plate) continue;
    done.add(h.id);
    found.push({ area: h.id, region: area.region, plate });
  }
  found.sort((a, b) => ORDER[a.area] - ORDER[b.area]);
  return { found, noUpdate: noUpdate.filter((id) => !found.some((f) => f.area === id)), areasSeen: new Set(hits.map((h) => h.id)).size };
}

// The list on the pages now vs the paste. The paste becomes the list; this says what that changes.
//  kept    : same area, same plate
//  changed : same area, a new plate (the old one drops off)
//  added   : an area not on the pages yet
//  removed : an area on the pages that the paste no longer has
export function diffPlates(current, next) {
  const now = new Map((current || []).map((r) => [r.area, r.plate]));
  const nxt = new Map((next || []).map((r) => [r.area, r.plate]));
  const kept = [], changed = [], added = [], removed = [];
  for (const r of next || []) {
    if (!now.has(r.area)) added.push(r);
    else if (now.get(r.area) === r.plate) kept.push(r);
    else changed.push({ ...r, from: now.get(r.area) });
  }
  for (const r of current || []) if (!nxt.has(r.area)) removed.push(r);
  const byOrder = (a, b) => (ORDER[a.area] ?? 99) - (ORDER[b.area] ?? 99);
  return { kept: kept.sort(byOrder), changed: changed.sort(byOrder), added: added.sort(byOrder), removed: removed.sort(byOrder) };
}

// Removing this many areas at once without a new number for them asks for a second tick in Console
// (a half-copied page must not wipe the list by accident).
export function needsRemoveConfirm(diff, currentCount) {
  return diff.removed.length >= 3 || (currentCount > 0 && diff.removed.length * 2 >= currentCount);
}

// Rows -> [{region, rows}] in the fixed order, for the page and Console.
export function groupByRegion(rows) {
  const sorted = [...(rows || [])].filter((r) => AREA_BY_ID[r.area]).sort((a, b) => ORDER[a.area] - ORDER[b.area]);
  return REGIONS.map((region) => ({ region, rows: sorted.filter((r) => AREA_BY_ID[r.area].region === region) })).filter((g) => g.rows.length > 0);
}

// The newest check time of the list (every row is stamped on each save).
export function lastChecked(rows) {
  let t = 0;
  for (const r of rows || []) { const v = Date.parse(r.checked_at); if (v > t) t = v; }
  return t ? new Date(t) : null;
}

export function isStale(rows, now = Date.now()) {
  const t = lastChecked(rows);
  return !t || now - t.getTime() > STALE_HOURS * 3600 * 1000;
}

// The rows the RPC takes.
export const toSaveRows = (found) => found.map((r) => ({ area: r.area, region: r.region, plate: r.plate }));
