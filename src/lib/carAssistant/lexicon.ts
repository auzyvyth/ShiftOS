// The car assistant's dictionaries (ASK-4). Whole PHRASES mapped to concepts, English, Bahasa
// Malaysia and the mix Malaysians actually type. Every pattern runs on normalised text
// (normalize.ts): lower case, contractions expanded ("don't" -> "do not"), shorthand expanded
// ("nk" -> "nak", "x" -> "tak"). Order matters inside a list: longer, more specific phrases first.
import type { Priority, Slot } from './types.ts';

const W = (s: string): RegExp => new RegExp(`(?:^|\\s)(?:${s})(?=\\s|$|[,.!?])`, 'g');

/** Words that turn the phrase after them around: "tak nak kereta besar", "no SUVs". */
export const NEGATOR = '(?:nothing\\s+from|none\\s+from|no\\s+more|hate|dislike|prefer\\s+not|tak\\s+minat|benci|not|no|never|without|except|excluding|avoid|anything\\s+but|other\\s+than|do\\s+not\\s+want|do\\s+not\\s+like|do\\s+not\\s+need|(?:would\\s+)?rather\\s+not(?:\\s+(?:have|get|buy|go\\s+for))?|do\\s+not\\s+want\\s+to\\s+(?:have|get|buy)|tak\\s+nak|tak\\s+mahu|tidak\\s+mahu|tak\\s+suka|bukan|jangan|tanpa|selain|kecuali|tak\\s+perlu|tak|tidak)';

/**
 * What the buyer cares about. A phrase that already carries its own "not" ("does not drink
 * petrol", "not too old") is listed whole, BEFORE negation is looked for, so its "not" is not
 * read as "does not want".
 */
