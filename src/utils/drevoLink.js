// WA-LINK-2 (owner, 2026-12-13): ONE WhatsApp template for every buyer message about a car, in the
// shape sellers already know from the big listing sites:
//
//   Hi Azrul, I am interested in your car listed on drevo.my:
//   2026 Proton Saga 1.5 Standard (RM 38,990)
//   *Listing ID:* 33B9C1D2
//   *Visit Listing:* https://drevo.my/showroom/proton-saga-2026-33b9?ref=azrulcars
//
//   I am looking at 10% deposit over 7 years. Can you tell me more?
//
// The block is the same on every surface (seller page Lite + Premium, car page, marketplace cards,
// new-car model page), so a seller recognises a Drevo lead at a glance; what the buyer picked rides
// below it as `extra`. A message about no car (the page's main WhatsApp, promos, delivery) ends
// with "*Visit Page:* <the seller's page>". Links are always the main domain (never a subdomain or
// a preview): the public address, where sellers are signed in. *x* is bold in WhatsApp.
// Pure, no imports beyond site.js, so node tests can load it.
import { ROOT_DOMAIN, SITE_URL } from '../config/site.js';

const rm = (v) => `RM ${Math.round(Number(v) || 0).toLocaleString('en-MY')}`;

// A short, stable id for the car: the first 8 characters of its id. The car's id is already
// public (it is in its link), so this tells nobody anything new.
export function listingId(car) {
  const hex = String(car?.id || '').replace(/[^0-9a-f]/gi, '');
  return hex.length >= 8 ? hex.slice(0, 8).toUpperCase() : null;
}

// The seller's own page.
export function sellerPageLink(slug) {
  return slug ? `${SITE_URL}/s/${encodeURIComponent(slug)}` : null;
}

// A car's page. ?ref= keeps the seller on it: a buyer who reopens or forwards the link reaches
// this seller, the same as their shared links.
export function sellerCarLink(car, slug) {
  const key = car?.slug || car?.id;
  if (!key) return sellerPageLink(slug);
  return `${SITE_URL}/showroom/${encodeURIComponent(key)}${slug ? `?ref=${encodeURIComponent(slug)}` : ''}`;
}

const hiTo = (to) => {
  const name = String(to || '').trim();
  return name ? `Hi ${name}` : 'Hi';
};

// The car line: year, make, model, variant, colour, then the price in brackets.
//   price      - a number (the variant's when one is picked)
//   priceText  - a ready string instead ("RM 38,990"), or '' when the seller hides the price
//   A model card with no variant named reads "from RM x".
export function listingLine({ car, variant, colour, price, priceText }) {
  const v = variant ?? car?.variant;
  const name = [car?.year, car?.brand, car?.model, v].filter(Boolean).join(' ');
  const amount = Number(price ?? car?.selling_price) || 0;
  const priced = priceText != null
    ? String(priceText).trim()
    : amount ? `${car?.is_model_card && !v ? 'from ' : ''}${rm(amount)}` : '';
  return `${name}${colour ? ` in ${colour}` : ''}${priced ? ` (${priced})` : ''}`;
}

export function listingMessage({ to, from, car, variant, colour, price, priceText, link, extra }) {
  const who = String(from || '').trim();
  const lines = [
    `${hiTo(to)}, ${who ? `this is ${who}. ` : ''}I am interested in your car listed on ${ROOT_DOMAIN}:`,
    listingLine({ car, variant, colour, price, priceText }),
  ];
  const id = listingId(car);
  if (id) lines.push(`*Listing ID:* ${id}`);
  if (link) lines.push(`*Visit Listing:* ${link}`);
  const more = String(extra || '').trim();
  return more ? `${lines.join('\n')}\n\n${more}` : lines.join('\n');
}

// A message about no car: the text, then the seller's page.
export function withPageLink(text, link) {
  const body = String(text || '').trim();
  if (!link) return body;
  return body ? `${body}\n\n*Visit Page:* ${link}` : `*Visit Page:* ${link}`;
}

// The seller page's main WhatsApp (hero, sticky bar).
export function pageHello({ to, slug }) {
  return withPageLink(`${hiTo(to)}, I found your page on ${ROOT_DOMAIN} and would like to know more.`, sellerPageLink(slug));
}

// The ONE builder for a seller's page (SalesmanProfilePage `pageWaUrl`): with a car, the listing
// template with `text` as what the buyer picked; without one, `text` then the page link.
export function sellerPageMessage(text, { to, slug, car, variant, colour, price } = {}) {
  if (!car) return withPageLink(text, sellerPageLink(slug));
  return listingMessage({ to, car, variant, colour, price, link: sellerCarLink(car, slug), extra: text });
}
