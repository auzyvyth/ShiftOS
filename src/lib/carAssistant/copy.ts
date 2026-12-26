// Every sentence the assistant can say (ASK-4), in English and Malay, several ways each so it does
// not repeat itself. The reply follows the BUYER's language (what they typed), not the page
// language. Rules for the words: plain and short; never a promise, an approval or a number that is
// not from a listing or a fixed rule; a price is always the seller's listed price.
import type { Constraint } from '../../utils/askCar.js';
import type { ConversationState, Lang, Priority } from './types.ts';

type Bank = Record<string, string[]>;

const EN: Bank = {
  greet: ['Hi! What kind of car are you after?', 'Hello! Tell me what you need in a car and I will check what is listed.', 'Hi there. Looking for something in particular? Seats, budget, brand, anything helps.'],
  hello: ['Hi! Tell me what you need: how many people, your budget, a brand. I will check the cars listed on Drevo right now.'],
  thanks: ['You are welcome. Anything else I can look up?', 'Happy to help. Ask me again any time.', 'No problem. Shout if you want to look at other cars.'],
  reset: ['Okay, starting fresh. What car do you need?', 'Cleared. What are we looking for this time?', 'Done, clean slate. Tell me what you need.'],
  human: ['Sure. Our team answers on WhatsApp: tap the button and a person will reach out.', 'Of course. Message our customer service on WhatsApp and someone will help you.'],
  unclear: ['Sorry, I did not catch that. Try something like "7 seater under RM80k" or "auto sedan, black".', 'I am not sure what you mean. Tell me seats, a budget, a brand or a body type, and I will search.', 'I could not read that one. What matters most: how many people, budget, or a brand?'],
  vague: ['Happy to help you find one.', 'Sure, let us find you a car.', 'Okay, let me narrow it down.'],
  'ask.seats': ['How many people will usually ride in it?', 'How many of you will be in the car, counting the driver?', 'How many seats do you need?'],
  'ask.budget': ['What is your budget? A total price or a monthly amount both work.', 'Roughly how much do you want to spend? You can say a price or a monthly.', 'What budget should I keep to?'],
  'ask.transmission': ['Automatic or manual? Or either is fine.', 'Do you need an automatic, or is a manual okay too?', 'Any preference on the gearbox: auto, manual or either?'],
  'ask.count': ['{n} cars fit so far.', 'So far {n} cars fit.', 'That gives me {n} cars to work with.'],
  'ask.countOptions': ['{n} options fit so far.', 'So far {n} options fit.'],
  'ask.budgetAmount.up': ['Sure. Up to how much?', 'Okay, to how much?', 'How high can you go?'],
  'ask.budgetAmount.down': ['Sure. Down to how much?', 'Okay, what should the new limit be?', 'How low should I go?'],
  'ask.salary': ['What is your monthly take-home pay? I will work out a comfortable budget from it.', 'Tell me your take-home pay a month, and I will show what fits.'],
  'confirm.typo': ['Did you mean {x}?', 'Just checking: {x}?'],
  'confirm.seats': ['Do you mean a car for {n} people?', '{n} people, so {n} or more seats?'],
  'confirm.budget': ['Is that a budget of RM {n}?', 'Do you mean up to RM {n}?'],
  'confirm.salary': ['A common guide is an instalment of about 35% of take-home pay. On RM {pay} that is about RM {m} a month, which on the loan the cards use (90%, 7 years) is cars up to about RM {max}. The bank decides the real figure. Shall I search up to RM {max}?'],
  'confirm.yesAgain': ['Please answer yes or no.'],
  understood: ['Got it: {what}.', 'Okay: {what}.', 'Noted, {what}.'],
  'results.many': ['Here are {n} cars that fit.', 'I found {n} cars that fit.', '{n} cars fit what you asked for.'],
  'results.one': ['One car fits: here it is.', 'I found 1 car that fits.', 'Just one fits right now.'],
  'results.models': ['{n} new car models fit.', 'Here are {n} new car models that fit.'],
  'results.oneModel': ['One new car model fits: here it is.'],
  'results.mixed': ['Here is what fits. Cars for sale: {c}. New car models: {m}.'],
  'results.ranked': ['Ranked for {by}.', 'The best fits for {by} are on top.', 'I put the best fits for {by} first.'],
  'results.alsoMaybe': ['{n} more might fit, but their seller has not listed the {missing}.'],
  'maybes.intro': ['Nothing is a sure match, but {n} might be: the seller has not listed the {missing}, so ask them.', '{n} could fit, but the {missing} is not on the listing. Worth asking the seller.'],
  'maybes.list': ['These might fit. Their seller has not listed the {missing}, so check with them.'],
  'none.unlisted': ['No {x} is listed on Drevo right now.'],
  'none.sameBrand': ['Other {brand} cars listed:'],
  'results.newCars': ['New cars show a starting price.'],
  'none.intro': ['Nothing listed right now matches all of that.', 'I could not find a car with all of that at the moment.', 'No listed car fits everything you asked for right now.'],
  'none.blocker': ['What rules them out is {label}: without it there are {n}.', '{label} is the part nothing meets. Drop it and there are {n}.'],
  'none.closestPrice': ['The cheapest car with everything else starts at RM {p}.', 'Everything else fits from RM {p}.'],
  'none.nearest': ['These are the closest, but they are NOT {label}:', 'Closest I have, without {label}:'],
  'none.empty': ['Nothing is listed that fits {what}.'],
  'more.intro': ['Here are more.', 'A few more.', 'More options:'],
  'more.none': ['That is all of them for now.', 'Those are all the cars that fit.', 'No more, that was the full list.'],
  'more.nothing': ['Tell me what you are looking for first, and I will show the cars.'],
  removed: ['Done, I took out {what}.', 'Okay, {what} is gone.', 'Removed {what}.'],
  'removed.nothing': ['That was not part of the search, so nothing changed.'],
  excluded: ['Noted: {what}.', 'Okay, {what}.'],
  budgetChanged: ['Budget is now up to RM {to} (was RM {from}).', 'Changed the budget to RM {to}.'],
  newSearch: ['That sounds like a new search, so I set the last one aside.'],
  counted: ['That is {n} people, so I looked for {n} or more seats.'],
  people: ['For {n} people I looked for {n} or more seats.'],
  fixed: ['(I read {list}.)'],
  dropped: ['No listing mentions {words}, so I left it out.'],
  'details.intro': ['Here is what the listing says about it:', 'The listing says:', 'From the listing:'],
  'details.missing': ['Not on the listing: {what}. Ask the seller.'],
  'details.none': ['Which car? Say "the first one" or "the second one".'],
  'details.after': ['Open it for photos and the full description.'],
  'compare.one': ['There is only one car on the list, so nothing to compare yet. Widen the search first.'],
  'compare.intro': ['Side by side, from the listings:', 'Here they are next to each other:'],
  'compare.need': ['Search first, then say "compare 1 and 2".', 'Show me which two: say "compare the first and second".'],
  'contact.car': ['Open the car and tap Contact to reach the seller: WhatsApp, chat or a call.', 'The seller is one tap away: open the car, then Contact.'],
  'afford.car': ['{car} is RM {price}: about RM {m} a month on the loan the cards use (90%, 7 years at {r}%). Against RM {pay} take-home that is {pct}% of it; the usual guide is up to 35%. The bank decides.'],
  'afford.carNoPay': ['{car} is RM {price}, about RM {m} a month on the loan the cards use (90%, 7 years at {r}%). Tell me your take-home pay and I will compare.'],
  'knowledge.after': ['Want me to look for one?'],
  error: ['Sorry, I could not read the stock just now. Try again, or talk to a person.'],
  questionsDone: ['Here is what fits.'],
};