export const PRIORITY_PHRASES: { key: Priority; re: RegExp }[] = [
  // fuel economy
  { key: 'fuel_economy', re: W('(?:does\\s+not|do\\s+not|will\\s+not|tak|tidak|x)\\s+(?:kuat\\s+|banyak\\s+)?(?:drink|guzzle|use\\s+much|makan|minum)\\s+(?:much\\s+|a\\s+lot\\s+of\\s+)?(?:petrol|fuel|gas|minyak)') },
  { key: 'fuel_economy', re: W('(?:kurang|jimat)\\s+(?:makan\\s+)?minyak|jimat|good\\s+(?:fuel\\s+)?(?:economy|consumption|mileage\\s+per\\s+litre)|fuel[\\s-]?(?:efficient|efficiency|saving|saver|economy|economical|friendly)|economical|easy\\s+on\\s+(?:fuel|petrol)|save\\s+(?:on\\s+)?(?:petrol|fuel)|low\\s+fuel(?:\\s+consumption)?|cheap\\s+(?:on|to)\\s+(?:fuel|petrol)|less\\s+petrol|irit|not\\s+thirsty|sips\\s+fuel') },
  // running costs, reliability
  { key: 'low_maintenance', re: W('spare\\s+parts?\\s+(?:murah|cheap|senang\\s+(?:cari|dapat)|easy\\s+to\\s+(?:find|get))|(?:cheap|easy|inexpensive|murah|senang)\\s+(?:to\\s+|nak\\s+|untuk\\s+)?(?:maintain|maintenance|service|servis|jaga|run|repair|upkeep)|low[\\s-](?:maintenance|running\\s+costs?|upkeep)|(?:cheap|easy\\s+to\\s+find|murah|senang\\s+cari)\\s+(?:spare\\s+)?(?:parts|alat\\s+ganti|spare\\s+part)|kos\\s+(?:penyelenggaraan|maintain|servis)\\s+(?:rendah|murah)|maintenance\\s+(?:murah|rendah|cheap|low)') },
  { key: 'reliability', re: W('reliable|dependable|(?:will\\s+not|does\\s+not|tak|takkan)\\s+(?:break\\s+down|rosak|buat\\s+hal|meragam)|tahan\\s+lasak|no\\s+(?:issues|problems)|trouble[\\s-]free|bulletproof|lasak') },
  // age, done as a phrase ("not too old" = wants newer)
  { key: 'newer', re: W('not\\s+(?:too\\s+|that\\s+|very\\s+)?old|tak\\s+(?:terlalu\\s+|berapa\\s+)?lama|tak\\s+(?:terlalu\\s+)?tua|bukan\\s+(?:kereta\\s+)?lama|newer\\s+model|new[\\s-]?ish|fairly\\s+new|quite\\s+new|almost\\s+new|nearly\\s+new|model\\s+baru|baru\\s+sikit|recent\\s+model') },
  // space and family
  { key: 'space', re: W('big\\s+enough(?:\\s+for\\s+(?:all\\s+of\\s+us|us|everyone|the\\s+family|my\\s+family|that))?|(?:lots|lot|plenty)\\s+of\\s+(?:space|room)|(?:big|large|huge|spacious|roomy)(?:\\s+boot|\\s+cabin|\\s+car|\\s+one)?|boot\\s+space|leg\\s*room|muat\\s+(?:ramai|semua|banyak)|banyak\\s+ruang|strollers?|prams?|wheel\\s*chairs?|kerusi\\s+roda|(?:kereta\\s+)?(?:besar|luas)') },
  { key: 'family_use', re: W('family(?:\\s+car|\\s+use|\\s+friendly|\\s+of)?|keluarga|kereta\\s+family|for\\s+(?:my|the|our)\\s+(?:kids|children|family)|school\\s+runs?|hantar\\s+anak(?:\\s+sekolah)?|untuk\\s+anak[\\s-]?anak') },
  // driving feel
  { key: 'performance', re: W('good\\s+pick[\\s-]?up|(?:strong|kuat)\\s+(?:pick[\\s-]?up|power|torque)|pick[\\s-]?up\\s+(?:kuat|laju|bagus|good)|(?:quick|fast)\\s+(?:off\\s+the\\s+line|acceleration)|easy\\s+to\\s+overtake|overtake\\s+(?:easily|senang)|powerful|power(?:ful)?\\s+engine|laju|kencang|fast|quick|torque[yi]?') },
  { key: 'sporty', re: W('sporty|sports?\\s+cars?|fun\\s+to\\s+drive|driver\\s*\\x27?s?\\s+car|racing|track\\s+car|hot\\s+hatch|exciting|super\\s*cars?|kereta\\s+(?:sport|laju)') },
  { key: 'comfort', re: W('comfortable|comfy|smooth\\s+ride|quiet|selesa|senyap|long\\s+(?:drives?|trips?|distance)|balik\\s+kampung|highway\\s+cruiser|outstation') },
  { key: 'compact', re: W('easy\\s+to\\s+drive\\s+in\\s+(?:the\\s+)?(?:city|town|traffic|kl)|city\\s+driving|town\\s+car|in\\s+the\\s+city|dalam\\s+bandar|small|compact|kecil|easy\\s+to\\s+park|senang\\s+(?:nak\\s+)?park(?:ing)?|city\\s+car|for\\s+the\\s+city|mini\\s+car|tight\\s+parking') },
  { key: 'offroad', re: W('off[\\s-]?road(?:ing)?|4x4|4wd|awd|all[\\s-]wheel\\s+drive|four[\\s-]wheel\\s+drive|rough\\s+roads?|kampung\\s+roads?|jalan\\s+(?:kampung|ladang|balak|teruk)|camping|hiking|flood|banjir') },
  { key: 'cheap', re: W('cheap(?:est)?|murah|affordable|budget\\s+friendly|low\\s+budget|bajet\\s+rendah|berpatutan|value\\s+for\\s+money|berbaloi') },
];

// "I don't mind an older car" = drop the age wish, NOT "does not want". Read before negation.
export const DONT_MIND = /(?:^|\s)(?:do\s+not\s+mind|do\s+not\s+care\s+(?:about|if)?|not\s+fussy\s+(?:about|on)?|ok(?:ay)?\s+with|fine\s+with|no\s+problem\s+with|happy\s+with|tak\s+kisah|tak\s+kesah|x\s+kisah|takpe|tak\s+apa)\s+(?!(?:naik|naikkan|tambah|raise|increase|bump|lebih)\b)(?:an?\s+|the\s+|if\s+(?:it\s+is\s+)?|kalau\s+)?([a-z0-9-]+(?:\s+[a-z0-9-]+)?)/g;

