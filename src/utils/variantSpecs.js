// Variant comparison for brands without a typed brochure list: built from new_car_models.specs.
//
// How it connects: utils/variantCompare.js calls specsRows() for every brand but Proton.
//   specs.features / specs.safety  -> one row per kind of equipment (FAMILIES)
//   figures (power, wheels, ...)   -> one row each (FIGURES)
//
// Those lists are highlights, not full equipment lists, so the rules are strict
// (tests/variantCompare.test.mjs). Sellers show this to real buyers.
//  - A cell is true or text, or null = "not listed". Never false: the screen never says a car lacks it.
//  - A row a cheaper variant lists and a dearer one does not is dropped: that is a gap in the list,
//    not a downgrade we can claim.
//  - "Everything on the X, plus" is filled in from variant X of the same model.
//  - Equipment rows only when every variant has the same kinds of list.
//  - A figure row only when every variant states it.
// Pure: no React, no Supabase.

const text = (s) => String(s || '').trim();
const listOf = (v, k) => (Array.isArray(v?.specs?.[k]) ? v.specs[k].map(text).filter(Boolean) : []);
const both = (en, ms) => (ms && ms !== en ? { en, ms } : en);
const num = (v) => Number(v).toLocaleString('en-MY');

// Not a piece of standard equipment: marketing words, optional extras, things the
// car does NOT have, and figures that have their own row.
const NOT_AN_ITEM = /^(everything on|higher |highest |larger battery|limited edition|redesigned|blacked|previous-generation|no |optional )|airbags?\b|km range|^system output|^dual motor|^all-wheel drive|\bawd\b|^boot \d/i;
const INHERITS = /^everything on (?:the )?(.+?),? plus$/i;

// One printed line can carry two items: split them, or the second reads as new.
function split(item) {
  const s = text(item);
  let m = s.match(/^(.*headlamps) with (auto high beam|adaptive driving beam)$/i);
  if (m) return [m[1], m[2].replace(/^a/, 'A')];
  m = s.match(/^(.*headlamps), LED DRLs$/i);
  if (m) return [m[1].replace(/^Automatic /i, ''), 'LED daytime running lights', ...(/^automatic /i.test(m[1]) ? ['Auto headlamps'] : [])];
  if (/^auto headlamps and wipers$/i.test(s)) return ['Auto headlamps', 'Auto wipers'];
  if (/^LED headlamps and taillamps$/i.test(s)) return ['LED headlamps', 'LED tail lamps'];
  if (/^electronic parking brake with auto hold$/i.test(s)) return ['Electronic parking brake', 'Auto hold'];
  m = s.match(/^additional ADAS \((.*)\)$/i);
  if (m) return m[1].split(/,\s*/).map((x) => ({ aeb: 'Autonomous emergency braking', bsm: 'Blind spot monitor', acc: 'Adaptive cruise control' }[x.toLowerCase()] || x));
  return [s];
}

const inch = (l) => { const m = l.match(/([\d.]+)[- ]?inch/i); return m ? `${m[1]}"` : true; };
const count = (re) => (l) => { const m = l.match(re); return m ? m[1] : true; };
const sensors = (l) => {
  const pair = l.match(/(\d) front[^\d]*(\d) rear/i) || l.match(/front \(x(\d)\) and rear \(x(\d)\)/i);
  if (pair) return both(`${pair[1]} front, ${pair[2]} rear`, `${pair[1]} depan, ${pair[2]} belakang`);
  return both('Rear', 'Belakang');
};
const aircon = (l) => (/manual/i.test(l) ? 'Manual' : /dual-?zone/i.test(l) ? both('Dual zone', 'Dua zon') : 'Auto');
const cushion = (l) => (/nappa/i.test(l) ? 'Nappa' : /leatherette/i.test(l) ? both('Leatherette', 'Kulit sintetik') : /leather/i.test(l) ? both('Leather', 'Kulit') : both('Fabric', 'Fabrik'));