const MS: Bank = {
  greet: ['Hai! Kereta jenis apa yang anda cari?', 'Helo! Beritahu saya kereta yang anda perlukan dan saya semak apa yang ada.', 'Hai. Cari kereta tertentu? Tempat duduk, bajet, jenama, semua membantu.'],
  hello: ['Hai! Beritahu saya apa yang anda perlukan: berapa orang, bajet, jenama. Saya semak kereta yang diiklankan di Drevo sekarang.'],
  thanks: ['Sama-sama. Ada lagi yang boleh saya carikan?', 'Sama-sama, tanya lagi bila-bila masa.', 'Tiada masalah. Beritahu saya kalau nak tengok kereta lain.'],
  reset: ['Baik, mula semula. Kereta apa yang anda perlukan?', 'Dah kosongkan. Kita cari apa kali ini?', 'Siap, mula baru. Beritahu saya apa yang anda perlukan.'],
  human: ['Boleh. Pasukan kami jawab di WhatsApp: tekan butang dan seseorang akan hubungi anda.', 'Sudah tentu. Mesej khidmat pelanggan kami di WhatsApp dan seseorang akan bantu.'],
  unclear: ['Maaf, saya tak faham. Cuba sesuatu seperti "7 seater bawah RM80k" atau "sedan auto, hitam".', 'Saya kurang pasti maksud anda. Beritahu tempat duduk, bajet, jenama atau jenis badan, saya akan cari.', 'Saya tak dapat baca itu. Apa paling penting: berapa orang, bajet, atau jenama?'],
  vague: ['Boleh, saya bantu carikan.', 'Baik, jom cari kereta untuk anda.', 'Okay, saya kecilkan pilihan dulu.'],
  'ask.seats': ['Biasanya berapa orang naik kereta ni?', 'Berapa orang dalam kereta, termasuk pemandu?', 'Perlu berapa tempat duduk?'],
  'ask.budget': ['Berapa bajet anda? Harga penuh atau bayaran bulanan pun boleh.', 'Lebih kurang berapa nak belanja? Boleh sebut harga atau bulanan.', 'Bajet berapa yang patut saya ikut?'],
  'ask.transmission': ['Auto atau manual? Atau mana-mana pun boleh.', 'Perlu automatik, atau manual pun okay?', 'Gear ada pilihan: auto, manual atau mana-mana?'],
  'ask.count': ['Setakat ini {n} kereta sesuai.', 'Ada {n} kereta yang muat setakat ini.', 'Itu beri saya {n} kereta untuk dipilih.'],
  'ask.countOptions': ['Setakat ini {n} pilihan sesuai.', 'Ada {n} pilihan yang sesuai setakat ini.'],
  'ask.budgetAmount.up': ['Boleh. Sehingga berapa?', 'Okay, naik ke berapa?', 'Boleh pergi sampai berapa?'],
  'ask.budgetAmount.down': ['Boleh. Turun ke berapa?', 'Okay, had baru berapa?', 'Nak turun sampai berapa?'],
  'ask.salary': ['Berapa gaji bersih anda sebulan? Saya kira bajet yang selesa daripadanya.', 'Beritahu gaji bersih sebulan, saya tunjuk apa yang muat.'],
  'confirm.typo': ['Maksud anda {x}?', 'Nak pastikan: {x}?'],
  'confirm.seats': ['Maksud anda kereta untuk {n} orang?', '{n} orang, jadi {n} tempat duduk atau lebih?'],
  'confirm.budget': ['Bajet RM {n}?', 'Maksud anda sehingga RM {n}?'],
  'confirm.salary': ['Panduan biasa ialah ansuran sekitar 35% gaji bersih. Pada RM {pay} itu lebih kurang RM {m} sebulan, iaitu kereta sehingga lebih kurang RM {max} dengan pinjaman yang kad guna (90%, 7 tahun). Bank yang tentukan angka sebenar. Nak saya cari sehingga RM {max}?'],
  'confirm.yesAgain': ['Sila jawab ya atau tidak.'],
  understood: ['Baik: {what}.', 'Okay: {what}.', 'Okay, {what}.'],
  'results.many': ['Ini {n} kereta yang sesuai.', 'Saya jumpa {n} kereta yang sesuai.', '{n} kereta sesuai dengan permintaan anda.'],
  'results.one': ['Satu kereta sesuai: ini dia.', 'Saya jumpa 1 kereta yang sesuai.', 'Buat masa ini satu sahaja yang sesuai.'],
  'results.models': ['{n} model kereta baharu sesuai.', 'Ini {n} model kereta baharu yang sesuai.'],
  'results.oneModel': ['Satu model kereta baharu sesuai: ini dia.'],
  'results.mixed': ['Ini yang sesuai. Kereta dijual: {c}. Model kereta baharu: {m}.'],
  'results.ranked': ['Disusun ikut {by}.', 'Yang paling sesuai untuk {by} di atas.', 'Saya letak yang paling kena dengan {by} dulu.'],
  'results.alsoMaybe': ['{n} lagi mungkin sesuai, tetapi penjual belum nyatakan {missing}.'],
  'maybes.intro': ['Tiada yang pasti sesuai, tetapi {n} mungkin: penjual belum nyatakan {missing}, jadi tanya mereka.', '{n} mungkin sesuai, tetapi {missing} tiada dalam iklan. Elok tanya penjual.'],
  'maybes.list': ['Ini mungkin sesuai. Penjual belum nyatakan {missing}, jadi semak dengan mereka.'],
  'none.unlisted': ['Buat masa ni takda {x} diiklankan di Drevo.'],
  'none.sameBrand': ['Kereta {brand} lain yang ada:'],
  'results.newCars': ['Kereta baharu tunjuk harga permulaan.'],
  'none.intro': ['Tiada kereta yang diiklankan sekarang memenuhi semua itu.', 'Buat masa ini saya tak jumpa kereta dengan semua itu.', 'Tiada kereta yang sesuai dengan semua permintaan anda sekarang.'],
  'none.blocker': ['Yang menghalang ialah {label}: tanpanya ada {n}.', 'Tiada kereta yang capai {label}. Buang itu dan ada {n}.'],
  'none.closestPrice': ['Kereta termurah dengan semua yang lain bermula RM {p}.', 'Semua yang lain sesuai dari RM {p}.'],
  'none.nearest': ['Ini yang paling hampir, tetapi BUKAN {label}:', 'Paling hampir yang ada, tanpa {label}:'],
  'none.empty': ['Tiada yang diiklankan untuk {what}.'],
  'more.intro': ['Ini lagi.', 'Beberapa lagi.', 'Pilihan lain:'],
  'more.none': ['Itu sahaja buat masa ini.', 'Itu semua kereta yang sesuai.', 'Tiada lagi, itu senarai penuh.'],
  'more.nothing': ['Beritahu saya dulu apa yang anda cari, kemudian saya tunjuk keretanya.'],
  removed: ['Siap, saya buang {what}.', 'Okay, {what} dah dibuang.', 'Dibuang: {what}.'],
  'removed.nothing': ['Itu bukan sebahagian carian, jadi tiada yang berubah.'],
  excluded: ['Baik: {what}.', 'Okay, {what}.'],
  budgetChanged: ['Bajet sekarang sehingga RM {to} (dulu RM {from}).', 'Bajet ditukar ke RM {to}.'],
  newSearch: ['Itu macam carian baru, jadi saya ketepikan yang lama.'],
  counted: ['Itu {n} orang, jadi saya cari {n} tempat duduk atau lebih.'],
  people: ['Untuk {n} orang saya cari {n} tempat duduk atau lebih.'],
  fixed: ['(Saya baca {list}.)'],
  dropped: ['Tiada iklan yang sebut {words}, jadi saya tak guna.'],
  'details.intro': ['Ini yang iklan itu nyatakan:', 'Menurut iklan:', 'Dari iklan:'],
  'details.missing': ['Tiada dalam iklan: {what}. Tanya penjual.'],
  'details.none': ['Kereta yang mana? Sebut "yang pertama" atau "yang kedua".'],
  'details.after': ['Buka untuk gambar dan penerangan penuh.'],
  'compare.one': ['Hanya ada satu kereta dalam senarai, jadi belum boleh banding. Luaskan carian dulu.'],
  'compare.intro': ['Sebelah-menyebelah, dari iklan:', 'Ini perbandingannya:'],
  'compare.need': ['Cari dulu, kemudian sebut "banding 1 dan 2".', 'Beritahu yang mana dua: sebut "banding yang pertama dan kedua".'],
  'contact.car': ['Buka kereta itu dan tekan Hubungi untuk sampai kepada penjual: WhatsApp, chat atau panggilan.', 'Penjual hanya satu tekan: buka kereta, kemudian Hubungi.'],
  'afford.car': ['{car} berharga RM {price}: lebih kurang RM {m} sebulan dengan pinjaman yang kad guna (90%, 7 tahun pada {r}%). Berbanding gaji bersih RM {pay}, itu {pct}% daripadanya; panduan biasa sehingga 35%. Bank yang tentukan.'],
  'afford.carNoPay': ['{car} berharga RM {price}, lebih kurang RM {m} sebulan dengan pinjaman yang kad guna (90%, 7 tahun pada {r}%). Beritahu gaji bersih anda dan saya bandingkan.'],
  'knowledge.after': ['Nak saya carikan satu?'],
  error: ['Maaf, saya tak dapat baca stok sekarang. Cuba lagi, atau cakap dengan orang.'],
  questionsDone: ['Ini yang sesuai.'],
};

