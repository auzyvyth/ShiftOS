// LIVE-LEADS (owner, 2026-12-20: "Viewer + after-Live list"). A competitor's Live
// calculator has a Leads tab next to its calculator; Drevo's Live threw away the
// viewer names the seller typed. Now one tap on the Live screen saves the viewer
// as a lead with the car and the figures they asked about, and the Live report
// lists the viewers saved, each with a quote link to copy and their lead to open.
//
// Rules:
// - No phone number on Live. A TikTok viewer rarely gives one in the comments, and a
//   number typed on stream can get the live struck (LIVE-1). The seller adds it later
//   in Leads, when the viewer messages.
// - Saved as an ordinary hand-added lead (lead_source 'manual', stage 'new'): no
//   database change. The note starts with the Live line, so the lead panel says where
//   it came from.
// - The list of viewers saved lives in memory for this Live only. The report shows
//   names only after a tap: the screen may still be on stream (LIVE-1 report rule).
// Pure functions only, `npm run test:liveleads`.
import { carLabel } from './liveMaths.js';
const MYT = 8 * 3600 * 1000;
const rm = (n) => `RM ${Math.round(Math.max(0, Number(n) || 0)).toLocaleString('en-MY')}`;
const rateTxt = (r) => String(Math.round((Number(r) || 0) * 100) / 100);
// "20/12/2026", Malaysian date.
export function liveDay(at = new Date()) {
    const d = new Date(new Date(at).getTime() + MYT);
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}
const COPY = {
    en: {
        from: (day) => `From Live ${day}`,
        monthly: (m, dep, y, r, b) => `Monthly ${rm(m)} (deposit ${rm(dep)}, ${y} years, rate ${rateTxt(r)}% ${b === 'flat' ? 'flat' : 'EIR'}).`,
        noLoan: 'No loan needed at this deposit.',
        rebate: (v) => `Rebate ${rm(v)}.`,
        insurance: (v) => `Insurance ${rm(v)} in the loan.`,
        pay: (p, c) => (c > 0 ? `Take-home pay ${rm(p)}, commitments ${rm(c)} a month.` : `Take-home pay ${rm(p)}.`),
    },
    ms: {
        from: (day) => `Dari Live ${day}`,
        monthly: (m, dep, y, r, b) => `Bulanan ${rm(m)} (deposit ${rm(dep)}, ${y} tahun, kadar ${rateTxt(r)}% ${b === 'flat' ? 'flat' : 'EIR'}).`,
        noLoan: 'Tiada pinjaman diperlukan dengan deposit ini.',
        rebate: (v) => `Rebat ${rm(v)}.`,
        insurance: (v) => `Insurans ${rm(v)} dalam pinjaman.`,
        pay: (p, c) => (c > 0 ? `Gaji bersih ${rm(p)}, komitmen ${rm(c)} sebulan.` : `Gaji bersih ${rm(p)}.`),
    },
};
// One saved viewer, as the presenter holds it for this Live.
// { handle, n, car, variantId, monthly, deposit, years, rate, basis, rebate, insurance, pay, commit, at }
export function liveLeadNote(v, lang = 'ms') {
    const c = COPY[lang === 'en' ? 'en' : 'ms'];
    const parts = [`${c.from(liveDay(v.at))}: #${v.n} ${carLabel(v.car)}.`];
    if (Number(v.monthly) > 0)
        parts.push(c.monthly(v.monthly, v.deposit, v.years, v.rate, v.basis));
    else
        parts.push(c.noLoan);
    if (Number(v.rebate) > 0)
        parts.push(c.rebate(v.rebate));
    if (Number(v.insurance) > 0)
        parts.push(c.insurance(v.insurance));
    if (Number(v.pay) > 0)
        parts.push(c.pay(v.pay, Number(v.commit) || 0));
    return parts.join(' ');
}
// The leads row. A model card's lead names its variant (new_car_model_id), like a
// lead made in the panel (LeadVariantPick); a rebate is whole RM and below the price
// (leads_car_rebate_ok), else left off.
export function liveLeadRow(v, { sellerId, dealerId, lang = 'ms' }) {
    const rebate = Math.round(Number(v.rebate) || 0);
    const price = Number(v.car?.selling_price) || 0;
    return {
        salesman_id: sellerId,
        assigned_to: sellerId,
        dealer_id: dealerId ?? null,
        buyer_name: String(v.handle || '').slice(0, 120),
        phone: null,
        car_listing_id: v.car?.id || null,
        ...(v.car?.is_model_card && v.variantId ? { new_car_model_id: v.variantId } : {}),
        car_rebate: rebate > 0 && (price <= 0 || rebate < price) ? rebate : null,
        notes: liveLeadNote(v, lang),
        stage: 'new',
        lead_source: 'manual',
        is_deleted: false,
    };
}
// The same viewer saved twice in one Live is ONE lead: the newer figures replace
// the older ones (the viewer asked again about another car or deposit).
export const sameViewer = (a, b) => !!a && !!b && String(a).toLowerCase() === String(b).toLowerCase();
export function upsertSaved(list, entry) {
    const at = list.findIndex((x) => sameViewer(x.handle, entry.handle));
    if (at < 0)
        return [...list, entry];
    const next = [...list];
    next[at] = { ...list[at], ...entry, id: list[at].id || entry.id };
    return next;
}
// create_quote's arguments for a saved viewer, or null when the figures cannot make
// a quote (no loan, or a car the quote cannot price). Years 1-9, rate above 0 and up
// to 17, deposit below what is financed: the same checks the database makes.
export function quoteArgsFor(v) {
    if (!v?.car?.id || !(Number(v.monthly) > 0))
        return null;
    const years = Number(v.years);
    const rate = Number(v.rate);
    if (!(years >= 1 && years <= 9) || !(rate > 0 && rate <= 17))
        return null;
    return {
        p_listing_id: v.car.id,
        p_variant_id: v.car.is_model_card && v.variantId ? v.variantId : null,
        p_rebate: Math.max(0, Math.round(Number(v.rebate) || 0)),
        p_insurance: Math.max(0, Math.round(Number(v.insurance) || 0)),
        p_deposit: Math.max(0, Math.round(Number(v.deposit) || 0)),
        p_years: years,
        p_rate: Math.round(rate * 100) / 100,
        p_basis: v.basis === 'flat' ? 'flat' : 'eir',
        p_buyer_label: String(v.handle || '').slice(0, 40) || null,
    };
}
// QUOTE-FROM-LEAD (owner, 2026-12-20: "send the quote using the saved info that the live
// presentation already keeps"). The figures a Live save wrote into the lead's note, read
// back: deposit, years, rate + basis, insurance. The car, variant and rebate come from the
// lead's own columns, so a rebate changed in the lead panel wins. Null when the note has no
// Live line (a lead from anywhere else, or a seller who rewrote the note).
const num = (s) => Number(String(s || '').replace(/,/g, '')) || 0;
const LIVE_NOTE = [
    /(?:Monthly|Bulanan) RM ([\d,]+) \(deposit RM ([\d,]+), (\d+) (?:years|tahun), (?:rate|kadar) ([\d.]+)% (flat|EIR)\)/i,
];
const INS_NOTE = /(?:Insurance|Insurans) RM ([\d,]+) (?:in the loan|dalam pinjaman)/i;
export function liveFiguresFromNote(notes) {
    const s = String(notes || '');
    if (!/(?:From|Dari) Live /i.test(s))
        return null;
    const m = LIVE_NOTE.map((re) => s.match(re)).find(Boolean);
    if (!m)
        return null;
    const years = Number(m[3]);
    const rate = Number(m[4]);
    if (!(years >= 1 && years <= 9) || !(rate > 0 && rate <= 17))
        return null;
    const ins = s.match(INS_NOTE);
    return {
        monthly: num(m[1]), deposit: num(m[2]), years, rate,
        basis: m[5].toLowerCase() === 'flat' ? 'flat' : 'eir',
        insurance: ins ? num(ins[1]) : 0,
    };
}
// create_quote's arguments for a lead: its car, variant and rebate, with the Live figures.
export function leadQuoteArgs(lead, figs) {
    if (!lead?.car_listing_id || !figs)
        return null;
    return {
        p_listing_id: lead.car_listing_id,
        p_variant_id: lead.new_car_model_id || null,
        p_rebate: Math.max(0, Math.round(Number(lead.car_rebate) || 0)),
        p_insurance: Math.max(0, Math.round(Number(figs.insurance) || 0)),
        p_deposit: Math.max(0, Math.round(Number(figs.deposit) || 0)),
        p_years: figs.years,
        p_rate: Math.round(figs.rate * 100) / 100,
        p_basis: figs.basis,
        p_buyer_label: String(lead.buyer_name || '').slice(0, 40) || null,
    };
}