// [key, pattern, English, Malay, value?]. First match wins. value(label) turns the
// printed words into a short cell; without it the cell is a tick.
const FAMILIES = [
  ['bsview', /blind.?spot view/i, 'Blind spot view camera', 'Kamera titik buta'],
  ['bsm', /blind.?spot/i, 'Blind spot monitor', 'Amaran titik buta'],
  ['rcta', /rear cross/i, 'Rear cross traffic alert', 'Amaran lintasan belakang'],
  ['fcta', /front cross/i, 'Front cross traffic alert', 'Amaran lintasan hadapan'],
  ['parkaeb', /parking collision/i, 'Parking auto brake', 'Brek automatik semasa parkir'],
  ['aeb', /autonomous emergency braking|forward collision.?avoidance/i, 'Autonomous emergency braking', 'Brek kecemasan automatik'],
  ['rcw', /rear collision warning/i, 'Rear collision warning', 'Amaran perlanggaran belakang'],
  ['fcw', /collision warning/i, 'Collision warning', 'Amaran perlanggaran'],
  ['lfa', /lane following/i, 'Lane following assist', 'Bantuan ikut lorong'],
  ['lka', /lane keep/i, 'Lane keeping assist', 'Bantuan kekal lorong'],
  ['lca', /lane change assist/i, 'Lane change assist', 'Bantuan tukar lorong'],
  ['ldw', /lane departure|lane change warning/i, 'Lane departure warning', 'Amaran keluar lorong'],
  ['ica', /cruise assist|traffic jam/i, 'Intelligent cruise assist', 'Bantuan jelajah pintar'],
  ['cruise', /cruise/i, 'Cruise control', 'Kawalan jelajah', (l) => (/smart|adaptive/i.test(l) ? both('Adaptive', 'Adaptif') : true)],
  ['psensor', /parking sensors/i, 'Parking sensors', 'Sensor parkir', sensors],
  ['autopark', /auto parking|smart parking/i, 'Auto parking', 'Parkir automatik'],
  ['360cam', /360|surround view|panoramic view monitor/i, '360 camera', 'Kamera 360'],
  ['revcam', /reverse camera|rear camera/i, 'Reverse camera', 'Kamera undur'],
  ['dow', /door open(ing)? warning/i, 'Door opening warning', 'Amaran buka pintu'],
  ['adas', /ADAS/, 'Driver assistance suite (ADAS)', 'Pakej bantuan pemanduan (ADAS)'],
  ['soundfx', /active sound/i, 'Active sound', 'Bunyi sport aktif'],
  ['steeraudio', /steering audio/i, 'Audio controls on the wheel', 'Kawalan audio di stereng'],
  ['screen', /touchscreen|centre screen|infotainment screen|smart twin screen|curved display|twin [\d.]*-?i?n?c?h? ?screens/i, 'Screen', 'Skrin', inch],
  ['cluster', /cluster|instrument (display|panel)|digital instrument|multi-info/i, 'Digital instrument panel', 'Panel meter digital'],
  ['hud', /head-up/i, 'Head-up display', 'Paparan cermin depan (HUD)'],
  ['audio', /speaker|sound system|\baudio\b|radio/i, 'Speakers', 'Pembesar suara', count(/(\d+)[- ]speaker/i)],
  ['carplay', /carplay|android auto/i, 'Apple CarPlay and Android Auto', 'Apple CarPlay dan Android Auto'],
  ['aircon', /air-?con\b|climate|dual-zone a\/c|auto.*a\/c/i, 'Air conditioning', 'Penghawa dingin', aircon],
  ['vents', /(air|a\/c|roof) vents/i, 'Rear air vents', 'Lubang angin belakang'],
  ['airfilter', /filter|purifier/i, 'Cabin air filter', 'Penapis udara kabin'],
  ['ahb', /high beam|adaptive driving beam/i, 'Auto high beam', 'Lampu tinggi automatik'],
  ['autohl', /auto headlamps/i, 'Auto headlamps', 'Lampu utama automatik'],
  ['drl', /daytime running|\bDRL/i, 'Daytime running lights', 'Lampu siang'],
  ['tail', /tail ?lamps/i, 'LED tail lamps', 'Lampu belakang LED'],
  ['fog', /fog lamps/i, 'Fog lamps', 'Lampu kabus'],
  ['headlamps', /headlamps/i, 'Headlamps', 'Lampu utama', (l) => (/halogen/i.test(l) ? 'Halogen' : /projector/i.test(l) ? both('LED projector', 'LED projektor') : 'LED')],
  ['wipers', /wipers/i, 'Auto wipers', 'Wiper automatik'],
  ['remotestart', /remote (engine )?start/i, 'Remote engine start', 'Hidup enjin jarak jauh'],
  ['remotelock', /remote locking/i, 'Remote locking', 'Kunci jarak jauh'],
  ['keyless', /keyless|push.?start|push-button/i, 'Keyless push start', 'Butang hidup tanpa kunci'],
  ['tailgate', /tailgate/i, 'Power tailgate', 'But belakang elektrik'],
  ['roof', /sunroof|panoramic (glass )?roof/i, 'Sunroof', 'Sunroof'],
  ['seatvent', /^(?!.*power)(?=.*ventilat)(?=.*seat)/i, 'Ventilated front seats', 'Kerusi hadapan berventilasi'],
  ['passseat', /^(?!.*driver).*passenger/i, 'Power passenger seat', 'Kerusi penumpang elektrik', (l) => (/manual/i.test(l) ? 'Manual' : true)],
  ['splitseat', /60:40|split-?fold|tumble/i, 'Split-folding rear seats', 'Kerusi belakang boleh lipat'],
  ['seatheight', /height-adjustable/i, 'Height-adjustable driver seat', 'Laras tinggi kerusi pemandu'],
  ['powerseat', /(power|powered|electric|\bway\b).*seat|seat.*(power|memory|lumbar)|memory.*seat|lumbar|\d-way power/i, 'Power seats', 'Kerusi elektrik'],
  ['seatmat', /leather|fabric seats/i, 'Seats', 'Kerusi', cushion],
  ['steeradj', /tilt and (reach|telescopic)/i, 'Tilt and reach steering', 'Stereng boleh laras'],
  ['rvm', /rear-view mirror/i, 'Auto dimming mirror', 'Cermin anti silau'],
  ['mirrors', /mirrors/i, 'Folding side mirrors', 'Cermin sisi lipat'],
  ['wcharger', /wireless (phone )?charg|wireless chargers/i, 'Wireless phone charger', 'Pengecas tanpa wayar'],
  ['wheels', /alloys?\b|-inch wheels|steel wheels/i, 'Wheels', 'Rim', inch],
  ['v2l', /v2l|vehicle-to-load/i, 'Power out (V2L)', 'Bekal kuasa (V2L)'],
  ['isofix', /isofix/i, 'ISOFIX child seat mounts', 'ISOFIX'],
  ['esc', /stability control/i, 'Stability control', 'Kawalan kestabilan'],
  ['abs', /^abs\b/i, 'ABS', 'ABS'],
  ['tpms', /tpms|tyre pressure/i, 'Tyre pressure monitor', 'Pemantau tekanan tayar'],
  ['daw', /driver attention/i, 'Driver attention warning', 'Amaran tumpuan pemandu'],
  ['departure', /departure alert/i, 'Front departure alert', 'Amaran kereta depan bergerak'],
  ['frunk', /front boot|frunk/i, 'Front boot', 'But hadapan', count(/([\d.]+ ?L)\b/i)],
  ['epb', /electronic parking brake/i, 'Electronic parking brake', 'Brek parkir elektronik'],
  ['ambient', /ambient light/i, 'Ambient lighting', 'Lampu ambien', (l) => (/multi/i.test(l) ? both('Multicolour', 'Pelbagai warna') : true)],
  ['drivemodes', /drive modes?\b/i, 'Drive modes', 'Mod pemanduan'],
  ['blade', /blade .*battery/i, 'BYD Blade battery', 'Bateri BYD Blade'],
];