export const BANKS: Record<Lang, Bank> = { en: EN, ms: MS };

/** Fill {placeholders}. */
export function fill(tpl: string, vars: Record<string, string | number> = {}): string {
  return tpl.replace(/\{(\w+)\}/g, (_m, k: string) => (vars[k] != null ? String(vars[k]) : ''));
}

/**
 * Pick a phrasing for a category, never the same one twice in a row, and record the pick.
 * Deterministic (the turn number chooses), so tests are repeatable.
 */
export function say(s: ConversationState, cat: string, vars: Record<string, string | number> = {}): string {
  const bank = BANKS[s.lang] || EN;
  const list = bank[cat] || EN[cat] || [cat];
  let i = (s.turn + cat.length) % list.length;
  if (list.length > 1 && s.lastVariant[cat] === i) i = (i + 1) % list.length;
  s.lastVariant[cat] = i;
  return fill(list[i], vars);
}

// ── Labels, in the buyer's language ─────────────────────────────────
const n = (v: number | undefined | null): string => Number(v || 0).toLocaleString('en-MY');
const COLOUR_MS: Record<string, string> = { White: 'putih', Black: 'hitam', Silver: 'perak', Grey: 'kelabu', Red: 'merah', Blue: 'biru', Brown: 'coklat', Beige: 'krim', Gold: 'emas', Green: 'hijau', Orange: 'oren', Yellow: 'kuning', Maroon: 'merah marun' };
const GROUP: Record<Lang, Record<string, string>> = {
  en: { conti: 'continental brands', japanese: 'Japanese brands', local: 'local brands', korean: 'Korean brands', chinese: 'Chinese brands', luxury: 'luxury brands' },
  ms: { conti: 'jenama kontinental', japanese: 'jenama Jepun', local: 'jenama tempatan', korean: 'jenama Korea', chinese: 'jenama China', luxury: 'jenama mewah' },
};

