// Variant comparison on Live (LiveCompare.jsx): what the dearer of two variants
// of one new-car model gets that the cheaper one does not. Sellers show this to
// real buyers, so it only ever says what new_car_models.specs says.
//
// Rules (tests/variantCompare.test.mjs):
//  - A number row shows only when BOTH variants state it and they differ.
//  - The equipment list shows only when both variants have the same kinds of
//    list (safety, features). One without a list would make the other look like
//    it adds everything.
//  - "Everything on the X, plus" is filled in from variant X of the same model.
//    If X cannot be found and that variant is the cheaper one, no additions.
//  - The same equipment worded two ways is one item (a family), never "new".
//  - Never a "dearer variant loses X": the sheets leave things out.
//
// Pure: no React, no Supabase.

const text = (s) => String(s || '').trim();
const listOf = (v, k) => (Array.isArray(v?.specs?.[k]) ? v.specs[k].map(text).filter(Boolean) : []);

// Lines that are not a piece of standard equipment: marketing words, optional
// extras, things the car does NOT have, and figures that have their own row.
const NOT_AN_ITEM = /^(everything on|higher |highest |larger battery|limited edition|redesigned|blacked|previous-generation|no |optional )|airbags?\b|km range|^system output/i;

const INHERITS = /^everything on (?:the )?(.+?),? plus$/i;

// One printed line can carry two items ("LED projector headlamps with auto high
// beam"): split them, or the second one reads as new on a variant that lists it
// on its own.
function split(item) {
  const s = text(item);
  let m = s.match(/^(.*headlamps) with (auto high beam|adaptive driving beam)$/i);
  if (m) return [m[1], m[2].replace(/^a/, 'A')];
  m = s.match(/^(.*headlamps), LED DRLs$/i);
  if (m) return [m[1].replace(/^Automatic /i, ''), 'LED daytime running lights', ...(/^automatic /i.test(m[1]) ? ['Auto headlamps'] : [])];
  if (/^auto headlamps and wipers$/i.test(s)) return ['Auto headlamps', 'Auto wipers'];
  if (/^LED headlamps and taillamps$/i.test(s)) return ['LED headlamps', 'LED tail lamps'];
  if (/^electronic parking brake with auto hold$/i.test(s)) return ['Electronic parking brake', 'Auto hold'];
  return [s];
}

// First match wins. `show: true` = when both variants have this family but
// word it differently, print both (a bigger screen, more parking sensors).
const FAMILIES = [
  ['bsview', /blind.?spot view/i],
  ['bsm', /blind.?spot/i],
  ['rcta', /rear cross/i],
  ['fcta', /front cross/i],
  ['parkaeb', /parking collision/i],
  ['aeb', /autonomous emergency braking|forward collision.?avoidance/i],
  ['rcw', /rear collision warning/i],
  ['fcw', /collision warning/i],
  ['lfa', /lane following/i],
  ['lka', /lane keep/i],
  ['lca', /lane change assist/i],
  ['ldw', /lane departure|lane change warning/i],
  ['ica', /cruise assist|traffic jam/i],
  ['cruise', /cruise/i, true],
  ['psensor', /parking sensors/i, true],
  ['autopark', /auto parking|smart parking/i],
  ['360cam', /360|surround view|panoramic view monitor/i],
  ['revcam', /reverse camera|rear camera/i],
  ['soundfx', /active sound/i],
  ['steeraudio', /steering audio/i],
  ['screen', /touchscreen|centre screen|infotainment screen|smart twin screen|curved display|twin [\d.]*-?i?n?c?h? ?screens/i, true],
  ['cluster', /cluster|instrument (display|panel)|digital instrument|multi-info/i, true],
  ['hud', /head-up/i],
  ['audio', /speaker|sound system|\baudio\b|radio/i, true],
  ['carplay', /carplay|android auto/i],
  ['aircon', /air-?con\b|climate|dual-zone a\/c|auto.*a\/c/i, true],
  ['vents', /(air|a\/c|roof) vents/i],
  ['airfilter', /filter|purifier/i],
  ['ahb', /high beam|adaptive driving beam/i],
  ['autohl', /auto headlamps/i],
  ['drl', /daytime running|\bDRL/i],
  ['tail', /tail ?lamps/i],
  ['fog', /fog lamps/i],
  ['headlamps', /headlamps/i, true],
  ['wipers', /wipers/i],
  ['remotestart', /remote (engine )?start/i],
  ['remotelock', /remote locking/i],
  ['keyless', /keyless|push.?start|push-button/i],
  ['tailgate', /tailgate/i, true],
  ['roof', /sunroof|panoramic (glass )?roof/i, true],
  ['seatvent', /^(?!.*power)(?=.*ventilat)(?=.*seat)/i],
  ['passseat', /^(?!.*driver).*passenger/i, true],
  ['splitseat', /60:40|split-?fold|tumble/i],
  ['seatheight', /height-adjustable/i],
  ['powerseat', /(power|powered|electric|\bway\b).*seat|seat.*(power|memory|lumbar)|memory.*seat|lumbar/i, true],
  ['seatmat', /leather|fabric seats/i, true],
  ['steeradj', /tilt and (reach|telescopic)/i],
  ['rvm', /rear-view mirror/i],
  ['mirrors', /mirrors/i],
  ['wcharger', /wireless (phone )?charg|wireless chargers/i],
  ['wheels', /alloys?\b|-inch wheels|steel wheels/i, true],
  ['v2l', /v2l|vehicle-to-load/i],
  ['isofix', /isofix/i],
  ['esc', /stability control/i],
  ['abs', /^abs\b/i],
  ['tpms', /tpms|tyre pressure/i],
  ['daw', /driver attention/i],
  ['departure', /departure alert/i],
];

