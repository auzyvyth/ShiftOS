// OFFER-NOTE (owner 2026-12-31: "we keep em, but ... everywhere it appears, we add a precaution text so visitors see
// rebates + free gifts offer may be expired, ask seller for confirmation").
// ONE place for (1) the words and (2) which ended offers stay on public pages. No imports, so api/og.js can use it too.
//
// Connects to:
//  - components/offers/OfferNote.jsx  draws the line (deals pages, home slide, car page, model page, seller page)
//  - utils/pageSite.js                publicPromos / findPublicOffer (the seller's public page)
//  - utils/heroSlides.js liveOnly     the home hero slides
//  - api/og.js buildDealsHtml         the crawler copy of /deals
//  - supabase/migrations/20270121a_offers_grace.sql  get_deals() keeps the SAME rule for /deals, car and model pages
//    (change GRACE_UNTIL / GRACE_LAST_DAY there too).
// The seller's dashboard is NOT touched: there an ended offer stays ended (activePromos / findOffer).
// Only the year-end offers: those ending on GRACE_UNTIL stay public up to and including GRACE_LAST_DAY (Malaysia dates).
export const GRACE_UNTIL = '2026-12-31';
export const GRACE_LAST_DAY = '2027-01-07';
export const hasEnded = (until, today) => !!until && String(until) < today;
export const stillShown = (until, today) => !until || !hasEnded(until, today) || (until === GRACE_UNTIL && today <= GRACE_LAST_DAY);
const MONTHS_MS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function endedDay(until, lang = 'en') {
    const [, m, d] = String(until || '').split('-').map(Number);
    if (!m || !d)
        return '';
    return `${d} ${(String(lang).startsWith('ms') ? MONTHS_MS : MONTHS_EN)[m - 1]}`;
}
// The precaution line. A running offer gets the owner's "may have expired"; an ended one says the day it ended.
// `many` = the line stands over a list of offers.
export function offerNote(until, today, lang = 'en', many = false) {
    const ms = String(lang || '').startsWith('ms');
    if (hasEnded(until, today)) {
        const day = endedDay(until, lang);
        if (ms)
            return `Tawaran ini tamat pada ${day}. Sila sahkan dengan penjual.`;
        return `${many ? 'These offers' : 'This offer'} ended on ${day}. Please confirm with the seller.`;
    }
    return ms ? 'Tawaran rebat dan hadiah percuma mungkin sudah tamat. Sila sahkan dengan penjual.'
        : 'Rebates and free gift offers may have expired. Ask the seller to confirm.';
}