export function labelOf(c: Constraint, lang: Lang): string {
  const ms = lang === 'ms';
  if (c.not) {
    const inner = labelOf({ ...c, not: false, group: c.group }, lang);
    return c.kind === 'term' ? (ms ? `tanpa ${inner}` : `without ${inner}`) : (ms ? `bukan ${inner}` : `no ${inner}`);
  }
  switch (c.kind) {
    case 'seats': return c.exact != null ? (ms ? `${c.exact} tempat duduk` : `${c.exact} seats`) : (ms ? `${c.min}+ tempat duduk` : `${c.min}+ seats`);
    case 'hp': return c.max != null ? (ms ? `sehingga ${c.max} hp` : `up to ${c.max} hp`) : (ms ? `${c.min} hp ke atas` : `${c.min} hp or more`);
    case 'cc': return ms ? `enjin ${c.label}` : `${c.label} engine`;
    case 'price':
      if (c.monthly) return ms ? `lebih kurang RM ${n(c.monthly)}/bulan (kereta sehingga RM ${n(c.max)})` : `about RM ${n(c.monthly)}/month (cars up to RM ${n(c.max)})`;
      if (c.min != null && c.max != null) return ms ? `RM ${n(c.min)} hingga RM ${n(c.max)}` : `RM ${n(c.min)} to RM ${n(c.max)}`;
      return c.max != null ? (ms ? `bawah RM ${n(c.max)}` : `under RM ${n(c.max)}`) : (ms ? `dari RM ${n(c.min)}` : `from RM ${n(c.min)}`);
    case 'mileage': return ms ? `bawah ${n(c.max)} km` : `under ${n(c.max)} km`;
    case 'year':
      if (c.min != null && c.max != null) return c.min === c.max ? String(c.min) : (ms ? `${c.min} hingga ${c.max}` : `${c.min} to ${c.max}`);
      return c.min != null ? (ms ? `${c.min} ke atas` : `${c.min} or newer`) : (ms ? `${c.max} ke bawah` : `${c.max} or older`);
    case 'colour': return (c.values || []).map((v) => (ms ? COLOUR_MS[v] || v : v.toLowerCase())).join(ms ? ' atau ' : ' or ');
    case 'body': return (c.values || []).join(ms ? ' atau ' : ' or ');
    case 'fuel': return (c.values || []).length > 1 ? (ms ? 'hibrid' : 'hybrid') : String((c.values || [''])[0]).toLowerCase().replace('electric', ms ? 'elektrik' : 'electric');
    case 'tx': return c.value === 'Auto' ? (ms ? 'automatik' : 'automatic') : 'manual';
    case 'state': return ms ? `di ${c.value}` : `in ${c.value}`;
    case 'brand':
      if (c.group) return GROUP[lang][c.group] || c.group;
      return c.values ? c.values.join(ms ? ' atau ' : ' or ') : String(c.value || '');
    case 'model': return (c.models || [{ brand: c.brand, model: c.model }]).map((m) => `${m.brand} ${m.model}`).join(ms ? ' atau ' : ' or ');
    case 'condition': return c.value === 'recon' ? 'recon' : (ms ? 'terpakai' : 'used');
    case 'owners': return ms ? '1 pemilik' : '1 owner';
    case 'hot': return ms ? 'tawaran hebat' : 'hot deals';
    case 'term': return `"${c.value}"`;
    default: return c.label;
  }
}

