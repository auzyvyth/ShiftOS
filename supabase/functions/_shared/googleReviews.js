// GOOGLE-REVIEWS (2026-12-23): the rules for turning Zernio's review list into what Drevo stores.
// Pure file (no imports), so zernio-seller/reviews.ts and `npm run test:googlereviews` share it.
//
// Rules: Google reviews only (Meta stopped Page recommendations), every rating is kept (never pick
// the good ones), the words are stored exactly as sent, and a partial read never prints a total.
export const GOOGLE = 'googlebusiness';
export const KEEP = 50; // newest reviews stored per seller

// A link we are willing to put on the public page: https and on Google's own domains.
export function safeGoogleUrl(url) {
  try {
    const u = new URL(String(url || ''));
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    return /(^|\.)(google\.com|google\.com\.my|g\.page|maps\.app\.goo\.gl)$/.test(u.hostname) ? u.href : null;
  } catch { return null; }
}

const when = (x) => (Number.isFinite(Date.parse(x)) ? new Date(x).toISOString() : null);

export function shapeReview(r) {
  const rating = Number(r?.rating);
  const id = String(r?.id || '');
  if (!id || !Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  return {
    external_id: id,
    reviewer_name: String(r?.reviewer?.name || '') || 'Google',
    rating,
    body: r?.text ? String(r.text) : null,
    reply_text: r?.reply?.text ? String(r.reply.text) : null,
    review_url: safeGoogleUrl(r?.reviewUrl),
    reviewed_at: when(r?.created),
  };
}

// Only this account's Google reviews, newest first, one row per review.
export function pickReviews(list, accountId) {
  const seen = new Map();
  for (const r of list || []) {
    if (r?.platform !== GOOGLE || String(r?.accountId || '') !== accountId) continue;
    const row = shapeReview(r);
    if (row) seen.set(row.external_id, row);
  }
  return [...seen.values()]
    .sort((a, b) => String(b.reviewed_at || '').localeCompare(String(a.reviewed_at || '')))
    .slice(0, KEEP);
}

// Zernio answers 200 even when one account could not be read: that must not wipe the stored copy.
export function readFailed(meta, accountId) {
  return [...(meta?.failedAccounts || []), ...(meta?.accountsSkipped || [])]
    .some((a) => String(a?.accountId || '') === accountId);
}

export function summaryOf(summary, meta, accountId) {
  const partial = (meta?.truncatedAccounts || []).some((a) => String(a?.accountId || a) === accountId);
  const total = Number(summary?.totalReviews);
  const average = Number(summary?.averageRating);
  return {
    total: !partial && Number.isInteger(total) && total >= 0 ? total : null,
    average: !partial && average >= 1 && average <= 5 ? average : null,
  };
}
