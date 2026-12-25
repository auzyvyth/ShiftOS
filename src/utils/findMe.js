import i18n from '../i18n/config';

// Shared wording for "Find me" posts (FINDME-1): the board, the post page and
// (step 3) the seller inbox all name a post the same way.

export const MAX_SELLERS_PER_POST = 5;   // mirrors find_me_reply's cap
export const NOTE_MAX = 280;             // mirrors find_me_posts.note check

export function postTitle(p) {
  // FINDME-3: a new car has no year range; its variant and "new" / "used" ride in the title.
  const base = [p.brand, p.model, p.condition === 'new' ? p.variant : null].filter(Boolean).join(' ')
    + (!p.model && p.body_type ? ` ${p.body_type}` : '');
  const car = base.trim() || i18n.t('fm.anyCar');
  const named = p.condition === 'new' ? i18n.t('fm.newPrefix', { car })
    : p.condition === 'used' ? i18n.t('fm.usedPrefix', { car }) : car;
  if (p.condition === 'new') return named;
  if (p.min_year && p.max_year) {
    return p.min_year === p.max_year ? `${p.min_year} ${named}` : i18n.t('fm.yearRange', { a: p.min_year, b: p.max_year, car: named });
  }
  if (p.min_year) return i18n.t('fm.orNewer', { y: p.min_year, car: named });
  if (p.max_year) return i18n.t('fm.orOlder', { y: p.max_year, car: named });
  return named;
}

// FINDME-4: the same name without the years, and the years on their own, for the
// two-line request rows on the landing page (src/pages/findme/FindMeLanding.jsx).
export function postName(p) {
  const base = [p.brand, p.model, p.condition === 'new' ? p.variant : null].filter(Boolean).join(' ')
    + (!p.model && p.body_type ? ` ${p.body_type}` : '');
  const car = base.trim() || i18n.t('fm.anyCar');
  return p.condition === 'new' ? i18n.t('fm.newPrefix', { car })
    : p.condition === 'used' ? i18n.t('fm.usedPrefix', { car }) : car;
}
export function postYears(p) {
  if (p.condition === 'new') return '';
  if (p.min_year && p.max_year) return p.min_year === p.max_year ? String(p.min_year) : `${p.min_year}–${p.max_year}`;
  if (p.min_year) return i18n.t('fm.yearFromPlus', { y: p.min_year });
  if (p.max_year) return i18n.t('fm.yearUpTo', { y: p.max_year });
  return '';
}

// LOAN-OTR: a loan buyer can give both, the monthly and the car's OTR budget ("Sehingga RM 900 sebulan · OTR sehingga RM 80,000").
export const postBudget = (p) => {
  const monthly = Number(p.max_monthly) > 0 ? i18n.t('fm.monthlyUpTo', { n: Number(p.max_monthly).toLocaleString('en-MY') }) : null;
  const total = Number(p.max_budget) > 0 ? i18n.t(monthly ? 'fm.otrUpTo' : 'fm.budgetUpTo', { n: Number(p.max_budget).toLocaleString('en-MY') }) : null;
  return [monthly, total].filter(Boolean).join(' · ') || i18n.t('fm.budgetOpen');
};

// FINDME-3: the answers that tell a seller who to call first, as short tags,
// "this month" first. Empty for posts made before the new form.
export function postTags(p) {
  return [
    p.buy_when ? i18n.t(`fm.tag.${p.buy_when}`) : null,
    p.pay_method ? i18n.t(`fm.tag.${p.pay_method}`) : null,
    p.trade_in ? i18n.t('fm.tag.tradeIn') : null,
  ].filter(Boolean);
}

export const postPlace = (p) => p.state || i18n.t('fm.anywhere');

export function postAge(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const days = Math.floor(ms / 86400000);
  if (days < 1) {
    const hours = Math.floor(ms / 3600000);
    return hours < 1 ? i18n.t('fm.justNow') : i18n.t('fm.hoursAgo', { n: hours });
  }
  if (days === 1) return i18n.t('fm.yesterday');
  return i18n.t('fm.daysAgo', { n: days });
}

export function postDaysLeft(iso) {
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  return Math.max(0, days);
}

// DB error codes (raised by the find_me_* functions, matched against the server's message and
// never translated) -> what the person reads: fm.err.<code>.
const ERROR_CODES = ['sign_in_required', 'buyers_only', 'invalid_brand', 'invalid_model', 'invalid_year', 'invalid_budget',
  'note_too_long', 'too_many_open_posts', 'rate_limited', 'not_a_seller', 'seller_under_review', 'post_closed', 'own_post',
  'invalid_message', 'post_full', 'daily_limit', 'consent_required', 'invalid_monthly', 'invalid_condition', 'invalid_choice',
  'invalid_photo',
  // FINDME-ALERTS (20270107a): the WhatsApp fallback number is not a Malaysian mobile.
  'invalid_whatsapp',
  // LITE-TASTE (20261226a): a Lite salesman tried to answer inside the Premium head start.
  'premium_first'];

export function findMeError(err) {
  const msg = String(err?.message || err || '');
  const code = ERROR_CODES.find((k) => msg.includes(k));
  return code ? i18n.t(`fm.err.${code}`, { n: code === 'note_too_long' ? NOTE_MAX : MAX_SELLERS_PER_POST }) : i18n.t('fm.err.generic');
}
