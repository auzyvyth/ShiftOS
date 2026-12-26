// Step 1 of reading a message (ASK-4): clean the words so every later rule reads one form.
//   lower case, contractions expanded ("don't" -> "do not"), chat shorthand expanded ("nk" ->
//   "nak", "x" -> "tak", "8ppl" -> "8 people"), number words to digits ("eight" -> "8"),
//   typos fixed against the assistant's own vocabulary, head counts found ("me, my wife and 3 kids").
// Ported from askNlu.js (ASK-3) with types and a confidence per typo fix.
import type { CompareKey } from './types.ts';

const CONTRACTIONS: [RegExp, string | ((m: string) => string)][] = [
  [/\b(we|they|you)['’]re\b/g, '$1 are'], [/\bi['’]m\b/g, 'i am'], [/\b(it|that|there|what|he|she)['’]s\b/g, '$1 is'],
  [/\b(do|does|did|is|are|was|were|have|has|would|could|should)n['’]t\b/g, '$1 not'], [/\bcan['’]t\b/g, 'cannot'],
  [/\bwon['’]t\b/g, 'will not'], [/\b(i|we|you|they)['’]ll\b/g, '$1 will'], [/\b(i|we|you|they)['’]ve\b/g, '$1 have'],
  [/\b(i|we|you|they)['’]d\b/g, '$1 would'], [/\blet['’]s\b/g, 'let us'],
  // the same without the apostrophe, as people type on a phone
  [/\b(dont|doesnt|didnt|isnt|arent|wasnt|werent|havent|hasnt|wouldnt|couldnt|shouldnt)\b/g, (m: string) => `${m.slice(0, -2)} not`],
  [/\bcant\b/g, 'cannot'], [/\bwont\b/g, 'will not'], [/\bive\b/g, 'i have'], [/\bwe re\b/g, 'we are'], [/\bim\b/g, 'i am'],
];

// Chat shorthand -> the word. Whole words only.
const SHORT: Record<string, string> = {
  // English
  u: 'you', ur: 'your', pls: 'please', plz: 'please', ppl: 'people', ppls: 'people', abt: 'about', bdgt: 'budget',
  w: 'with', wo: 'without', 'w/': 'with', 'w/o': 'without', thx: 'thanks', ty: 'thanks', tq: 'thanks', smth: 'something',
  sth: 'something', fam: 'family', fmly: 'family', kiddos: 'kids', bc: 'because', cuz: 'because', coz: 'because',
  wanna: 'want to', gonna: 'going to', gotta: 'have to', lemme: 'let me', gimme: 'give me', ya: 'yes', yea: 'yes',
  ac: 'aircond', aircon: 'aircond', approx: 'about', btw: 'by the way', idk: 'i do not know',
  // Malay / Manglish
  nk: 'nak', x: 'tak', tk: 'tak', xnak: 'tak nak', taknak: 'tak nak', xde: 'tak ada', takde: 'tak ada', tade: 'tak ada',
  bln: 'bulan', sy: 'saya', sye: 'saya', aq: 'aku', ak: 'aku', utk: 'untuk', ut: 'untuk', dgn: 'dengan', dg: 'dengan', yg: 'yang',
  brp: 'berapa', bape: 'berapa', mcm: 'macam', camne: 'macam mana', cmne: 'macam mana', kete: 'kereta', keta: 'kereta',
  krete: 'kereta', kreta: 'kereta', org: 'orang', orng: 'orang', sbb: 'sebab', bole: 'boleh', blh: 'boleh', ade: 'ada',
  dlm: 'dalam', bwh: 'bawah', lg: 'lagi', lgi: 'lagi', tgk: 'tengok', tngk: 'tengok', jgn: 'jangan', bkn: 'bukan',
  bini: 'isteri', laki: 'suami', bapak: 'ayah', abah: 'ayah', mau: 'mahu', mo: 'mahu', kat: 'kat', tkpe: 'takpe',
  xmau: 'tak mahu', xmahu: 'tak mahu', xsuka: 'tak suka', xnk: 'tak nak', xminat: 'tak minat', xperlu: 'tak perlu', xpayah: 'tak payah',
  xleh: 'tak boleh', xboleh: 'tak boleh', xmampu: 'tak mampu', tp: 'tapi', tpi: 'tapi', dh: 'dah', xla: 'tak', xlah: 'tak',
  xkisah: 'tak kisah', takkisah: 'tak kisah', xpe: 'takpe', ok: 'ok', okey: 'okay',
  // formal and short Malay for words the rules already read
  cri: 'cari', carik: 'cari', ingin: 'nak', kenderaan: 'kereta', terdapat: 'ada', adakah: 'ada',
  serbaguna: 'mpv', mendapatkan: 'cari', dapatkan: 'cari',
  // words that add nothing once the number beside them is read ("berharga 50 ribu ringgit")
  berharga: '', ringgit: '',
};

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, lapan: 8, sembilan: 9, sepuluh: 10,
};
// "one" stays a word in phrases that are not a count ("one owner", "the second one", "any one").
const KEEP_ONE_AFTER = /^(owner|hand|careful|day|of|more)$/;
const KEEP_ONE_BEFORE = /^(the|that|this|which|any|other|second|third|fourth|fifth|last|first|another|no|every|each|yang|mana)$/;
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/* ── Malay numbers in words ────────────────────────────────────────── */
const MS_UNIT: Record<string, number> = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, lapan: 8, sembilan: 9 };
const MS_SE: Record<string, number> = { sepuluh: 10, sebelas: 11, seratus: 100, seribu: 1000, sejuta: 1000000 };
const MS_SCALE = /^(?:puluh|belas|ratus|ribu|rb|juta)$/;

function msValue(words: string[]): number {
  let total = 0; let block = 0; let unit = 0;
  for (const w of words) {
    if (/^\d+$/.test(w)) unit = Number(w);
    else if (has(MS_UNIT, w)) unit = MS_UNIT[w];
    else if (w === 'seribu' || w === 'sejuta') total += MS_SE[w];
    else if (has(MS_SE, w)) block += MS_SE[w];
    else if (w === 'puluh') { block += (unit || 1) * 10; unit = 0; }
    else if (w === 'belas') { block += 10 + unit; unit = 0; }
    else if (w === 'ratus') { block += (unit || 1) * 100; unit = 0; }
    else {
      total += ((block + unit) || 1) * (w === 'juta' ? 1000000 : 1000);
      block = 0; unit = 0;
    }
  }
  return total + block + unit;
}

/**
 * "seratus lima puluh ribu" -> "150k", "lima ratus" -> "500". A number joins the run only when a
 * scale word follows it, so the "7" in "seratus ribu 7 seater" stays a seat count.
 */
function msNumbers(text: string): string {
  const parts = text.split(/(\s+)/);
  const word = (i: number): string => (parts[i] || '').replace(/[,.;!?]+$/, '');
  const joins = (i: number): boolean => {
    const w = word(i);
    if (has(MS_SE, w) || MS_SCALE.test(w)) return true;
    return (has(MS_UNIT, w) || /^\d{1,3}$/.test(w)) && w === parts[i] && MS_SCALE.test(word(i + 2));
  };
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (!joins(i) || MS_SCALE.test(word(i))) { out.push(parts[i]); continue; }
    const run = [word(i)];
    let end = i;
    while (word(end) === parts[end] && joins(end + 2)) { end += 2; run.push(word(end)); }
    if (!run.some((w) => has(MS_SE, w) || MS_SCALE.test(w))) { out.push(parts[i]); continue; }
    const v = msValue(run);
    out.push(`${v >= 1000 && v % 1000 === 0 ? `${v / 1000}k` : v}${parts[end].slice(word(end).length)}`);
    i = end;
  }
  return out.join('');
}

export function normalize(raw: unknown): string {
  let s = ` ${String(raw == null ? '' : raw).toLowerCase().slice(0, 240)} `;
  s = s.replace(/[“”]/g, '"').replace(/[‘’`]/g, "'");
  for (const [re, to] of CONTRACTIONS) s = s.replace(re, to as string);
  // "RM1,500" and "150,000" are ONE number, not a list: join them before anything splits on commas (ASK-6).
  // Only a comma followed by exactly three digits counts, so "3,4 kids" and "red, 300hp" stay lists.
  s = s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  // "rm 1 500" / "rm1 500" typed with a space is rare and ambiguous, so it is left alone.
  s = s.replace(/(\d)\s*(?:-|\s)?\s*seaters?\b/g, '$1 seater');                      // "7seater", "7-seater"
  s = s.replace(/\b(\d{1,2})(ppl|pax|org|orang|people|persons)\b/g, '$1 $2');           // "8ppl", "7org"
  s = s.replace(/\b(\d+(?:\.\d+)?)\s*k\s*(?:\/|per|a)\s*(?:month|mth|bulan)\b/g, (_m, n: string) => `${Math.round(parseFloat(n) * 1000)} month`);
  s = s.replace(/\b([a-z]+)2\b/g, (m, w: string) => (w === 'anak' || w === 'budak' || w === 'kids' ? `2 ${w}` : m)); // BM plural "anak2"
  s = msNumbers(s);
  s = s.replace(/\b(\d+(?:\.\d+)?)\s*(?:rb|ribu|thousand|grand)\b/g, '$1k');
  s = s.replace(/\bpelbagai\s+guna\b/g, 'mpv');
  // model names typed without the dash, and Proton's e.MAS ("emas" alone is the colour gold)
  s = s.replace(/\b([hcwb])rv\b/g, '$1r-v').replace(/\be[\s-]?mas\s*([57])\b/g, 'e.mas $1');
  s = s.replace(/(\d)\s*\/\s*(month|mth|bulan|bln|sebulan)\b/g, '$1 $2');                  // "1500/bulan", "rm1500/bln"
  const toks = s.split(/(\s+|[,.;!?])/);
  const words = (from: number, dir: 1 | -1): string => {
    for (let j = from + dir; j >= 0 && j < toks.length; j += dir) { const x = toks[j]; if (x && !/^\s+$/.test(x) && !/^[,.;!?]$/.test(x)) return x; }
    return '';
  };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (!t || /^\s+$/.test(t)) continue;
    if (has(SHORT, t)) { toks[i] = SHORT[t]; continue; }
    if (has(NUMBER_WORDS, t)) {
      if ((t === 'one' || t === 'satu') && (KEEP_ONE_AFTER.test(words(i, 1)) || KEEP_ONE_BEFORE.test(words(i, -1)))) continue;
      toks[i] = String(NUMBER_WORDS[t]);
    }
  }
  return toks.join('').replace(/\s+/g, ' ')
    // Malay says the count after the word: "anak 3" is three children ("anak 3 tahun" is an age)
    .replace(/(?<!\d\s)\banak\s+(\d{1,2})\b(?!\s*(?:tahun|thn|yrs?|years?|yo|bulan|bln)\b)/g, '$1 anak')
    // "not expensive" is "cheap", before anything reads "expensive" / "mahal" on its own
    .replace(/\b(?:not|tak|bukan|tidak)\s+(?:too\s+|terlalu\s+|that\s+|sangat\s+|very\s+)?(?:expensive|pricey|mahal)\b/g, 'cheap')
    .replace(/\b(?:budget[\s-]friendly|reasonably\s+priced|berpatutan)\b/g, 'cheap')
    .trim();
}

/* ── Typos ─────────────────────────────────────────────────────────── */
/** Damerau-Levenshtein (a swap counts as one edit: "hodna" -> "honda"). Stops early past `cap`. */
export function editDistance(a: string, b: string, cap = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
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
  'wife husband kids children parents father mother baby babies maid helper grandma grandpa actually instead ' +
  'forget remove second third fourth fifth first last other options compare details tell more salary afford ' +
  'gaji mampu jimat minyak murah mahal besar kecil luas laju baru lama tahun harga warna jenama hitam putih ' +
  'merah biru kelabu bajet sikit lagi tolong terima kasih tunjuk semua kisah perlu mahu suka bukan jangan ' +
  'reliable comfortable economical maintain maintenance service servis spare parts insurance loan bank ' +
  'deposit monthly weekly people eight seven seater pickup auto sedan hatch mpvs suvs hybrid diesel petrol ' +
  'recon used under below above over within around seats about only else other something ' +
  'senang jaga tapi sikit banyak guna pakai bawa muat parking jalan kampung balik selesa lasak rosak tahan tinggi ' +
  'rendah pandu dekat sini sana kerja anak sekolah hantar kawan cuti outstation lagi okay boleh betul ' +
  // Malay words a typo fix used to turn into car words ("atau" -> "atas", "kedai" -> "Kedah")
  'atau kedai pinang pulau gear pilot ingin adakah terdapat pelbagai guna berharga ringgit seratus ratus puluh ' +
  'belas ribu juta mampu sahaja saja juga jugak pun punya tukar antara hingga sampai kosong ansuran bulanan kena ' +
  'sama macam ikut kurang tahun tapi pulak pula masih dulu dapat nanti pasal jela jelah sangat lebih baik bagus ' +
  'bahagian naikkan naik tambah takpe kalau budak isi pakai bawak seperti bawah atas dalam untuk').split(/\s+/));

export interface TypoFix { from: string; to: string; distance: number; sure: boolean }

/**
 * Fix words that are one or two letters off a word the assistant knows. Only words of 4+
 * letters, only against `dictionary`, never a plain word, never when two words are equally close.
 * A fix is SURE when the word is long enough for its distance (4-6 letters 1 edit, 8+ letters 2);
 * a 7-letter word 2 edits off is applied but marked unsure, so the engine can ask.
 */
export function fixTypos(text: string, dictionary: string[], keep?: Set<string>): { text: string; fixes: TypoFix[] } {
  const fixes: TypoFix[] = [];
  if (!dictionary || !dictionary.length) return { text, fixes };
  const set = new Set(dictionary);
  const out = text.split(' ').map((tok) => {
    if (tok.length < 4 || !/^[a-z]+$/.test(tok) || set.has(tok) || PLAIN.has(tok) || keep?.has(tok)) return tok;
    const allow = tok.length >= 7 ? 2 : 1;
    let best: string | null = null; let bestD = allow + 1; let tie = false;
    for (const w of dictionary) {
      if (w.length < 4 || Math.abs(w.length - tok.length) > allow || (w[0] !== tok[0] && tok.length < 6)) continue;
      const dd = editDistance(tok, w, allow);
      if (dd < bestD) { best = w; bestD = dd; tie = false; } else if (dd === bestD && w !== best) tie = true;
    }
    if (!best || bestD > allow || tie) return tok;
    const sure = bestD === 1 ? tok.length >= 4 : tok.length >= 8;
    fixes.push({ from: tok, to: best, distance: bestD, sure });
    return best;
  });
  return { text: out.join(' '), fixes };
}

/* ── Who is coming along ───────────────────────────────────────────── */
const ONE = '(?:me|myself|i|saya|aku|my\\s+self)';
const PARTNER = '(?:(?:my\\s+)?(?:wife|husband|spouse|partner|girlfriend|boyfriend|fiance|fiancee|isteri|suami))';
const PERSON1 = '(?:(?:my\\s+)?(?:mom|mum|mother|dad|father|mak|emak|ibu|ayah|bapa|grandma|grandpa|grandmother|grandfather|nenek|atuk|tok|maid|helper|bibik|pembantu|brother|sister|abang|kakak|adik|baby|son|daughter|nephew|niece|friend|kawan|mother-in-law|father-in-law|mertua))';
const PERSON2 = '(?:(?:my\\s+)?(?:parents|in-?laws|mak\\s+ayah|ibu\\s+bapa|grandparents|twins|atuk\\s+nenek))';
const GROUP = '(\\d{1,2})\\s*(?:small\\s+|young\\s+|little\\s+)?(?:kids?|children|childs|anak|budak|sons|daughters|babies|adults|friends|kawan|brothers|sisters|siblings|grandkids|cucu)';

/**
 * Finds a head count and returns the text with it rewritten as "for N people":
 *   "we're a total of 8 people", "8 of us", "8 pax", "there are 6 in my family", "seramai 7 orang",
 *   "me, my wife and 3 kids" (5), "my parents and my 2 kids" (+ the speaker: 5).
 * Two people fit in any car, so only 3 to 12 counts.
 */
export function people(text: string): { n: number; how: 'said' | 'counted'; text: string } | null {
  let s = ` ${text} `;
  const direct: RegExp[] = [
    /\s(?:we\s+are|we\s+have|there\s+are|there\s+will\s+be|kami|kita|seramai|total(?:ly)?|altogether|in\s+total|semua(?:nya)?|ada)\s+(?:a\s+)?(?:total\s+of\s+|family\s+of\s+|group\s+of\s+|ada\s+|of\s+)?(\d{1,2})(?:\s+(?:of\s+us|people|persons?|pax|orang|adults|passengers|members|in\s+(?:my|our|the)\s+family|family\s+members|ahli\s+keluarga|beranak))?(?=[\s,.]|$)/,
    /\s(?:a\s+)?total\s+of\s+(\d{1,2})(?:\s+(?:of\s+us|people|persons?|pax|orang|passengers))?(?=[\s,.]|$)/,
    /\s(\d{1,2})\s+(?:of\s+us|people|persons?|pax|ppl|orang|adults|passengers|penumpang|family\s+members|ahli\s+keluarga|members|beranak)(?=[\s,.]|$)/,
    /\s(?:family|keluarga|household)\s+(?:of|for|with|seramai|ada)\s+(\d{1,2})(?=[\s,.]|$)/,
    /\s(?:fit|fits|carry|carries|seat|seats|bawa|muat)\s+(\d{1,2})(?=[\s,.]|$)/,
  ];
  for (const re of direct) {
    const m = s.match(re);
    if (m && m.index != null) {
      const n = parseInt(m[1], 10);
      // "we have 2 kids" is not a head count of 2: that is the composition below
      if (/\s(?:kids?|children|anak|budak)/.test(s.slice(m.index + m[0].length, m.index + m[0].length + 10)) && !/people|orang|pax|of\s+us|persons?/.test(m[0])) continue;
      if (n >= 3 && n <= 12) return { n, how: 'said', text: (s.slice(0, m.index) + ` for ${n} people ` + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim() };
    }
  }

  // Composition: count the people named.
  let n = 0; let hit = false;
  const take = (re: string, each: number | null): void => {
    s = s.replace(new RegExp(`(?:^|\\s|,)(?:and\\s+|dan\\s+|&\\s+|plus\\s+|with\\s+|\\+\\s*)?${re}(?=[\\s,.]|$)`, 'g'), (_m: string, g: string) => {
      const k = each != null ? each : parseInt(g, 10);
      if (k >= 1 && k <= 10) { n += k; hit = true; }
      return ' ';
    });
  };
  take(GROUP, null);
  take(PERSON2, 2);
  take(PARTNER, 1);
  take(PERSON1, 1);
  if (!hit) return null;
  const speaker = new RegExp(`(?:^|\\s|,)${ONE}(?=[\\s,.]|$)`).test(` ${text} `) || /\b(my|our|saya|kami|we|ikut|joining|coming along)\b/.test(text);
  // "we have 3 kids": "we" with children and no partner named is two parents
  const parents = /\b(?:we|kami|kita)\b/.test(text) && /kids?|children|anak|budak/.test(text) && !new RegExp(PARTNER).test(text) ? 1 : 0;
  const total = n + (speaker ? 1 : 0) + parents;
  if (total < 3 || total > 12) return null;
  s = s.replace(new RegExp(`(?:^|\\s|,)(?:and\\s+|dan\\s+)?${ONE}(?=[\\s,.]|$)`, 'g'), ' ');
  return { n: total, how: 'counted', text: `${s.replace(/\s+/g, ' ').trim()} for ${total} people`.trim() };
}

/* ── New request or a follow-up ────────────────────────────────────── */
const OPENER = /^(?:(?:hi|hello|hey|hai|salam|ok|okay|so|um+|uh+)[\s,]+)*(?:i\s+(?:need|want|would\s+like|am\s+looking|am\s+after|am\s+searching|have\s+a\s+family|have\s+\d)|we\s+(?:need|want|are\s+looking)|looking\s+for|do\s+you\s+(?:have|got|sell)|have\s+you\s+got|got\s+any|show\s+me|find\s+me|get\s+me|can\s+you\s+find|recommend|suggest|what\s+(?:car|cars)|which\s+car|saya\s+(?:nak|mahu|perlukan|perlu|cari)|aku\s+(?:nak|cari)|kami\s+(?:nak|perlukan)|nak\s+cari|nak\s+(?:kereta|beli)|ada\s+tak|ada\s+(?:jual|kereta)|carikan|tolong\s+cari|cari\s+kereta)/;
const FOLLOW = /^(?:and|also|but|plus|only|just|in\s|what\s+about|how\s+about|any\s+in|make\s+it|maybe|preferably|dan|juga|tapi|cuma|kalau|actually|instead)\b|\b(?:as\s+well|too|also|juga|pula)\b/;

/** A sentence that starts a request from scratch ("I need a 7 seater"), not one that adds to it. */
export function isNewRequest(text: string): boolean {
  const t = text.trim();
  if (FOLLOW.test(t)) return false;
  return OPENER.test(t);
}

/* ── Relative wishes against what was just shown ───────────────────── */
const COMPARE: [CompareKey, RegExp][] = [
  ['cheaper', /\b(cheaper|less\s+expensive|lower\s+price|lebih\s+murah|murah\s+(?:sikit|lagi|sedikit)|bawah\s+lagi)\b/],
  ['pricier', /\b(more\s+expensive|higher\s+end|pricier|lebih\s+mahal|mahal\s+sikit|upgrade)\b/],
  ['newer', /\b(newer(?!\s+model)|more\s+recent|lebih\s+baru|baru\s+(?:sikit|lagi|sedikit))\b/],
  ['lessKm', /\b((?:less|lower)\s+(?:mileage|km|kilometres?|odo)|kurang\s+(?:batu|mileage|km))\b/],
  ['bigger', /\b(bigger|larger|more\s+seats|more\s+space|roomier|lebih\s+besar|besar\s+(?:sikit|lagi))\b/],
  ['morePower', /\b(more\s+power(?:ful)?|faster|quicker|lebih\s+laju|laju\s+(?:sikit|lagi)|(?:lagi|lebih)\s+(?:power(?:ful)?|kuat|laju))\b/],
];

export function comparisons(text: string): { found: CompareKey[]; text: string } {
  const found: CompareKey[] = [];
  let rest = text;
  for (const [key, re] of COMPARE) {
    if (re.test(rest)) { found.push(key); rest = rest.replace(new RegExp(re.source, 'g'), ' '); }
  }
  return { found, text: rest.replace(/\s+/g, ' ').trim() };
}
