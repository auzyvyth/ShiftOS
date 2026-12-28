import { detectChannel, ORGANIC_CHANNELS } from './detectChannel';
import { cleanShareTag } from './shareTag';
import { cleanAdCode } from './adLink';

export { cleanShareTag };

export function captureRef() {
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  if (ref) {
    sessionStorage.setItem('ref_slug', ref);
    sessionStorage.setItem('ref_captured_at', Date.now());
  }
  // Share-channel attribution. An explicit ?src= from a tagged share button
  // always wins; otherwise auto-detect the platform from the in-app browser UA
  // (and referrer) so a single untagged link still self-attributes. Anything we
  // can't classify stays unset and is reported as "Direct". Captured on landing
  // so every later in-app event can carry it. Only overwrite a stored channel
  // when we have a fresh, non-null signal — don't clobber it with a blank
  // in-app navigation that carries no UA marker.
  const src = params.get('src') || detectChannel();
  if (src) {
    sessionStorage.setItem('share_src', String(src).slice(0, 24));
    sessionStorage.setItem('share_src_at', Date.now());
  }
  // AD-COST: ?ad=<code> names one paid ad (utils/adLink.js). Kept 24h like ?src=. A later
  // tagged link without ?ad= forgets it; in-app pages with no query leave it alone.
  const ad = cleanAdCode(params.get('ad'));
  if (ad) {
    sessionStorage.setItem('share_ad', ad);
    sessionStorage.setItem('share_ad_at', Date.now());
  } else if (params.get('src')) {
    sessionStorage.removeItem('share_ad');
    sessionStorage.removeItem('share_ad_at');
  }
  // MKT-OVERVIEW (2026-12-21): ?c=<tag> names ONE post (made in Console > Marketplace >
  // Overview > Share links), so each post is counted on its own. Kept 24h like ?src=,
  // stamped on every event as metadata.c by trackEvent, counted by the DB function
  // get_marketplace_overview (tags). Only a-z, 0-9 and "-" survive.
  const tag = cleanShareTag(params.get('c'));
  if (tag) {
    sessionStorage.setItem('share_tag', tag);
    sessionStorage.setItem('share_tag_at', Date.now());
  }
}

// The share tag (?c=) the visitor arrived through (24h window), or null.
export function getShareTag() {
  try {
    const tag = sessionStorage.getItem('share_tag');
    const at = sessionStorage.getItem('share_tag_at');
    if (tag && at && Date.now() - Number(at) < 86400000) return tag;
    sessionStorage.removeItem('share_tag');
    sessionStorage.removeItem('share_tag_at');
  } catch { /* storage blocked */ }
  return null;
}

// The paid ad (?ad=) the visitor arrived through (24h window), or null.
export function getAdCode() {
  try {
    const ad = sessionStorage.getItem('share_ad');
    const at = sessionStorage.getItem('share_ad_at');
    if (ad && at && Date.now() - Number(at) < 86400000) return ad;
    sessionStorage.removeItem('share_ad');
    sessionStorage.removeItem('share_ad_at');
  } catch { /* storage blocked */ }
  return null;
}

// A seller's mini page (/s/<slug>) has the slug in the PATH, not in ?ref=, so
// captureRef() never saw it and every car opened from a mini page lost its
// seller. The mini page stores its own slug here; the resolver
// (resolve_lead_salesman) still checks the slug is a real salesman of the car's dealer.
export function setRef(slug) {
  if (!slug) return;
  try {
    sessionStorage.setItem('ref_slug', String(slug).slice(0, 80));
    sessionStorage.setItem('ref_captured_at', Date.now());
  } catch { /* storage blocked */ }
}

// The share channel the visitor arrived through (24h window), or null.
export function getShareChannel() {
  const src = sessionStorage.getItem('share_src');
  const at = sessionStorage.getItem('share_src_at');
  if (src && at && Date.now() - Number(at) < 86400000) return src;
  sessionStorage.removeItem('share_src');
  sessionStorage.removeItem('share_src_at');
  return null;
}

export function getRef() {
  const ref = sessionStorage.getItem('ref_slug');
  const capturedAt = sessionStorage.getItem('ref_captured_at');
  // Expire after 24 hours
  if (ref && capturedAt && Date.now() - capturedAt < 86400000) return ref;
  sessionStorage.removeItem('ref_slug');
  sessionStorage.removeItem('ref_captured_at');
  return null;
}

export function clearRef() {
  sessionStorage.removeItem('ref_slug');
  sessionStorage.removeItem('ref_captured_at');
}

// TRACK-REAL (2026-12-02): what a store_visit says about where the visitor came
// from. It used to say "organic" for EVERY visit with no seller link, including
// the ~80% we know nothing about. Now: a seller's link, a real organic channel
// (search / AI, ORGANIC_CHANNELS), the named platform, or honestly "unknown".
export function visitSource() {
  if (getRef()) return 'salesman_link';
  const ch = getShareChannel();
  if (!ch) return 'unknown';
  return ORGANIC_CHANNELS.includes(ch) ? 'organic' : ch;
}
