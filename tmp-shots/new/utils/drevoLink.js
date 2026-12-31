// WA-LINK-2 (owner, 2026-12-13): ONE WhatsApp template for every buyer message, built to beat the
// big listing sites' "I am interested in your car listed on ...:" block:
//
//   Hi Azrul, is this car still available?          <- the question first: it is what the
//                                                       seller's notification preview shows
//   *2026 Proton Saga 1.5 Standard*                  <- the car, bold
//   RM38,990 · New · Auto                            <- what tells one unit from another
//   https://drevo.my/showroom/proton-saga-2026-33b9?ref=azrulcars
//
//   I'm looking at 10% down over 7 years.            <- what the buyer picked, if anything
//
//   Ref DRV-33B96EC8 · from your Drevo page          <- Drevo's ref + where the lead came from
//
// Every surface builds it here (seller page Lite + Premium, car page, marketplace card, new-car
// page), so a seller recognises a Drevo lead at a glance. The buyer's language: English, or Malay
// where the buyer reads Drevo in Malay (never mixed in one line, docs/VOICE.md). The seller page
// is English-only today, so it always passes 'en'. *x* is bold in WhatsApp. No emoji (VOICE).
// Links are always the main domain: the public address, where sellers are signed in.
// Pure, no imports beyond site.js, so node tests can load it.
import { SITE_URL } from '../config/site.js';
const COPY = {
    en: {
        hi: (to) => (to ? `Hi ${to},` : 'Hi,'),
        me: (who) => `this is ${who}.`,
        ask: {
            available: 'is this car still available?',
            price: "what's your best price, and is it in stock?",
            loan: 'can you help me check a loan for this one?',
            budget: 'could this one fit my budget?',
            live: (n) => `I'm watching your Live. Is #${n} still available?`,
            helper: 'your page picked this one for me. Can you tell me more?',
            page: 'I found your page on Drevo. Can you help me find a car?',
            promo: 'is this promo still on?',
        },
        cond: { new: 'New', recon: 'Recon', used: 'Used' },
        from: 'from',
        ref: 'Ref',
        source: { page: 'from your Drevo page', live: 'from your Live on Drevo', site: 'from drevo.my' },
    },
    // Only what a Malay page sends today (the car page, marketplace cards, new-car page). A context
    // with no Malay line falls back to `available`, never to English mid-message.
    ms: {
        hi: (to) => (to ? `Salam ${to},` : 'Salam,'),
        me: (who) => `saya ${who}.`,
        ask: { available: 'kereta ni masih ada?' },
        cond: { new: 'Baru', recon: 'Rekon', used: 'Terpakai' },
        from: 'dari',
        ref: 'Ruj.',
        source: { page: 'dari laman Drevo', live: 'dari Live Drevo', site: 'dari drevo.my' },
    },
};
const copyFor = (lang) => (String(lang || '').toLowerCase().startsWith('ms') ? COPY.ms : COPY.en);
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
// Money the way people type it on WhatsApp (VOICE: "RM150k, RM35 sebulan"): RM38,990.
export const rmText = (v) => `RM${Math.round(Number(v) || 0).toLocaleString('en-MY')}`;
const kmText = (v) => {
    const n = Math.round(Number(v) || 0);
    if (!n)
        return '';
    return n >= 1000 ? `${Math.round(n / 1000)}k km` : `${n} km`;
};
// Drevo's reference for a car: DRV- and the first 8 characters of its id. The id is already public
// (it is in the car's link), so this tells nobody anything new.
export function listingId(car) {
    const hex = String(car?.id || '').replace(/[^0-9a-f]/gi, '');
    return hex.length >= 8 ? `DRV-${hex.slice(0, 8).toUpperCase()}` : null;
}
// The seller's own page.
export function sellerPageLink(slug) {
    return slug ? `${SITE_URL}/s/${encodeURIComponent(slug)}` : null;
}
// A car's page. ?ref= keeps the seller on it: a buyer who reopens or forwards the link reaches
// this seller, the same as their shared links.
export function sellerCarLink(car, slug) {
    const key = car?.slug || car?.id;
    if (!key)
        return sellerPageLink(slug);
    return `${SITE_URL}/showroom/${encodeURIComponent(key)}${slug ? `?ref=${encodeURIComponent(slug)}` : ''}`;
}
// "Hi Azrul, is this car still available?" / "Hi Azrul, this is Ali. Is this car still available?"
function opener(c, { to, from, ask, n }) {
    const raw = typeof c.ask[ask] === 'function' ? c.ask[ask](n) : c.ask[ask];
    const q = raw || (typeof c.ask.available === 'function' ? c.ask.available(n) : c.ask.available);
    const who = String(from || '').trim();
    return who ? `${c.hi(to)} ${c.me(who)} ${cap(q)}` : `${c.hi(to)} ${q}`;
}
// The car's title (bold in WhatsApp): year, make, model, variant.
export function listingTitle({ car, variant }) {
    const v = variant ?? car?.variant;
    return [car?.year, car?.brand, car?.model, v].filter(Boolean).join(' ');
}
// What tells one unit from another: price, condition, mileage (not on a new car), gearbox, colour.
//   price     - a number (the variant's when one is picked); a model card with no variant named
//               reads "from RMx"
//   hidePrice - the seller hides the price: leave it out, never print a label for it
export function listingFacts({ car, variant, colour, price, hidePrice, lang }) {
    const c = copyFor(lang);
    const v = variant ?? car?.variant;
    const amount = Number(price ?? car?.selling_price) || 0;
    const cond = car?.condition === 'new' ? 'new' : (car?.is_recon || car?.condition === 'recon') ? 'recon' : car?.condition === 'used' ? 'used' : null;
    return [
        !hidePrice && amount ? `${car?.is_model_card && !v ? `${c.from} ` : ''}${rmText(amount)}` : '',
        cond ? c.cond[cond] : '',
        cond && cond !== 'new' ? kmText(car?.mileage) : '',
        String(car?.transmission || '').trim(),
        String(colour || '').trim(),
    ].filter(Boolean).join(' · ');
}
// The last line: Drevo's ref (when there is a car) and where the lead came from.
function signoff(c, car, source) {
    const where = c.source[source] || c.source.site;
    const id = listingId(car);
    return id ? `${c.ref} ${id} · ${where}` : cap(where);
}
//   to     - the seller's first name      from  - the buyer's, only when this device knows it
//   ask    - available | price | loan | budget | live | helper        n - the Live number
//   note   - what the buyer picked (deposit + years, budget...), its own paragraph
//   source - page | live | site            lang  - 'en' | 'ms'
export function listingMessage({ to, from, car, variant, colour, price, hidePrice, link, ask = 'available', n, note, source = 'site', lang = 'en' }) {
    const c = copyFor(lang);
    const card = [`*${listingTitle({ car, variant })}*`, listingFacts({ car, variant, colour, price, hidePrice, lang }), link]
        .filter((x) => x && x !== '**');
    const parts = [opener(c, { to, from, ask, n }), card.join('\n')];
    const more = String(note || '').trim();
    if (more)
        parts.push(more);
    parts.push(signoff(c, car, source));
    return parts.join('\n\n');
}
// A message about no car (the page's main WhatsApp, a promo, delivery): the question, any detail
// lines (the first bold), the seller's page, then where it came from.
export function pageMessage({ to, ask = 'page', text, lines = [], link, source = 'page', lang = 'en' }) {
    const c = copyFor(lang);
    const q = text ? String(text).trim() : (c.ask[ask] || c.ask.page || c.ask.available);
    const body = lines.filter(Boolean).map((l, i) => (i === 0 ? `*${l}*` : l));
    if (link)
        body.push(link);
    const parts = [`${c.hi(to)} ${q}`];
    if (body.length)
        parts.push(body.join('\n'));
    parts.push(cap(c.source[source] || c.source.page));
    return parts.join('\n\n');
}
// The ONE builder for a seller's page (SalesmanProfilePage `pageWaUrl`). With a car: the listing
// template, `note` = what the buyer picked. Without one: the page message.
export function sellerPageMessage(note, { to, slug, car, ask, n, variant, colour, price, lines, source = 'page', lang = 'en' } = {}) {
    if (!car)
        return pageMessage({ to, ask, text: note, lines, link: sellerPageLink(slug), source, lang });
    return listingMessage({ to, car, variant, colour, price, ask, n, note, link: sellerCarLink(car, slug), source, lang });
}