// Malay for lines no family covers. A line missing here shows as printed.
const MALAY = {
  'Vehicle refrigerator': 'Peti sejuk dalam kereta', 'Heat pump': 'Pam haba', 'Multi-link rear suspension': 'Suspensi belakang multi-link',
  'Frequency selective damping shock absorbers': 'Penyerap hentak FSD', 'Digital Key': 'Kunci digital', 'Red brake calipers': 'Angkup brek merah',
  'DiSus-C adaptive suspension': 'Suspensi adaptif DiSus-C', 'Sunglass holder': 'Bekas cermin mata', 'Red 4-piston performance brake calipers': 'Angkup brek merah 4 piston',
  'BYD Flash Charging': 'Cas kilat BYD', 'DiSus-C adaptive damping': 'Suspensi adaptif DiSus-C', 'Perforated front brake discs': 'Cakera brek hadapan berlubang',
  'Safe Exit Assist': 'Bantuan keluar selamat', 'Rear occupant alert': 'Peringatan penumpang belakang', 'Paddle shifters': 'Tukar gear di stereng',
  'Rear window sunshades': 'Bidai tingkap belakang', 'Hill start assist': 'Bantuan mula di bukit', 'Emergency stop signal': 'Isyarat berhenti kecemasan',
  'Tyre repair kit': 'Kit baiki tayar', 'Auto hold': 'Tahan brek automatik', 'All-round disc brakes': 'Brek cakera 4 roda', 'Seat-back tables': 'Meja belakang kerusi',
  'Full-size spare': 'Tayar ganti saiz penuh', 'Floor centre console': 'Konsol tengah', 'Power sliding doors': 'Pintu gelangsar elektrik',
  'Individual 2nd-row seats': 'Kerusi baris kedua berasingan', 'Front and rear dashcam': 'Kamera rakaman depan dan belakang', 'Front dash cam': 'Kamera rakaman hadapan',
  'Traction control': 'Kawalan cengkaman', 'Overspeed alarm': 'Amaran had laju', 'Matte black exterior': 'Warna hitam matte', 'Crawl Control': 'Kawalan merangkak',
  'LED welcome light': 'Lampu alu-aluan LED', 'Pedal misoperation control': 'Kawalan tersalah tekan pedal', 'Auto start/stop': 'Enjin henti dan hidup automatik',
  'Power windows': 'Tingkap elektrik', 'Window tint film': 'Filem gelap tingkap', 'Acoustic glass windscreen': 'Cermin depan kalis bunyi', 'Built-in toll reader': 'Pembaca tol terbina',
  'Rear USB ports': 'Port USB belakang', '6 seats with 2nd-row captain chairs': '6 tempat duduk, kerusi kapten baris kedua',
  'Column shift-by-wire with paddle shifters': 'Tuas gear di stereng dengan paddle shift', 'Roof rails, skid plates, wheel-arch cladding': 'Rel bumbung, plat pelindung bawah, kemasan gerbang roda',
  '180-degree transparent underbody view': 'Paparan bawah kereta 180 darjah', 'MacPherson front / multi-link rear': 'Suspensi MacPherson depan, multi-link belakang',
  'Dual-ball joint MacPherson front / 5-link rear': 'Suspensi MacPherson depan, 5-link belakang', 'Self-charging hybrid, 1.49 kWh battery': 'Hibrid cas sendiri, bateri 1.49 kWh', 'Bluetooth': 'Bluetooth', '7-seater': '7 tempat duduk',
};