const PRIORITY_WORDS: Record<Lang, Record<Priority, string>> = {
  en: { space: 'space', family_use: 'family use', fuel_economy: 'fuel economy', low_maintenance: 'running costs (local and Japanese brands, smaller engines)', reliability: 'newer and lower-mileage cars', newer: 'newer cars', low_mileage: 'low mileage', cheap: 'a lower price', compact: 'a small, easy-to-park car', offroad: 'rough roads (SUVs and pickups)', comfort: 'comfort', performance: 'power', sporty: 'a sporty drive' },
  ms: { space: 'ruang', family_use: 'kegunaan keluarga', fuel_economy: 'jimat minyak', low_maintenance: 'kos penyelenggaraan (jenama tempatan dan Jepun, enjin lebih kecil)', reliability: 'kereta lebih baru dan km lebih rendah', newer: 'kereta lebih baru', low_mileage: 'km rendah', cheap: 'harga lebih rendah', compact: 'kereta kecil, senang parking', offroad: 'jalan teruk (SUV dan pickup)', comfort: 'keselesaan', performance: 'kuasa', sporty: 'pemanduan sporty' },
};
const NOT_WORDS: Record<Lang, Record<Priority, string>> = {
  en: { space: 'a smaller car', family_use: 'a non-family car', fuel_economy: 'power over economy', low_maintenance: 'other brands', reliability: 'any age', newer: 'older cars', low_mileage: 'any mileage', cheap: 'pricier cars', compact: 'a bigger car', offroad: 'road cars', comfort: 'a firmer drive', performance: 'a calmer car', sporty: 'a calmer car' },
  ms: { space: 'kereta lebih kecil', family_use: 'bukan kereta keluarga', fuel_economy: 'kuasa', low_maintenance: 'jenama lain', reliability: 'apa-apa umur', newer: 'kereta lebih lama', low_mileage: 'apa-apa km', cheap: 'kereta lebih mahal', compact: 'kereta lebih besar', offroad: 'kereta jalan raya', comfort: 'pemanduan lebih keras', performance: 'kereta lebih tenang', sporty: 'kereta lebih tenang' },
};