/** "forget Toyota", "remove the budget", "lupakan warna" */
export const REMOVE = /(?:^|\s)(?:forget(?:\s+about)?|remove|drop|ignore|scrap|cancel|never\s+mind(?:\s+about)?|no\s+need(?:\s+for)?|do\s+not\s+need|lupakan|buang|abaikan|tak\s+payah|takpayah|tak\s+perlu)\s+(?:the\s+|my\s+|that\s+|about\s+|a\s+|an\s+|any\s+)?([a-z0-9-]+(?:\s+[a-z0-9-]+)?)/g;

/** Words that name a filter family, for removals: "forget the budget", "any colour". */
export const FAMILY_WORDS: Record<string, string> = {
  budget: 'price', price: 'price', harga: 'price', bajet: 'price', monthly: 'price', bulanan: 'price',
  colour: 'colour', color: 'colour', colours: 'colour', warna: 'colour',
  brand: 'brand', brands: 'brand', jenama: 'brand', make: 'brand',
  model: 'model', models: 'model',
  year: 'year', years: 'year', tahun: 'year', age: 'year', old: 'year', older: 'year', lama: 'year', tua: 'year',
  mileage: 'mileage', km: 'mileage', batu: 'mileage', odo: 'mileage',
  seats: 'seats', seat: 'seats', seater: 'seats', 'tempat duduk': 'seats', people: 'seats', orang: 'seats',
  gear: 'tx', gearbox: 'tx', transmission: 'tx', auto: 'tx', automatic: 'tx', manual: 'tx',
  body: 'body', type: 'body', shape: 'body', jenis: 'body',
  fuel: 'fuel', minyak: 'fuel', engine: 'cc', enjin: 'cc', cc: 'cc', power: 'hp', hp: 'hp', horsepower: 'hp',
  state: 'state', location: 'state', negeri: 'state', lokasi: 'state', place: 'state',
  everything: 'all', semua: 'all', all: 'all', filters: 'all', filter: 'all',
};

/** "actually", "I mean", "make it", "sebenarnya": a change to something already said. */
export const CORRECTION = /(?:^|\s)(?:actually|i\s+mean|sorry|scratch\s+that|on\s+second\s+thought|make\s+it|change\s+(?:it|that|the\s+\w+)\s+to|instead|rather|let\s+us\s+say|lets\s+say|sebenarnya|eh|silap|tukar|ganti|maksud\s+saya)(?=\s|$|[,.!?])/;

export const BUDGET_UP = /(?:^|\s)(?:increase|raise|bump|naikkan|tambah)\s+(?:it|that|sikit|lagi)(?=\s|$)|(?:^|\s)(?:increase|raise|higher|bigger|more|up|stretch|naikkan|naik|tambah|besarkan|lebihkan)\s+(?:my\s+|the\s+|sikit\s+|lagi\s+)?(?:budget|bajet|price\s+range)|(?:budget|bajet)\s+(?:can\s+go\s+)?(?:higher|up|naik|lebih|tambah)|can\s+(?:go|spend)\s+(?:a\s+(?:bit|little)\s+)?(?:higher|more)|boleh\s+(?:naik|tambah)\s+(?:sikit\s+)?(?:budget|bajet)?/;
export const BUDGET_DOWN = /(?:^|\s)(?:reduce|lower|turunkan|kurangkan)\s+(?:it|that|sikit)(?=\s|$)|(?:^|\s)(?:reduce|lower|decrease|cut|smaller|less|turunkan|turun|kurangkan|kurang)\s+(?:my\s+|the\s+|sikit\s+|lagi\s+)?(?:budget|bajet|price\s+range)|(?:budget|bajet)\s+(?:lower|down|turun|kurang)|boleh\s+kurang\s+(?:sikit\s+)?(?:budget|bajet)|spend\s+less/;