// What is printed: the sheet's words without the bracketed detail (kept for
// parking sensors, where the bracket is the whole difference).
const shown = (item) => (/parking sensors/i.test(item) ? item : text(item.replace(/\s*\([^)]*\)/g, '')));

// family key -> { labels, family, safety }
function group(items) {
  const out = new Map();
  for (const [line, safety] of items) {
    for (const part of split(line)) {
      if (!part || NOT_AN_ITEM.test(part)) continue;
      const family = FAMILIES.find(([, re]) => re.test(part)) || null;
      const label = shown(part);
      const key = family ? family[0] : label.toLowerCase();
      const g = out.get(key) || { labels: [], family, safety };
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
  const own = [...listOf(v, 'safety').map((l) => [l, true]), ...listOf(v, 'features').map((l) => [l, false])];
  let complete = true;
  let base = new Map();
  for (const [line] of own) {
    const m = line.match(INHERITS);
    if (!m) continue;
    const name = m[1].toLowerCase();
    const parent = variants.find((x) => !seen.has(x.model_id) && text(x.variant).toLowerCase().includes(name));
    if (!parent) { complete = false; continue; }
    const got = equipment(variants, parent, seen);
    complete = complete && got.complete;
    base = got.items;
  }
  return { items: new Map([...base, ...group(own)]), complete };
}

const FUEL_MS = { Electric: 'Elektrik', Hybrid: 'Hibrid', 'Plug-in Hybrid': 'Hibrid plug-in' };
const driveWords = (d) => (/all-?wheel|\bawd\b/i.test(d) ? 'AWD' : /four-?wheel|4wd|4x4/i.test(d) ? '4WD' : /front/i.test(d) ? 'FWD' : /rear|\brwd\b/i.test(d) ? 'RWD' : text(d));

// [group, English, Malay, (variant) => value or null]. 'Engine' = the engine tab.
const FIGURES = [
  ['Engine', 'Engine', 'Enjin', (v) => (v.specs?.engine && v.specs.engine.length <= 16 ? v.specs.engine : v.specs?.engine_cc ? `${num(v.specs.engine_cc)} cc` : null)],
  ['Engine', 'Power', 'Kuasa', (v) => (v.specs?.power_ps ? `${v.specs.power_ps} PS` : null)],
  ['Engine', 'Torque', 'Tork', (v) => (v.specs?.torque_nm ? `${v.specs.torque_nm} Nm` : null)],
  ['Engine', 'Gearbox', 'Kotak gear', (v) => v.transmission || null],
  ['Engine', 'Fuel', 'Bahan api', (v) => (v.fuel_type ? both(v.fuel_type, FUEL_MS[v.fuel_type]) : null)],
  ['Engine', 'Drive', 'Pacuan', (v) => (v.specs?.drive ? driveWords(v.specs.drive) : null)],
  ['Engine', '0-100 km/h', '0-100 km/j', (v) => (v.specs?.zero_100_s ? `${v.specs.zero_100_s} s` : null)],
  ['Engine', 'Fuel economy (km/L)', 'Penjimatan minyak (km/L)', (v) => (v.specs?.fuel_kml ? String(v.specs.fuel_kml) : null)],
  ['Engine', 'Battery', 'Bateri', (v) => (v.specs?.battery_kwh ? `${v.specs.battery_kwh} kWh` : null)],
  ['Engine', 'Range', 'Jarak', (v) => (v.specs?.range_km ? `${num(v.specs.range_km)} km` : null)],
  ['Specs', 'Wheels', 'Rim', (v) => (v.specs?.wheels ? inch(String(v.specs.wheels)) === true ? v.specs.wheels : inch(String(v.specs.wheels)) : null)],
  ['Specs', 'Tyres', 'Tayar', (v) => v.specs?.tyres || null],
  ['Specs', 'Seats', 'Tempat duduk', (v) => (v.specs?.seats ? String(v.specs.seats) : null)],
  ['Specs', 'Airbags', 'Beg udara', (v) => (v.specs?.airbags ? String(v.specs.airbags) : null)],
  ['Specs', 'Boot (litres)', 'But (liter)', (v) => (v.specs?.boot_l ? num(v.specs.boot_l) : null)],
];

const row = (group_, en, ms, values) => ({ group: group_, en, ms, values, differs: new Set(values.map((x) => JSON.stringify(x))).size > 1 });

// `variants` = the model's priced variants, cheapest first.
// listed = true when equipment rows are part of the result.
export function specsRows(variants) {
  const rows = [];
  for (const [g, en, ms, read] of FIGURES) {
    const values = variants.map(read);
    if (values.every((x) => x != null && x !== '')) rows.push(row(g, en, ms, values));
  }

  const kinds = (v) => `${listOf(v, 'safety').length > 0}${listOf(v, 'features').length > 0}`;
  const eq = variants.map((v) => equipment(variants, v));
  const listed = eq.every((e) => e.items.size > 0 && e.complete) && new Set(variants.map(kinds)).size === 1;
  if (!listed) return { rows, listed };

  const hasWheels = rows.some((r) => r.en === 'Wheels');
  const keys = [...new Set(eq.flatMap((e) => [...e.items.keys()]))];
  for (const key of keys) {
    if (key === 'wheels' && hasWheels) continue;
    const got = eq.map((e) => e.items.get(key) || null);
    const from = got.findIndex(Boolean);
    // Listed lower down but missing higher up = a gap in the list, not a claim.
    if (got.slice(from).some((g) => !g)) continue;
    const { family, safety, labels } = got[from];
    const values = got.map((g) => {
      if (!g) return null;
      return family?.[4] ? family[4](g.labels.join(', ')) : true;
    });
    const en = family ? family[2] : labels[0];
    const ms = family ? family[3] : MALAY[labels[0]] || labels[0];
    rows.push(row(safety ? 'Safety' : 'Comfort', en, ms, values));
  }
  return { rows, listed };
}
