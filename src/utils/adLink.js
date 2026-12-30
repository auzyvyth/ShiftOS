// AD-COST: one link per paid ad, so a seller can see what each ad brought.
// Pure functions, no imports (tests/adLink.test.mjs runs them in node).
//   link    <site>/s/<slug>?src=fbads|googleads&ad=<code>
//   landing refTracking.captureRef() remembers <code> for the visit (24h, per tab)
//   event   analytics.trackEvent() stamps it as analytics_events.metadata.ad
//   totals  the DB function get_my_ad_stats() counts people per code
//   spend   the seller types it; table seller_ads (migration 20270114a_seller_ads.sql)
export const AD_PLATFORMS = {
  meta: { src: 'fbads' },
  google: { src: 'googleads' },
};

const MAX_CODE = 40;

// Only a-z, 0-9 and "-" survive, so a code can never carry markup or a second URL.
export function cleanAdCode(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_CODE)
    .replace(/^-+|-+$/g, '');
}

// The ad's name plus four random characters, so two sellers (or two ads with the
// same name) never share a code.
export function makeAdCode(name, random = Math.random) {
  const tail = Array.from({ length: 4 }, () => Math.floor(random() * 36).toString(36)).join('');
  const head = cleanAdCode(name).slice(0, MAX_CODE - 5).replace(/-+$/, '');
  return `${head || 'ad'}-${tail}`;
}

export function adLink(siteUrl, slug, platform, code) {
  const src = (AD_PLATFORMS[platform] || AD_PLATFORMS.meta).src;
  return `${siteUrl}/s/${encodeURIComponent(slug)}?src=${src}&ad=${code}`;
}

// What the seller typed as spend: "RM 1,200.50" is 1200.5. null = not a usable amount.
export function parseSpend(value) {
  const text = String(value ?? '').replace(/rm|[\s,]/gi, '');
  if (text === '') return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const n = Number(text);
  return n <= 10000000 ? n : null;
}

// Ringgit per person who tapped WhatsApp. null when there is nothing to divide.
export function costPerTap(spend, taps) {
  const s = Number(spend) || 0;
  const t = Number(taps) || 0;
  return s > 0 && t > 0 ? s / t : null;
}