// What is printed: the sheet's words without the bracketed detail (kept for
// parking sensors, where the bracket is the whole difference).
function shown(item) {
  return /parking sensors/i.test(item) ? item : text(item.replace(/\s*\([^)]*\)/g, ''));
}
function family(item) {
  const f = FAMILIES.find(([, re]) => re.test(item));
  return f ? { key: f[0], show: !!f[2] } : { key: shown(item).toLowerCase(), show: false };
}

// family key -> { labels: [..], show }
function group(items) {
  const out = new Map();
  for (const raw of items) {
    for (const part of split(raw)) {
      if (!part || NOT_AN_ITEM.test(part)) continue;
      const { key, show } = family(part);
      const g = out.get(key) || { labels: [], show };
      const label = shown(part);
      if (!g.labels.some((l) => l.toLowerCase() === label.toLowerCase())) g.labels.push(label);
      out.set(key, g);
    }
  }
  return out;
}

// A variant's equipment with "Everything on the X, plus" filled in. Own lines
// replace the inherited ones of the same family. complete=false: X not found.
function equipment(variants, v, seen = new Set()) {
  seen.add(v.model_id);
  const own = [...listOf(v, 'safety'), ...listOf(v, 'features')];
  let complete = true;
  let base = new Map();
  for (const line of own) {
    const m = line.match(INHERITS);
    if (!m) continue;
    const name = m[1].toLowerCase();
    const parent = variants.find((x) => !seen.has(x.model_id) && text(x.variant).toLowerCase().includes(name));
    if (!parent) { complete = false; continue; }
    const got = equipment(variants, parent, seen);
    complete = complete && got.complete;
    base = got.items;
  }
  const mine = group(own);
  return { items: new Map([...base, ...mine]), complete };
}

const num = (v) => Number(v).toLocaleString('en-MY');
const driveWords = (d) => (/all-?wheel|\bawd\b/i.test(d) ? 'AWD' : /front/i.test(d) ? 'FWD' : /rear|\brwd\b/i.test(d) ? 'RWD' : text(d));

// [key, (variant) => printed value or null]. The screen names each key.
const NUMBERS = [
  ['engine', (v) => (v.specs?.engine || (v.specs?.engine_cc ? `${num(v.specs.engine_cc)} cc` : null))],
  ['power', (v) => (v.specs?.power_ps ? `${v.specs.power_ps} PS` : null)],
  ['torque', (v) => (v.specs?.torque_nm ? `${v.specs.torque_nm} Nm` : null)],
  ['gearbox', (v) => v.transmission || null],
  ['fuel', (v) => v.fuel_type || null],
  ['drive', (v) => (v.specs?.drive ? driveWords(v.specs.drive) : null)],
  ['zero100', (v) => (v.specs?.zero_100_s ? `${v.specs.zero_100_s} s` : null)],
  ['economy', (v) => (v.specs?.fuel_kml ? `${v.specs.fuel_kml} km/L` : null)],
  ['battery', (v) => (v.specs?.battery_kwh ? `${v.specs.battery_kwh} kWh` : null)],
  ['range', (v) => (v.specs?.range_km ? `${num(v.specs.range_km)} km` : null)],
  ['seats', (v) => (v.specs?.seats ? String(v.specs.seats) : null)],
  ['airbags', (v) => (v.specs?.airbags ? String(v.specs.airbags) : null)],
  ['wheels', (v) => v.specs?.wheels || null],
  ['boot', (v) => (v.specs?.boot_l ? `${num(v.specs.boot_l)} L` : null)],
];

// `variants` = every priced variant of the model (get_new_car_listing_info),
// aId/bId = the two picked. low is always the cheaper one, so "adds" can only
// ever read upwards. null = not two different variants of this list.
export function compareVariants(variants, aId, bId) {
  const list = (variants || []).filter((v) => v && v.price != null)
    .slice().sort((x, y) => Number(x.price) - Number(y.price));
  const i = list.findIndex((v) => v.model_id === aId);
  const j = list.findIndex((v) => v.model_id === bId);
  if (i < 0 || j < 0 || i === j) return null;
  const low = list[Math.min(i, j)];
  const high = list[Math.max(i, j)];

  const rows = [];
  for (const [key, read] of NUMBERS) {
    const a = read(low);
    const b = read(high);
    if (a && b && String(a).toLowerCase() !== String(b).toLowerCase()) rows.push({ key, low: a, high: b });
  }

  const sameKinds = ['safety', 'features'].every((k) => (listOf(low, k).length > 0) === (listOf(high, k).length > 0));
  const lo = equipment(list, low);
  const hi = equipment(list, high);
  const hasEquipment = sameKinds && lo.items.size > 0 && hi.items.size > 0 && lo.complete;
  const adds = [];
  const differs = [];
  if (hasEquipment) {
    // A number row already says the wheels: don't print them twice.
    const wheelsRow = rows.some((r) => r.key === 'wheels') || (low.specs?.wheels && high.specs?.wheels);
    for (const [key, g] of hi.items) {
      if (key === 'wheels' && wheelsRow) continue;
      const had = lo.items.get(key);
      if (!had) adds.push(...g.labels);
      else if (g.show && g.labels.join().toLowerCase() !== had.labels.join().toLowerCase()) {
        differs.push({ key, low: had.labels.join(', '), high: g.labels.join(', ') });
      }
    }
  }
  return { low, high, rows, differs, adds, hasEquipment };
}