export function priorityWords(s: ConversationState): string {
  const parts = s.priorities.map((p) => (p.polarity === 1 ? PRIORITY_WORDS[s.lang][p.key] : NOT_WORDS[s.lang][p.key]));
  return joinList(parts, s.lang);
}

export function joinList(parts: string[], lang: Lang): string {
  const p = parts.filter(Boolean);
  if (p.length <= 1) return p.join('');
  return `${p.slice(0, -1).join(', ')} ${lang === 'ms' ? 'dan' : 'and'} ${p[p.length - 1]}`;
}

export function summaryOf(cs: Constraint[], lang: Lang): string {
  return joinList(cs.map((c) => labelOf(c, lang)), lang);
}

const MISSING: Record<Lang, Record<string, string>> = {
  en: { seats: 'seats', horsepower: 'horsepower', engine: 'engine size', price: 'price', mileage: 'mileage', year: 'year', colour: 'colour', body: 'body type', fuel: 'fuel', gearbox: 'gearbox', state: 'state', condition: 'condition', owners: 'owners', details: 'details' },
  ms: { seats: 'tempat duduk', horsepower: 'kuasa kuda', engine: 'saiz enjin', price: 'harga', mileage: 'km', year: 'tahun', colour: 'warna', body: 'jenis badan', fuel: 'bahan api', gearbox: 'gear', state: 'negeri', condition: 'keadaan', owners: 'pemilik', details: 'butiran' },
};
export const missingWords = (keys: string[], lang: Lang): string => joinList(Array.from(new Set(keys)).map((k) => MISSING[lang][k] || k), lang);