export const YES = /^(?:yes\s+(?:betul|correct|right|please|boleh)|yes|ya|yup|yep|yeah|yea|sure|ok|okay|okey|ok\s+boleh|boleh|betul|correct|right|that\s+is\s+right|go\s+ahead|please\s+do|sounds\s+good|baik|yes\s+please|ya\s+betul|confirm|confirmed|do\s+it|sure\s+thing|of\s+course|absolutely|definitely|why\s+not|haah|aah|ye|yes\s+that\s+one)[\s.!]*$/;
export const NO = /^(?:no|nope|nah|tak|tidak|bukan|not\s+really|no\s+thanks|takpe|tak\s+apa|tak\s+mahu|tak\s+nak|no\s+no|wrong|salah|that\s+is\s+wrong|not\s+that)[\s.!]*$/;
export const ANY = /^(?:any(?:thing)?(?:\s+(?:is\s+)?(?:fine|ok|okay|also\s+can|boleh))?|either(?:\s+is\s+fine)?|whatever|does\s+not\s+matter|no\s+preference|not\s+fussy|i\s+do\s+not\s+mind|do\s+not\s+mind|open|tak\s+kisah|tak\s+kesah|apa[\s-]apa(?:\s+pun)?(?:\s+boleh)?|mana[\s-]mana(?:\s+pun)?|semua\s+(?:ok|boleh)|both|dua[\s-]dua(?:\s+boleh)?|tak\s+kisah\s+pun|up\s+to\s+you|ikut\s+(?:awak|kau|you))[\s.!]*$/;
export const SHOW_NOW = /(?:^|\s)(?:just\s+show(?:\s+me)?|show\s+me(?=[\s.!]*$)|show\s+them|show\s+me\s+(?:what\s+you\s+(?:have|got)|the\s+cars|everything|all|anything|now)|skip(?:\s+(?:that|this|the\s+questions?))?|tunjuk\s+(?:je|jelah|saja|sahaja|semua|terus)|terus\s+tunjuk|let\s+me\s+see|see\s+(?:the\s+)?cars)(?=\s|$|[,.!?])/;

export const SLOT_WORDS: Record<Slot, RegExp> = {
  seats: /\b(seats?|seater|people|orang|passengers?|pax|family\s+size|how\s+many)\b/,
  budget: /\b(budget|bajet|price|harga|spend|rm|monthly|bulanan)\b/,
  transmission: /\b(auto(?:matic)?|automatik|manual|gear(?:box)?|transmission)\b/,
};

