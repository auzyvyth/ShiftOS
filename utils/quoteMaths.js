// Quote tab (QUOTE-1, owner 2026-12-16: "Build the Quote tab").
// An advisor sends a buyer a link with the monthly payment for one car; the buyer opens /q/:token.
// The figures (price, rebate, insurance, deposit, years, rate) are stored in public.quotes and the
// monthly is worked out HERE, the same way Live works it out (LivePresenter monthlyFor):
//   loan = (price - rebate) + insurance - deposit, monthly = monthlyPayment(loan, eirForTenure(rate, basis, years), years * 12)
// so the advisor's screen, the WhatsApp message and the buyer's page all show one number.
//
// Pure: no React, no Supabase (tests/quoteMaths.test.mjs).
import { monthlyPayment } from './financing.js';
import { eirForTenure, salaryGuide } from './liveMaths.js';
// Migration 20261216c_quotes.sql was APPLIED 2026-12-17, so the Quote tab is on.
// Set false to hide the tab again (create_quote / quote_open stay in the DB).
export const DB_QUOTES = true;
export const QUOTE_DAYS = 30; // a link works for 30 days (quote_open)
export const QUOTE_TENURES = [5, 7, 9]; // Live's tenures (LivePresenter TENURES)
export const QUOTE_DEFAULT_YEARS = 7;
export const QUOTE_DEPOSITS = [0, 10, 20, 30]; // % of the price after rebate, like Live's deposit rows
export const QUOTE_DEFAULT_DEPOSIT = 10;
export const QUOTE_LABEL_MAX = 40; // the advisor's own note on who it is for (never shown to the buyer)
export const QUOTE_INS_MAX = 100000;
export const QUOTE_RATE_MAX = 17;
const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};
// Every figure the quote shows, from its inputs. Rebate never more than the price; deposit never
// more than what is financed. monthly is unrounded (round only for display).
export function quoteFigures({ price, rebate = 0, insurance = 0, deposit = 0, years, rate, basis } = {}) {
    const p = Math.max(0, num(price));
    const rb = Math.min(p, Math.max(0, num(rebate)));
    const net = p - rb;
    const ins = Math.max(0, num(insurance));
    const dep = Math.min(net + ins, Math.max(0, num(deposit)));
    const loan = net + ins - dep;
    const y = Math.max(0, Math.round(num(years)));
    const eir = eirForTenure(num(rate), basis === 'flat' ? 'flat' : 'eir', y);
    const monthly = loan > 0 && y > 0 ? monthlyPayment(loan, eir, y * 12) : 0;
    return { price: p, rebate: rb, net, insurance: ins, deposit: dep, loan, years: y, rate: num(rate), basis: basis === 'flat' ? 'flat' : 'eir', eir, monthly, salary: salaryGuide(monthly) };
}
// A deposit chip: % of the price after rebate, rounded to RM100 like a person would say it.
export const depositFromPct = (pct, net) => Math.round((Math.max(0, num(net)) * Math.max(0, num(pct))) / 100 / 100) * 100;
// What create_quote will refuse, checked first so the advisor sees why (the server checks again).
export function quoteProblem(f) {
    if (!(f?.price > 0))
        return 'noPrice';
    if (!(f.net > 0))
        return 'rebateTooBig';
    if (!(f.rate > 0 && f.rate <= QUOTE_RATE_MAX))
        return 'badRate';
    if (!(f.years >= 1 && f.years <= 9))
        return 'badYears';
    if (f.insurance > QUOTE_INS_MAX)
        return 'badInsurance';
    if (!(f.loan > 0))
        return 'depositTooBig';
    return null;
}
// Where a sent quote stands, for the advisor's list.
//   replied: the buyer tapped WhatsApp or the loan check button on the page
//   opened:  opened, no tap back (the one to chase)
//   sent:    not opened yet
//   expired: older than QUOTE_DAYS (the link no longer opens)
export function quoteStatus(q, now = Date.now()) {
    const made = Date.parse(q?.created_at || '');
    if (Number.isFinite(made) && now - made > QUOTE_DAYS * 86400000)
        return 'expired';
    if (num(q?.wa_taps) + num(q?.loan_taps) > 0)
        return 'replied';
    if (num(q?.opened_count) > 0)
        return 'opened';
    return 'sent';
}
const STATUS_ORDER = { opened: 0, sent: 1, replied: 2, expired: 3 };
const lastMove = (q) => Math.max(Date.parse(q?.last_tap_at || '') || 0, Date.parse(q?.last_opened_at || '') || 0, Date.parse(q?.created_at || '') || 0);
// Opened with no WhatsApp back first (the ones worth a follow-up), then not opened, then replied,
// then expired; newest activity first inside each group.
export function sortQuotes(quotes, now = Date.now()) {
    return [...(quotes || [])].sort((a, b) => (STATUS_ORDER[quoteStatus(a, now)] - STATUS_ORDER[quoteStatus(b, now)]) || (lastMove(b) - lastMove(a)));
}
// How many quotes were opened since the advisor last looked at the tab (the nav badge).
export function newOpens(quotes, seenAt) {
    const s = Date.parse(seenAt || '') || 0;
    return (quotes || []).filter((q) => (Date.parse(q?.last_opened_at || '') || 0) > s).length;
}
export const fmtRM = (n) => `RM ${Math.round(num(n)).toLocaleString('en-MY')}`;
// The WhatsApp message the advisor sends. Malay first; no pronoun for the reader (docs/VOICE.md).
// The link goes on its own line so WhatsApp shows the preview.
export function quoteMessage({ lang = 'ms', car, monthly, years, url, buyer }) {
    const who = String(buyer || '').trim();
    if (lang === 'en') {
        return `Hi${who ? ` ${who}` : ''}, here's the monthly payment for the ${car}: ${fmtRM(monthly)} a month over ${years} years.\n\nThe full working is here:\n${url}`;
    }
    return `Salam${who ? ` ${who}` : ''}, ini anggaran bayaran bulanan untuk ${car}: ${fmtRM(monthly)} sebulan, ${years} tahun.\n\nKiraan penuh di sini:\n${url}`;
}
// Links already sent, kept on THIS device so the advisor can copy one again: the server stores
// only the token's hash, so it cannot give it back. { [quoteId]: token }, newest 200.
export const QUOTE_TOKENS_KEY = 'xd_quote_tokens';
export const QUOTE_SEEN_KEY = 'xd_quote_seen';
export function savedQuoteTokens(uid) {
    try {
        const all = JSON.parse(window.localStorage.getItem(QUOTE_TOKENS_KEY) || 'null');
        const m = all && typeof all === 'object' ? all[uid] : null;
        return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
    }
    catch {
        return {};
    }
}
export function saveQuoteToken(uid, id, token) {
    try {
        const all = JSON.parse(window.localStorage.getItem(QUOTE_TOKENS_KEY) || 'null') || {};
        const mine = { ...(all[uid] || {}), [id]: token };
        const keys = Object.keys(mine);
        if (keys.length > 200)
            for (const k of keys.slice(0, keys.length - 200))
                delete mine[k];
        window.localStorage.setItem(QUOTE_TOKENS_KEY, JSON.stringify({ ...all, [uid]: mine }));
    }
    catch { /* storage blocked: the link still went out on WhatsApp */ }
}
export function quoteSeenAt(uid) {
    try {
        return window.localStorage.getItem(`${QUOTE_SEEN_KEY}:${uid}`) || '';
    }
    catch {
        return '';
    }
}
export function markQuotesSeen(uid, at = new Date().toISOString()) {
    try {
        window.localStorage.setItem(`${QUOTE_SEEN_KEY}:${uid}`, at);
    }
    catch { /* storage blocked */ }
}
