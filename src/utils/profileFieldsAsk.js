// PROFILE-ASK (owner, 2026-12-20): the "missing fields" pop-up on the seller Dashboard.
// "Not instantly when they open the tab ... if they're on the dashboard for more than 2 minutes,
// then ask. Each field. Really the important ones for the SEO, for the marketplace."
//
// ONE file for the rules and the words. Readers:
//   src/components/news/ProfileFieldsAsk.jsx  -> the pop-up (Premium and Lite Dashboard)
//   tests/profileFieldsAsk.test.mjs           -> npm run test:profileask
// Where the fields go (why these five, in this order):
//   state, city    -> the hub pages /sales-advisors/{brand}/{state}/{town} (src/utils/advisorHubs.js:
//                     no state = on no state or town hub; a "city" that is a state or a region = on no
//                     town hub), the Person address in Google's structured data (api/og.js), Find me
//                     alerts (a seller in the buyer's state is told first) and the new-car model page's
//                     "Near" sort. Lite AND Premium.
//   areas_covered  -> Premium only: each town typed here adds the seller to that town's hub too.
//   bio            -> Premium only: the text and the schema description of /s/{slug} (Lite pages do
//                     not show a bio: get_salesman_by_slug returns it NULL for Lite).
//   job_title      -> Premium only: shown on the hub card and as jobTitle in the schema.
// "Missing" uses the SAME tests the hubs use (stateOf / townOf / areasOf), so the pop-up asks
// exactly when a hub would leave the seller out, and stops the moment it would not.
// Not asked here: profile photo (an upload, kept in Settings), brand (set at signup; a used-car
// seller has none on purpose), business name (no seller is missing it).
import { stateOf, townOf, areasOf } from './advisorHubs.js';
import { hasPhoneLikeNumber, ABOUT_LIMITS } from './agentAbout.js';
import { MY_STATES } from './locations.js';

// The news_log key (Console > Pop-ups) and the starter_tasks key holding the "Later" record.
export const ASK_NEWS = 'profile_fields';
export const ASK_STATE_KEY = 'profile_ask';

// Seconds on the Dashboard (this visit, app in front) before it may open.
export const DASHBOARD_SECONDS = 120;
export const FORCED_SECONDS = 5; // ?news=fields, for the owner to check it on staging

// "Later" waits 3 days, then 7, then 14 (and 14 from then on): it keeps asking while a field is
// missing, but less often each time it is set aside.
export const COOLDOWN_DAYS = [3, 7, 14];

export const BIO_MIN = 30;
export const LIMITS = { city: 40, areas: ABOUT_LIMITS.areas, bio: 1000, job: 60 };

const text = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

// In order of how much each one moves the seller on Google and the marketplace.
export const FIELDS = [
  { key: 'state', column: 'state', premiumOnly: false, missing: (r) => !stateOf(r?.state) },
  { key: 'city', column: 'city', premiumOnly: false, missing: (r) => !townOf(r?.city) },
  { key: 'areas', column: 'areas_covered', premiumOnly: true, missing: (r) => areasOf(r?.areas_covered).length === 0 },
  { key: 'bio', column: 'bio', premiumOnly: true, missing: (r) => text(r?.bio).length === 0 },
  { key: 'job', column: 'job_title', premiumOnly: true, missing: (r) => text(r?.job_title).length === 0 },
];
export const fieldOf = (key) => FIELDS.find((f) => f.key === key) || null;

// The fields this seller can fill (Lite: state + city).
export const applicableFields = ({ premium }) => FIELDS.filter((f) => premium || !f.premiumOnly);

// The keys still missing, in order. `row` = a profiles row with the five columns.
export function missingFields(row, { premium }) {
  return applicableFields({ premium }).filter((f) => f.missing(row || {})).map((f) => f.key);
}

// The "Later" record -> may it ask now?
export function inCooldown(ask, now = Date.now()) {
  const until = Date.parse(ask?.later_until || '');
  return !Number.isNaN(until) && until > now;
}

// The record to save after a "Later" (the n-th one sets the n-th wait).
export function laterRecord(ask, now = Date.now()) {
  const laters = (Number(ask?.laters) || 0) + 1;
  const days = COOLDOWN_DAYS[Math.min(laters, COOLDOWN_DAYS.length) - 1];
  return { laters, later_until: new Date(now + days * 86400000).toISOString() };
}

// One answer -> { value } to save, or { error } naming what is wrong (a key of COPY.*.err).
export function checkAnswer(key, raw) {
  const v = text(raw);
  if (key === 'state') {
    const hit = MY_STATES.find((s) => s.toLowerCase() === v.toLowerCase());
    return hit ? { value: hit } : { error: 'state' };
  }
  if (hasPhoneLikeNumber(v)) return { error: 'phone' }; // seller numbers never ship to the public (CDP-3)
  if (key === 'city') {
    const v2 = v.slice(0, LIMITS.city);
    return townOf(v2) ? { value: v2 } : { error: 'city' };
  }
  if (key === 'areas') {
    const v2 = v.slice(0, LIMITS.areas);
    return areasOf(v2).length ? { value: v2 } : { error: 'areas' };
  }
  if (key === 'bio') {
    // A bio keeps its line breaks (the page shows them); only the ends are trimmed.
    const b = String(raw ?? '').trim().slice(0, LIMITS.bio);
    return b.length >= BIO_MIN ? { value: b } : { error: 'bio' };
  }
  if (key === 'job') return v ? { value: v.slice(0, LIMITS.job) } : { error: 'job' };
  return { error: 'unknown' };
}

