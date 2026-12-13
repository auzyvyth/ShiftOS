// WA-LINK-2 (owner, 2026-12-13): every WhatsApp a buyer sends from a seller's page (Lite and
// Premium, /s/<slug>) ends with the same line the car page's does (WA-LINK-1):
// "Found on Drevo: <link>". The link is the car the message is about, else the seller's page,
// so the seller sees the buyer came through Drevo, and WhatsApp shows that page's preview card.
// Always the main domain (never a subdomain or a preview): it is the public address, and where
// sellers are signed in. Pure, no imports beyond site.js, so node tests can load it.
import { SITE_URL } from '../config/site.js';

export const DREVO_LINE = 'Found on Drevo:';

export function withDrevoLink(text, link) {
  const body = String(text || '').trim();
  if (!link) return body;
  return body ? `${body}\n\n${DREVO_LINE} ${link}` : `${DREVO_LINE} ${link}`;
}

// The seller's own page.
export function sellerPageLink(slug) {
  return slug ? `${SITE_URL}/s/${encodeURIComponent(slug)}` : null;
}

// A car on the seller's page. ?ref= keeps the seller on it: a buyer who reopens or forwards
// the link reaches this seller, the same as their shared links.
export function sellerCarLink(car, slug) {
  const key = car?.slug || car?.id;
  if (!key) return sellerPageLink(slug);
  return `${SITE_URL}/showroom/${encodeURIComponent(key)}${slug ? `?ref=${encodeURIComponent(slug)}` : ''}`;
}

// The one message builder for a seller's page: the text, then the line for the car or the page.
export function sellerPageMessage(text, { slug, car } = {}) {
  return withDrevoLink(text, car ? sellerCarLink(car, slug) : sellerPageLink(slug));
}
