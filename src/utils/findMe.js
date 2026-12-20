import i18n from '../i18n/config';

// Shared wording for "Find me" posts (FINDME-1): the board, the post page and
// (step 3) the seller inbox all name a post the same way.

export const MAX_SELLERS_PER_POST = 5;   // mirrors find_me_reply's cap
export const NOTE_MAX = 280;             // mirrors find_me_posts.note check

export function postTitle(p) {
  const car = [p.brand, p.model].filter(Boolean).join(' ') || i18n.t('fm.anyCar');
  if (p.min_year && p.max_year) {
    return p.min_year === p.max_year ? `${p.min_year} ${car}` : i18n.t('fm.yearRange', { a: p.min_year, b: p.max_year, car });
  }
  if (p.min_year) return i18n.t('fm.orNewer', { y: p.min_year, car });
  if (p.max_year) return i18n.t('fm.orOlder', { y: p.max_year, car });
  return car;
}

export const postBudget = (p) =>
  Number(p.max_budget) > 0 ? i18n.t('fm.budgetUpTo', { n: Number(p.max_budget).toLocaleString('en-MY') }) : i18n.t('fm.budgetOpen');

export const postPlace = (p) => p.state || i18n.t('fm.anywhere');

export function postAge(iso) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days < 1) return i18n.t('fm.today');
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
  'invalid_message', 'post_full', 'daily_limit', 'consent_required'];

export function findMeError(err) {
  const msg = String(err?.message || err || '');
  const code = ERROR_CODES.find((k) => msg.includes(k));
  return code ? i18n.t(`fm.err.${code}`, { n: code === 'note_too_long' ? NOTE_MAX : MAX_SELLERS_PER_POST }) : i18n.t('fm.err.generic');
}