// ── References to cars already shown ─────────────────────────────────
const ORD: [RegExp, number][] = [
  [/\b(?:first|1st|pertama|satu|one|no\.?\s*1|number\s+1|#1)\b/, 0],
  [/\b(?:second|2nd|kedua|dua|two|no\.?\s*2|number\s+2|#2)\b/, 1],
  [/\b(?:third|3rd|ketiga|tiga|three|no\.?\s*3|number\s+3|#3)\b/, 2],
  [/\b(?:fourth|4th|keempat|empat|four|no\.?\s*4|number\s+4|#4)\b/, 3],
  [/\b(?:fifth|5th|kelima|five|no\.?\s*5|number\s+5|#5)\b/, 4],
];
/** "the second one", "yang kedua", "car number 3", "no 2". Needs a pointer word around it. */
export function ordinalOf(t: string): number | null {
  const pointer = /\b(?:one|car|kereta|yang|the|no\.?|number|#|option|pilihan|result|listing)\b/;
  for (const [re, i] of ORD) {
    const m = t.match(re);
    if (!m) continue;
    // "first car" / "the second one" / "yang kedua" / "#2"; a bare "two" is not a reference
    const around = t.slice(Math.max(0, (m.index ?? 0) - 12), (m.index ?? 0) + m[0].length + 10);
    if (/^(?:#|no|number)/.test(m[0]) || /(?:first|second|third|fourth|fifth|pertama|kedua|ketiga|keempat|kelima|1st|2nd|3rd|4th|5th)/.test(m[0]) || pointer.test(around.replace(m[0], ' '))) {
      // "one" itself is a pointer word: "the second one" must not read as the first car
      if (m[0] === 'one' && /\b(?:second|third|fourth|fifth|last|that|this|other)\s+one\b/.test(t)) continue;
      if ((m[0] === 'one' || m[0] === 'satu' || m[0] === 'dua' || m[0] === 'two' || m[0] === 'three' || m[0] === 'tiga') && !/\b(?:car|kereta|no|number|#|yang)\b/.test(around)) continue;
      return i;
    }
  }
  return null;
}
export const LAST_REF = /\b(?:the\s+last\s+(?:one|car)|last\s+one|yang\s+(?:last|akhir|terakhir)|kereta\s+terakhir)\b/;
export const PRONOUN_REF = /\b(?:it|this\s+(?:one|car)|that\s+(?:one|car)|the\s+car|tu|ni|yang\s+(?:tu|ni|ini|itu)|kereta\s+(?:tu|ni|ini|itu))\b/;

/** Asking about one car: "tell me more", "is it automatic", "berapa km". */
export const DETAILS_ASK = /\b(?:tell\s+me\s+(?:more|about)|more\s+(?:info|details|about)|details?|specs?|spesifikasi|info|maklumat|what\s+(?:year|colour|color|engine)|how\s+many\s+(?:km|seats|owners)|how\s+much\s+is|is\s+it\s+(?:auto|automatic|manual|hybrid|diesel|petrol|recon|used)|which\s+state|where\s+is\s+it|berapa\s+(?:km|harga|tahun|cc)|tahun\s+berapa|warna\s+apa|auto\s+ke|show\s+me\s+(?:the\s+)?(?:first|second|third|fourth|fifth|last|that|this)|open|buka|tengok)\b/;
export const COMPARE_ASK = /\b(?:compare|comparison|banding(?:kan)?|perbandingan|versus|vs\.?|difference\s+between|beza(?:nya)?|which\s+(?:one\s+)?(?:is\s+better|(?:has|got|is)\s+more\s+power(?:ful)?)|mana\s+(?:satu\s+)?(?:lagi|lebih)\s+(?:power(?:ful)?|kuat|laju|jimat|murah|besar)|mana\s+(?:satu\s+)?(?:lagi\s+)?(?:bagus|baik|better))\b/;
export const FIRST_N = /\b(?:first|top)\s+(two|three|2|3)\b|\b(?:both|these|those|them|dua[\s-]dua|kedua[\s-]dua)\b/;

export const AFFORD = /\b(?:afford|mampu|can\s+i\s+(?:buy|get|own)|qualify|layak|lulus)\b/;
export const SALARY = /(?:salary|gaji|income|pendapatan|take[\s-]?home|earn|earning|bergaji|gaji\s+bersih|nett?\s+pay)\D{0,24}(?:rm\s*)?(\d+(?:\.\d+)?)\s*(k|ribu)?/;
export const SALARY_AFTER = /(?:rm\s*)?(\d+(?:\.\d+)?)\s*(k|ribu)?\s*(?:a\s+month\s+)?(?:salary|gaji|income|take[\s-]?home)/;

export const QUESTION_START = /^(?:what|whats|which|how|why|is|are|does|do|can|could|should|will|explain|define|meaning|apa|apakah|macam\s+mana|bagaimana|kenapa|mengapa|berapa|boleh\s+terangkan|beza)\b/;

/** Words that show which language a message is in (normalised forms). */
export const MS_MARKERS = new Set(('nak saya aku kami kita tak tidak bukan ada cari carikan kereta yang dengan untuk dalam bawah atas ' +
  'boleh murah mahal jimat minyak keluarga orang bajet lagi sikit tolong terima kasih berapa macam mana bulan ' +
  'ribu warna hitam putih merah biru kelabu perak tempat duduk kisah tunjuk je jelah lah kan pun ni tu itu ini ' +
  'mahu suka perlu anak isteri suami gaji besar kecil luas laju baru lama tahun jenama harga apa kenapa betul ' +
  'baik tak kisah mampu negeri dekat sini sana kat hantar sekolah balik kampung').split(/\s+/));
export const EN_MARKERS = new Set(('the a an i want need looking for my we our with under below above around car cars ' +
  'family budget cheap cheaper expensive show me please any something what which how is are do does can ' +
  'black white red blue grey silver seats seater people kids wife husband price month monthly year old new ' +
  'fuel petrol automatic manual small big compare first second third tell more about thanks hello hi').split(/\s+/));
