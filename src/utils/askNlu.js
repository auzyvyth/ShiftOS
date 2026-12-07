// The car assistant's "understanding" step (ASK-3, owner 2026-12-05: "read every word and
// understand it on a system level, as close to AI as we can, without AI").
//
// No model, no network. It is a pipeline a person could read, in the order a person reads:
//   1. normalise: contractions, chat shorthand (EN + BM), number words -> digits
//   2. fix typos against the words this assistant actually knows (brands, stocked models,
//      colours, body types...), never against ordinary English
//   3. understand WHO is coming along ("me, my wife and 3 kids" = 5 people) and rewrite it as
//      one phrase the reader below already knows ("for 5 people")
//   4. tell a NEW request ("I need a car for 8 people") from a FOLLOW-UP that narrows the last
//      one ("black", "and cheaper")
// Every step leaves a `note` so the reply can say what it understood ("I counted 5 people"),
// and the buyer can correct it. Pure functions, tested by `npm run test:askbot`.

/* ── 1. Normalise ─────────────────────────────────────────────────── */
const CONTRACTIONS = [
  [/\b(we|they|you)['’]re\b/g, '$1 are'], [/\bi['’]m\b/g, 'i am'], [/\b(it|that|there|what|he|she)['’]s\b/g, '$1 is'],
  [/\b(do|does|did|is|are|was|were|have|has|would|could|should)n['’]t\b/g, '$1 not'], [/\bcan['’]t\b/g, 'cannot'],
  [/\bwon['’]t\b/g, 'will not'], [/\b(i|we|you|they)['’]ll\b/g, '$1 will'], [/\b(i|we|you|they)['’]ve\b/g, '$1 have'],
  [/\b(i|we|you|they)['’]d\b/g, '$1 would'], [/\blet['’]s\b/g, 'let us'],
  // the same without the apostrophe, as people type on a phone
  [/\b(dont|doesnt|didnt|isnt|arent|wasnt|werent|havent|hasnt|wouldnt|couldnt|shouldnt)\b/g, (m) => `${m.slice(0, -2)} not`],
  [/\bcant\b/g, 'cannot'], [/\bwont\b/g, 'will not'], [/\bive\b/g, 'i have'], [/\bwe re\b/g, 'we are'],
];

// Chat shorthand -> the word. Whole words only.
const SHORT = {
  // English
  u: 'you', ur: 'your', pls: 'please', plz: 'please', ppl: 'people', ppls: 'people', abt: 'about', bdgt: 'budget',
  w: 'with', wo: 'without', 'w/': 'with', 'w/o': 'without', thx: 'thanks', ty: 'thanks', tq: 'thanks', smth: 'something',
  sth: 'something', fam: 'family', fmly: 'family', kiddos: 'kids', bc: 'because', cuz: 'because', coz: 'because',
  wanna: 'want to', gonna: 'going to', gotta: 'have to', lemme: 'let me', gimme: 'give me', ya: 'yes', yea: 'yes',
  ac: 'aircond', aircon: 'aircond',
  // Malay / Manglish
  nk: 'nak', nak: 'nak', x: 'tak', tk: 'tak', tak: 'tak', xnak: 'tak nak', taknak: 'tak nak', sy: 'saya', sye: 'saya',
  aq: 'aku', ak: 'aku', utk: 'untuk', ut: 'untuk', dgn: 'dengan', dg: 'dengan', yg: 'yang', brp: 'berapa', bape: 'berapa',
  mcm: 'macam', camne: 'macam mana', cmne: 'macam mana', kete: 'kereta', keta: 'kereta', krete: 'kereta', kreta: 'kereta',
  org: 'orang', orng: 'orang', sbb: 'sebab', bole: 'boleh', blh: 'boleh', ade: 'ada', dlm: 'dalam', bwh: 'bawah',
  lg: 'lagi', lgi: 'lagi', tgk: 'tengok', tngk: 'tengok', jgn: 'jangan', bkn: 'bukan',
  kl: 'kl', anak2: '2 anak', bini: 'isteri', laki: 'suami', mak: 'mak', abah: 'ayah', bapak: 'ayah',
};

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, lapan: 8, sembilan: 9, sepuluh: 10,
};
// "one" stays a word in a few set phrases the reader knows ("one owner", "any one").
const KEEP_ONE = /^(owner|hand|careful|day|of)$/;

export function normalize(raw) {
  let s = ` ${String(raw == null ? '' : raw).toLowerCase().slice(0, 200)} `;
  s = s.replace(/[“”]/g, '"').replace(/[‘’`]/g, "'");
  for (const [re, to] of CONTRACTIONS) s = s.replace(re, to);
  s = s.replace(/(\d)\s*(?:-|\s)?\s*seaters?\b/g, '$1 seater');          // "7seater", "7-seater"
  s = s.replace(/\b(\d{1,2})(ppl|pax|org|orang|people|persons)\b/g, '$1 $2');      // "8ppl", "7org"
  s = s.replace(/\b(\d+)\s*(?:k)\s*(?:\/|per|a)\s*(?:month|mth|bulan)\b/g, '$1000 month');
  s = s.replace(/\b([a-z]+)2\b/g, (m, w) => (w === 'anak' || w === 'budak' || w === 'kids' ? `2 ${w}` : m)); // BM plural "anak2"
  const toks = s.split(/(\s+|[,.;!?])/);
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (!t || /^\s+$/.test(t)) continue;
    if (Object.prototype.hasOwnProperty.call(SHORT, t)) { toks[i] = SHORT[t]; continue; }
    if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, t)) {
      const next = (toks.slice(i + 1).find((x) => x && !/^\s+$/.test(x)) || '');
      if (t === 'one' && KEEP_ONE.test(next)) continue;
      toks[i] = String(NUMBER_WORDS[t]);
    }
  }
  return toks.join('').replace(/\s+/g, ' ')
    // "not expensive" is "cheap", before anything reads "expensive" / "mahal" on its own
    .replace(/\b(?:not|tak|bukan|tidak)\s+(?:too\s+|terlalu\s+|that\s+|sangat\s+)?(?:expensive|pricey|mahal)\b/g, 'cheap')
    .replace(/\b(?:budget[\s-]friendly|reasonably\s+priced|affordable|berpatutan|murah\s+sikit)\b/g, 'cheap')
    .trim();
}

/* ── 2. Typos ─────────────────────────────────────────────────────── */
// Damerau-Levenshtein (swaps count as one: "hodna" -> "honda").
export function editDistance(a, b, cap = 3) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = cap + 1;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      if (d[i][j] < best) best = d[i][j];
    }
    if (best > cap) return cap + 1;
  }
  return d[a.length][b.length];
}

// Plain words that must never be "corrected" into a car word ("were" is not "merc").
const PLAIN = new Set(('were where there their they them then than this that these those what when which while with ' +
  'have has had having been being some same such very much many more most less least just only also even ever ' +
  'need needs want wants like looking look find show give take make made sure good great nice best better ' +
  'about above below under over into from your yours ours mine family people person total enough something ' +
  'anything everything thing things kind sort type car cars kereta orang anak isteri suami saya kami kita ' +
  'boleh untuk dengan yang ada tiada mana macam berapa bawah atas lebih kurang cari nak tengok kalau sebab ' +
  'please thanks hello price budget month year years mileage seat seats seater power engine colour color ' +
  'drive driving daily work home trip long short small large spacious roomy space fast slow cheap cheaper ' +
  'cheapest newer newest older bigger smaller lower higher less around within between because maybe still ' +
  'would could should will shall cannot okay fine sale sell selling buy buying bought own owner owners ' +
  'wife husband kids children parents father mother baby babies maid helper grandma grandpa').split(/\s+/));

/**
 * fixTypos(text, dictionary) -> { text, fixes: [{ from, to }] }
 * Only words of 4+ letters, only against the assistant's own vocabulary, never a plain word.
 * 4-6 letters may be one edit off, 7+ letters two.
 */
export function fixTypos(text, dictionary) {
  const fixes = [];
  if (!dictionary || !dictionary.length) return { text, fixes };
  const set = new Set(dictionary);
  const out = text.split(' ').map((tok) => {
    if (tok.length < 4 || !/^[a-z]+$/.test(tok) || set.has(tok) || PLAIN.has(tok)) return tok;
    const allow = tok.length >= 7 ? 2 : 1;
    let best = null; let bestD = allow + 1; let tie = false;
    for (const w of dictionary) {
      if (w.length < 4 || Math.abs(w.length - tok.length) > allow || w[0] !== tok[0] && tok.length < 6) continue;
      const dd = editDistance(tok, w, allow);
      if (dd < bestD) { best = w; bestD = dd; tie = false; } else if (dd === bestD && w !== best) tie = true;
    }
    if (!best || bestD > allow || tie) return tok;     // two equally close words: do not guess
    fixes.push({ from: tok, to: best });
    return best;
  });
  return { text: out.join(' '), fixes };
}

/* ── 3. Who is coming along ───────────────────────────────────────── */
const ONE = '(?:me|myself|i|saya|aku|my\\s+self)';
const PARTNER = '(?:(?:my\\s+)?(?:wife|husband|spouse|partner|girlfriend|boyfriend|fiance|fiancee|isteri|suami|bini|laki))';
const PARENT1 = '(?:(?:my\\s+)?(?:mom|mum|mother|dad|father|mak|emak|ibu|ayah|bapa|grandma|grandpa|grandmother|grandfather|nenek|atuk|tok|maid|helper|bibik|pembantu|brother|sister|abang|kakak|adik|baby|son|daughter|nephew|niece|friend|kawan))';
const PARENT2 = '(?:(?:my\\s+)?(?:parents|in-?laws|mak\\s+ayah|ibu\\s+bapa|mak\\s+abah|grandparents|twins|atuk\\s+nenek))';
const GROUP = '(\\d{1,2})\\s*(?:small\\s+|young\\s+|little\\s+)?(?:kids?|children|childs|anak|budak|sons|daughters|babies|adults|friends|kawan|brothers|sisters|siblings|grandkids|cucu)';

/**
 * people(text) -> { n, how, text } | null
 * Finds a head count and returns the text with it rewritten as "for N people".
 *   "we're a total of 8 people", "8 of us", "8 pax", "there are 6 in my family", "seramai 7 orang",
 *   "me, my wife and 3 kids" (5), "my parents and my 2 kids" (+ the speaker: 5).
 */
export function people(text) {
  let s = ` ${text} `;
  const direct = [
    /\s(?:we\s+are|we\s+r|there\s+are|there\s+will\s+be|kami|kita|seramai|total(?:ly)?|altogether|in\s+total|semua(?:nya)?)\s+(?:a\s+)?(?:total\s+of\s+|family\s+of\s+|group\s+of\s+|ada\s+|of\s+)?(\d{1,2})(?:\s+(?:of\s+us|people|persons?|pax|orang|adults|passengers|members|in\s+(?:my|our|the)\s+family|family\s+members|ahli\s+keluarga))?(?=[\s,.]|$)/,
    /\s(?:a\s+)?total\s+of\s+(\d{1,2})(?:\s+(?:of\s+us|people|persons?|pax|orang|passengers))?(?=[\s,.]|$)/,
    /\s(\d{1,2})\s+(?:of\s+us|people|persons?|pax|ppl|orang|adults|passengers|penumpang|family\s+members|ahli\s+keluarga|members)(?=[\s,.]|$)/,
    /\s(?:family|keluarga|household)\s+(?:of|for|with|seramai|ada)\s+(\d{1,2})(?=[\s,.]|$)/,
    /\s(?:fit|fits|carry|carries|seat|seats|bawa|muat)\s+(\d{1,2})(?=[\s,.]|$)/,
  ];
  for (const re of direct) {
    const m = s.match(re);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= 3 && n <= 12) {
        return { n, how: 'said', text: (s.slice(0, m.index) + ` for ${n} people ` + s.slice(m.index + m[0].length)).trim() };
      }
    }
  }

  // Composition: count the people named.
  let n = 0; const parts = []; let hit = false;
  const take = (re, each) => {
    s = s.replace(new RegExp(`(?:^|\\s|,)(?:and\\s+|dan\\s+|&\\s+|plus\\s+|with\\s+|\\+\\s*)?${re}(?=[\\s,.]|$)`, 'g'), (m, g) => {
      const k = typeof each === 'number' ? each : parseInt(g, 10);
      if (k >= 1 && k <= 10) { n += k; parts.push(k); hit = true; }
      return ' ';
    });
  };
  take(GROUP, null);
  take(PARENT2, 2);
  take(PARTNER, 1);
  take(PARENT1, 1);
  const speaker = new RegExp(`(?:^|\\s|,)${ONE}(?=[\\s,.]|$)`).test(` ${text} `) || /\b(my|our|saya|kami)\b/.test(text);
  if (!hit || n < 1) return null;
  // Only a group of people when at least two were named, or one group plus the speaker.
  const total = n + (speaker ? 1 : 0);
  // Two people fit in any car: only a group of 3+ is worth a seat filter.
  if (total < 3 || total > 12) return null;
  s = s.replace(new RegExp(`(?:^|\\s|,)(?:and\\s+|dan\\s+)?${ONE}(?=[\\s,.]|$)`, 'g'), ' ');
  return { n: total, how: 'counted', text: `${s.replace(/\s+/g, ' ').trim()} for ${total} people`.trim() };
}

/* ── 4. New request or a follow-up ────────────────────────────────── */
// A sentence that starts a request from scratch.
const OPENER = /^(?:(?:hi|hello|hey|hai|salam|ok|okay|so|um+|uh+)[\s,]+)*(?:i\s+(?:need|want|would\s+like|am\s+looking|am\s+after|am\s+searching|have\s+a\s+family|have\s+\d)|we\s+(?:need|want|are\s+looking|have)|looking\s+for|do\s+you\s+(?:have|got|sell)|have\s+you\s+got|got\s+any|show\s+me|find\s+me|get\s+me|can\s+you\s+find|recommend|suggest|what\s+(?:car|cars)|which\s+car|saya\s+(?:nak|mahu|perlukan|perlu|cari|ada)|aku\s+(?:nak|cari)|kami\s+(?:nak|perlukan|ada)|nak\s+cari|nak\s+(?:kereta|beli)|ada\s+tak|ada\s+(?:jual|kereta)|carikan|tolong\s+cari|cari\s+kereta)/;
// Words that say "keep what we had and add this".
const FOLLOW = /^(?:and|also|but|plus|only|just|in\s|what\s+about|how\s+about|any\s+in|make\s+it|maybe|preferably|dan|juga|tapi|cuma|kalau)\b|\b(?:as\s+well|too|also|juga|pula)\b/;

export function isNewRequest(text) {
  const t = text.trim();
  if (FOLLOW.test(t)) return false;
  return OPENER.test(t);
}

/* ── 5. Comparisons against what was just shown ───────────────────── */
// "something cheaper", "newer", "less mileage", "bigger", "more power". The numbers come from the
// cars the last answer showed (memory.seen), so "cheaper" means cheaper than THOSE.
const COMPARE = [
  ['cheaper', /\b(cheaper|less\s+expensive|lower\s+price|lebih\s+murah|murah\s+(?:sikit|lagi|sedikit)|bawah\s+lagi|within\s+less)\b/],
  ['pricier', /\b(more\s+expensive|higher\s+end|pricier|lebih\s+mahal|mahal\s+sikit|better\s+one|upgrade)\b/],
  ['newer', /\b(newer|more\s+recent|lebih\s+baru|baru\s+(?:sikit|lagi|sedikit))\b/],
  ['lessKm', /\b((?:less|lower)\s+(?:mileage|km|kilometres?|odo)|kurang\s+(?:batu|mileage|km))\b/],
  ['bigger', /\b(bigger|larger|more\s+seats|more\s+space|roomier|lebih\s+besar|besar\s+(?:sikit|lagi))\b/],
  ['morePower', /\b(more\s+power(?:ful)?|faster|quicker|lebih\s+laju|laju\s+(?:sikit|lagi))\b/],
];

export function comparisons(text) {
  const found = [];
  let rest = text;
  for (const [key, re] of COMPARE) {
    if (re.test(rest)) { found.push(key); rest = rest.replace(re, ' '); }
  }
  return { found, text: rest.replace(/\s+/g, ' ').trim() };
}

/* ── 6. Questions that are not a car search ───────────────────────── */
// Answers are fixed wording in the screen (askbot.faq.*): nothing here may promise a rate, a
// price, a warranty or an approval.
const FAQ = [
  ['bot', /\b(are\s+you\s+(?:a\s+)?(?:bot|robot|human|real|ai|person)|who\s+are\s+you|siapa\s+(?:awak|kau|anda)|awak\s+(?:bot|robot|manusia)|you\s+(?:a\s+)?bot)\b/],
  ['tradein', /\b(trade[\s-]?in|tukar\s+(?:kereta\s+)?lama|part\s+exchange|sell\s+my\s+(?:old\s+)?car|jual\s+kereta\s+(?:saya|lama))\b/],
  ['viewing', /\b(test\s*drive|viewing|view\s+the\s+car|see\s+the\s+car|tengok\s+kereta|book\s+(?:a\s+)?(?:viewing|appointment)|appointment|temujanji)\b/],
  ['loan', /\b(loan|financing|finance|bank\s+approval|lulus\s+loan|pinjaman|blacklist|ctos|ccris|deposit|downpayment|down\s+payment|full\s+loan)\b/],
  ['nego', /\b(nego|negotiate|negotiable|boleh\s+kurang|last\s+price|harga\s+akhir)\b/],
  ['where', /\b(where\s+are\s+you|where\s+is\s+(?:the\s+)?(?:showroom|shop)|your\s+location|lokasi|alamat|kat\s+mana)\b/],
  ['warranty', /\b(warranty|waranti|guarantee|jaminan|inspection|inspect|puspakom)\b/],
];

export function faqOf(text) {
  for (const [key, re] of FAQ) if (re.test(text)) return key;
  return null;
}

/* ── The whole step ───────────────────────────────────────────────── */
/**
 * understand(raw, { dictionary }) -> {
 *   text      cleaned text for the reader (askCar.parseAsk)
 *   isNew     a fresh request, not a follow-up
 *   compare   ['cheaper', ...] relative to what was just shown
 *   faq       a non-search question key, or null
 *   notes     [{ key, ...params }] for the reply ("counted", "fixed")
 * }
 */
export function understand(raw, { dictionary } = {}) {
  const notes = [];
  let text = normalize(raw);
  const faq = faqOf(text);
  const isNew = isNewRequest(text);
  const typo = fixTypos(text, dictionary);
  text = typo.text;
  if (typo.fixes.length) notes.push({ key: 'fixed', fixes: typo.fixes });
  const cmp = comparisons(text);
  text = cmp.text;
  const p = people(text);
  if (p) {
    text = p.text;
    notes.push({ key: p.how === 'counted' ? 'counted' : 'people', n: p.n });
  }
  return { text, isNew, compare: cmp.found, faq, notes, people: p ? p.n : null };
}