// The words. Malay: formal, no short forms, no English but words used as they are in Malaysia.
export const COPY = {
  ms: {
    eyebrow: 'Lengkapkan profil anda',
    step: (i, n) => `Soalan ${i} daripada ${n}`,
    save: 'Simpan',
    saveNext: 'Simpan dan teruskan',
    later: 'Nanti dahulu',
    close: 'Tutup',
    saving: 'Menyimpan...',
    saveFailed: 'Maklumat tidak dapat disimpan. Sila cuba sekali lagi.',
    doneTitle: 'Terima kasih',
    doneBody: 'Profil anda telah dikemas kini. Pembeli kini lebih mudah menemui anda di Google dan di Drevo.',
    pickState: 'Pilih negeri',
    fields: {
      state: {
        title: 'Di negeri manakah anda berpangkalan?',
        why: 'Pembeli mencari penasihat jualan mengikut negeri. Tanpa negeri, anda tidak disenaraikan di halaman negeri dan bandar anda di Drevo dan Google.',
      },
      city: {
        title: 'Di bandar manakah anda berpangkalan?',
        why: 'Setiap bandar mempunyai halaman tersendiri, contohnya penasihat jualan di Shah Alam. Tulis nama bandar sahaja.',
        placeholder: 'Contoh: Shah Alam',
      },
      areas: {
        title: 'Kawasan manakah yang anda liputi?',
        why: 'Setiap bandar yang anda tulis turut menyenaraikan anda di halaman bandar tersebut. Pisahkan nama bandar dengan koma.',
        placeholder: 'Contoh: Klang, Subang Jaya, Puchong',
      },
      bio: {
        title: 'Ceritakan sedikit tentang diri anda',
        why: 'Ayat ini dipaparkan di halaman anda dan dibaca oleh Google. Contohnya, sejak bila anda menjual kereta dan bagaimana anda membantu pembeli.',
        placeholder: 'Contoh: Saya membantu pembeli di Shah Alam memiliki kereta baharu sejak 2019. Saya menguruskan pinjaman dan dokumen sehingga kereta diserahkan.',
      },
      job: {
        title: 'Apakah jawatan anda?',
        why: 'Jawatan anda dipaparkan bersama nama anda di halaman kawasan dan di Google.',
        placeholder: 'Contoh: Penasihat Jualan',
      },
    },
    err: {
      state: 'Sila pilih negeri anda.',
      city: 'Tulis nama bandar, bukan nama negeri atau kawasan. Contoh: Cheras.',
      areas: 'Tulis sekurang-kurangnya satu nama bandar.',
      bio: `Tulis sekurang-kurangnya satu ayat penuh (${BIO_MIN} huruf atau lebih).`,
      job: 'Sila tulis jawatan anda.',
      phone: 'Nombor telefon tidak boleh dimasukkan di sini.',
      unknown: 'Maklumat tidak dapat disimpan.',
    },
  },
  en: {
    eyebrow: 'Complete your profile',
    step: (i, n) => `Question ${i} of ${n}`,
    save: 'Save',
    saveNext: 'Save and continue',
    later: 'Later',
    close: 'Close',
    saving: 'Saving...',
    saveFailed: "Couldn't save that. Please try again.",
    doneTitle: 'Thank you',
    doneBody: 'Your profile is updated. Buyers can now find you more easily on Google and Drevo.',
    pickState: 'Choose a state',
    fields: {
      state: {
        title: 'Which state are you based in?',
        why: 'Buyers look for sales advisors by state. Without one, you are not listed on your state and town pages on Drevo and Google.',
      },
      city: {
        title: 'Which town are you based in?',
        why: 'Every town has its own page, for example sales advisors in Shah Alam. Write the town name only.',
        placeholder: 'Example: Shah Alam',
      },
      areas: {
        title: 'Which areas do you cover?',
        why: 'Each town you write also lists you on that town\'s page. Separate towns with commas.',
        placeholder: 'Example: Klang, Subang Jaya, Puchong',
      },
      bio: {
        title: 'Tell buyers a little about yourself',
        why: 'This shows on your page and Google reads it. For example, how long you have sold cars and how you help buyers.',
        placeholder: 'Example: I have helped buyers in Shah Alam get their new car since 2019. I handle the loan and papers until handover.',
      },
      job: {
        title: 'What is your job title?',
        why: 'Your job title shows next to your name on the area pages and on Google.',
        placeholder: 'Example: Sales Advisor',
      },
    },
    err: {
      state: 'Please choose your state.',
      city: 'Write a town, not a state or a region. Example: Cheras.',
      areas: 'Write at least one town.',
      bio: `Write at least one full sentence (${BIO_MIN} characters or more).`,
      job: 'Please write your job title.',
      phone: 'Phone numbers cannot go here.',
      unknown: "Couldn't save that.",
    },
  },
};
export const copyFor = (lang) => COPY[String(lang || 'ms').startsWith('en') ? 'en' : 'ms'];