export const ACTION_LABELS: Record<Lang, Record<string, string>> = {
  en: { human: 'Talk to a person', reset: 'Start over', more: 'Show {n} more', maybes: 'Show the {n} that might fit', without: 'Without {label} ({n})', yes: 'Yes', no: 'No', any: 'Either is fine', auto: 'Automatic', manual: 'Manual', show: 'Just show me' },
  ms: { human: 'Cakap dengan orang', reset: 'Mula semula', more: 'Tunjuk {n} lagi', maybes: 'Tunjuk {n} yang mungkin sesuai', without: 'Tanpa {label} ({n})', yes: 'Ya', no: 'Tidak', any: 'Mana-mana', auto: 'Automatik', manual: 'Manual', show: 'Tunjuk terus' },
};

export const FIELD_LABELS: Record<Lang, Record<string, string>> = {
  en: { price: 'Price', year: 'Year', mileage: 'Mileage', transmission: 'Gearbox', fuel_type: 'Fuel', body_type: 'Body', seats: 'Seats', engine_cc: 'Engine', horsepower: 'Power', colour: 'Colour', state: 'State', condition: 'Condition', previous_owners: 'Previous owners', variant: 'Variant' },
  ms: { price: 'Harga', year: 'Tahun', mileage: 'Jarak (km)', transmission: 'Gear', fuel_type: 'Bahan api', body_type: 'Badan', seats: 'Tempat duduk', engine_cc: 'Enjin', horsepower: 'Kuasa', colour: 'Warna', state: 'Negeri', condition: 'Keadaan', previous_owners: 'Pemilik terdahulu', variant: 'Varian' },
};
