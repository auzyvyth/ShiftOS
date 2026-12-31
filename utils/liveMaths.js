// Live presentation (LivePresenter.jsx) — the numbers and wording that are
// not plain loan maths. The loan maths itself stays in financing.js.
//
// Pure: no React, no Supabase (tests/liveMaths.test.mjs).
import { flatToEir, monthlyPayment, principalForPayment, MAX_TENURE_YEARS } from './financing.js';
// "Take-home pay needed" rule: the instalment as a share of net monthly pay.
// It is a rule of thumb shown WITH its rule, never an approval — the bank
// decides on its own debt-service test (owner's call, 2026-10-03).
export const SALARY_SHARE = 0.35;
// Net pay at which `monthly` is SALARY_SHARE of it, rounded UP to RM100 so the
// guide never sounds more precise (or more lenient) than it is.
export function salaryGuide(monthly) {
    const m = Number(monthly);
    if (!Number.isFinite(m) || m <= 0)
        return null;
    // Round to sen first: 700 / 0.35 is 2000.0000000000002 in floating point.
    const net = Math.round((m / SALARY_SHARE) * 100) / 100;
    return Math.ceil(net / 100) * 100;
}
// Salesmen read promo rates off brochures, and those are FLAT. A flat rate
// fed into the reducing-balance formula understates the instalment, so a flat
// number is converted per tenure (the same flat rate is a different EIR at 5
// and at 9 years).
export function eirForTenure(rate, basis, years) {
    const r = Math.max(0, Number(rate) || 0);
    return basis === 'flat' ? flatToEir(r, years * 12) : r;
}
// Budget mode, the reverse question ("gaji RM3,500, boleh ambil kereta apa?"):
// the same 35% rule run backwards. Rounded DOWN to the ringgit so the budget
// never reads more generous than the rule.
// `commitments` = what the viewer already pays a month (PTPTN, personal loan,
// card). It comes off the same 35% (owner, 2026-10-24: DSR in Budget), so the
// app still has ONE comfort rule: with no commitments it is exactly the Cars
// screen's salary guide. 0 = commitments already use the whole 35%.
export function maxMonthlyFromPay(net, commitments = 0) {
    const n = Number(net);
    if (!Number.isFinite(n) || n <= 0)
        return null;
    const c = Math.max(0, Number(commitments) || 0);
    return Math.max(0, Math.floor(Math.round((n * SALARY_SHARE - c) * 100) / 100));
}
// Debt service ratio: everything the viewer would pay a month, this car
// included, over take-home pay. Bands (Budget tab, pay mode):
//   comfortable  <= SALARY_SHARE (35%), the same rule as above
//   tight        <= DSR_TIGHT (60%)
//   heavy        above it
// Bank Negara sets no DSR cap; each bank sets its own, and most sit around
// 60-70% of net pay (checked 2026-10-24: CIMB, RinggitPlus, StashAway guides).
// So above 60% is where approvals start to fail, never a promise below it.
export const DSR_TIGHT = 0.6;
export function dsrOf(monthly, commitments, net) {
    const n = Number(net);
    if (!Number.isFinite(n) || n <= 0)
        return null;
    return ((Number(monthly) || 0) + Math.max(0, Number(commitments) || 0)) / n;
}
// The near-budget line in pay mode: the instalment that takes the DSR to 60%.
export function tightCapFromPay(net, commitments = 0) {
    const n = Number(net);
    if (!Number.isFinite(n) || n <= 0)
        return null;
    return Math.max(0, n * DSR_TIGHT - Math.max(0, Number(commitments) || 0));
}
// The dearest car price a monthly buys: the loan it repays plus the deposit.
// Rounded DOWN to RM10, never more generous than the instalment.
export function priceForMonthly({ monthly, eir, years, deposit = 0 }) {
    const loan = principalForPayment(monthly, eir, years * 12);
    if (!(loan > 0))
        return null;
    return Math.floor((loan + Math.max(0, Number(deposit) || 0)) / 10) * 10;
}
// Which of the seller's cars fit a monthly budget, with one deposit (RM) and
// one tenure for all of them. Same formula and rate as the table, so tapping a
// result opens a card that shows the same number.
//   fits:  within budget, dearest first (the most car for the money)
//   above: up to two just over it (within ABOVE_MARGIN), cheapest monthly
//          first ("add a bit more deposit and #5 is yours"). A car at three
//          times the budget is not "just above", it is noise.
// n is the presenter's #number (index + 1). Unpriced cars and cars the deposit
// already covers are left out: neither is a financing question.
export const ABOVE_MARGIN = 0.25;
// Banks lend on a used car only until it is about 15 years old at the end of
// the loan (BSN states it outright; other banks cut tenure by car age the same
// way). A 9-year row on a 2014 car is a monthly no bank will give, so the
// presenter only offers tenures that fit. New cars are not capped.
// Bank policy, not law: the note on screen says "usually".
export const MAX_CAR_AGE_AT_END = 15;
export function maxTenureYears(car, nowYear = new Date().getFullYear()) {
    const y = Number(car?.year);
    if (car?.condition === 'new' || !Number.isFinite(y) || y < 1950)
        return MAX_TENURE_YEARS;
    return Math.max(0, Math.min(MAX_TENURE_YEARS, MAX_CAR_AGE_AT_END - Math.max(0, nowYear - y)));
}
// The tenures to offer for a car: the standard ones that fit its age, or its
// own shorter limit when none of them do. [] = too old for a bank loan.
export function tenuresFor(standard, car, nowYear) {
    const max = maxTenureYears(car, nowYear);
    const ok = standard.filter((y) => y <= max);
    return ok.length ? ok : (max >= 1 ? [max] : []);
}
// Deposit needed to bring the instalment down to `cap` ("nak bayar RM1,000
// sebulan, deposit berapa?"). Rounded UP to RM100 so the monthly it gives is
// never above the target. 0 = no deposit needed.
export function depositToFit({ price, extra = 0, cap, eir, years }) {
    const total = (Number(price) || 0) + (Number(extra) || 0);
    const c = Number(cap);
    if (total <= 0 || !Number.isFinite(c) || c <= 0)
        return null;
    const need = total - principalForPayment(c, eir, years * 12);
    return need <= 0 ? 0 : Math.min(total, Math.ceil(need / 100) * 100);
}
// A typed rate that is probably a mistake. 'looksFlat': under 4% "EIR" is a
// brochure flat rate typed on the wrong switch, which understates every
// monthly ~9% in the buyer's favour (HP-EIR). 'aboveCap': over the Hire-
// Purchase Act cap (17% EIR up to 5 years, 16% over 5; TODO.md HP-EIR).
export const LOOKS_FLAT_BELOW = 4;
export const eirCap = (years) => (years <= 5 ? 17 : 16);
// The rate box stops at the legal ceiling (owner, 2026-10-22): nothing above
// 17% EIR can be a real HP loan, so a bigger number is a typo (65 for 6.5)
// that would put a scary monthly on stream. A flat rate is always lower than
// its EIR, so the same ceiling holds for a flat input. Partial input ("6.")
// passes through untouched so typing a decimal still works.
export const RATE_MAX = 17;
export const clampRateInput = (v) => (v !== '' && Number(v) > RATE_MAX ? String(RATE_MAX) : v);
export function rateWarning(rate, basis, years) {
    const r = Number(rate) || 0;
    if (r <= 0)
        return null;
    if (basis !== 'flat' && r < LOOKS_FLAT_BELOW)
        return 'looksFlat';
    if (eirForTenure(r, basis, years) > eirCap(years))
        return 'aboveCap';
    return null;
}
// What the buyer actually pays for the car: asking price minus the rebate the
// seller typed for it on this live. A rebate is money off the price, nothing
// else: never a deposit, never shown as a crossed-out "was" price.
//   rebates: { [listingId]: number | string } — presenter state, never saved
// Keyed by rebateKey: the listing, and on a new-car model card the VARIANT too
// ("<listing>:<variantId>"). Perodua's rebate differs per variant (a Perodua
// advisor told the owner, 2026-11-11), so each variant carries its own; the
// old one-box-per-card rule (2026-10-22) is gone.
export const rebateKey = (car) => (car?._variantId ? `${car.id}:${car._variantId}` : car?.id);
// A rebate this big is probably a typo (RM73,400 off a RM73,400 car blanked a
// live, 2026-11-15), but a dealership may run a real crazy deal, so it is never
// refused: the presenter asks "keep it?" first. Share of the price.
export const REBATE_ASK_SHARE = 0.2;
export const rebateNeedsAsk = (price, rebate) => {
    const p = Number(price) || 0;
    const r = Number(rebate) || 0;
    return p > 0 && r > p * REBATE_ASK_SHARE;
};
export function netPrice(car, rebates) {
    const price = Number(car?.selling_price) || 0;
    const rebate = Math.min(price, Math.max(0, Number(rebates?.[rebateKey(car)]) || 0));
    return { price, rebate, net: price - rebate };
}
// extraFor(car, price): anything financed on top of the price, i.e. the
// insurance the Cars screen adds, so a car opened from here shows the same
// monthly. Deposit is never charged against it.
// The name a viewer hears: year, brand, model AND variant. "2022 Lexus IS"
// is three different cars at three prices; the variant is the detail that
// tells them which one this is (owner, 2026-10-21).
// New Proton and Perodua cars start on their own rate (owner, 2026-10-22: 4.8%
// EIR is what their loans usually run at). Used Protons and every other car
// keep the standard rate: a used Saga at 4.8% would quote a monthly lower than
// banks give. The seller can change both in Adjust.
// The rule itself lives in financing.js (defaultEir, RATE-ONE); re-exported here for the screens that import it from here.
export { LOCAL_BRANDS, LOCAL_NEW_EIR, isLocalNew } from './financing.js';
export const carLabel = (c) => [c?.year, c?.brand, c?.model, c?.variant].filter(Boolean).join(' ');
// A new-car model card can arrive here once per variant (the presenter expands
// it, each copy carrying `_n`, the card's #N). One car keeps ONE row per list:
// the dearest variant that fits, and under "just above" only a car with no
// variant that fits, at its cheapest, so one model never fills both slots.
// yearsFor(car): the car's own tenure limit (tenuresFor); a car is priced at
// the budget's tenure or its limit, whichever is shorter, and the row says so.
// Rows under "just above" carry topUp: the extra deposit that makes them fit.
// A model card's row also carries `options`: every priced variant, cheapest
// first, each with `fits`, so the Budget row can show which variants this
// budget buys and let the seller switch between them (owner, 2026-10-22).
// rateOf(car) -> { rate, basis }: the car's own rate (isLocalNew), else rate/basis.
// depositFor(car, price) -> RM: a deposit per car (the Premium page's budget
// finder takes a %, so each car's deposit differs). Absent = `deposit` for all.
// The one pricing loop behind budgetMatches AND budgetAll, so the Budget list
// and the All cars grid can never quote two different monthlies for one car.
// Each row: the car at its tenure, its monthly, and the extra deposit that
// would bring it under `cap` (topUp, RM100 steps; 0 when it already fits).
// tenureOptions (e.g. [5, 7, 9]): a row that misses the cap also says the
// shortest LONGER tenure that fits it (fitYears), within the car's own limit,
// so the screen can say "fits at 9 years" before asking for more deposit.
// maxYearsFor(car): the longest tenure a bank gives that car (yearsFor may
// already be cut to the budget's tenure); absent = yearsFor, else no limit.
function priceBudgetRows(listings, cap, { deposit = 0, depositFor, years, rate, basis, rebates, extraFor, yearsFor, rateOf, tenureOptions, maxYearsFor }) {
    const fixedDown = Math.max(0, Number(deposit) || 0);
    const rows = [];
    (listings || []).forEach((car, i) => {
        const { net: price } = netPrice(car, rebates);
        const down = depositFor ? Math.max(0, Number(depositFor(car, price)) || 0) : fixedDown;
        if (price <= 0 || down >= price)
            return;
        const extra = Math.max(0, Number(extraFor?.(car, price)) || 0);
        const limit = yearsFor ? yearsFor(car) : years;
        const y = Math.min(years, limit || 0);
        if (y < 1)
            return;
        const r = rateOf ? rateOf(car) : { rate, basis };
        const eir = eirForTenure(r.rate, r.basis, y);
        const monthly = monthlyPayment(price + extra - down, eir, y * 12);
        const fits = monthly <= cap;
        let topUp = 0;
        let fitYears = null;
        if (!fits) {
            const need = depositToFit({ price, extra, cap, eir, years: y });
            // Rounded UP to RM100 again: `need` is, but a % deposit (RM8,980) is not.
            topUp = need == null ? null : Math.max(0, Math.ceil((need - down) / 100) * 100);
            const maxY = maxYearsFor ? maxYearsFor(car) : (yearsFor ? limit : Infinity);
            fitYears = [...(tenureOptions || [])].sort((a, b) => a - b).find((ty) => ty > y && ty <= (maxY || 0)
                && monthlyPayment(price + extra - down, eirForTenure(r.rate, r.basis, ty), ty * 12) <= cap) ?? null;
        }
        rows.push({ n: car._n ?? i + 1, car, price, monthly, years: y, fits, topUp, fitYears });
    });
    return rows;
}
// Where "just above" ends: opts.nearCap when the caller has one (pay mode:
// the instalment at a 60% DSR), else ABOVE_MARGIN over the budget.
// A zero budget still has answers in pay mode: commitments that already use
// the whole 35% leave nothing comfortable, but the tight and heavy cars still
// need a verdict on screen.
const hasBudget = (cap, opts) => Number.isFinite(cap) && (cap > 0 || (cap === 0 && Number(opts?.nearCap) > 0));
const nearLine = (cap, opts) => {
    const n = Number(opts?.nearCap);
    return Number.isFinite(n) && n > 0 ? Math.max(n, cap) : cap * (1 + ABOVE_MARGIN);
};
export function budgetMatches(listings, opts) {
    const cap = Number(opts?.maxMonthly);
    if (!hasBudget(cap, opts))
        return { fits: [], above: [] };
    const fits = [];
    const above = [];
    const byN = new Map();
    const nearCap = nearLine(cap, opts);
    for (const { fits: ok, topUp, fitYears, ...row } of priceBudgetRows(listings, cap, opts)) {
        if (row.car._variantId) {
            if (!byN.has(row.n))
                byN.set(row.n, []);
            byN.get(row.n).push({ ...row, fits: ok });
        }
        if (ok)
            fits.push(row);
        else if (row.monthly <= nearCap)
            above.push({ ...row, topUp, fitYears });
    }
    fits.sort((a, b) => b.price - a.price);
    above.sort((a, b) => a.monthly - b.monthly);
    const once = (rows, skip = new Set()) => rows.filter((r) => !skip.has(r.n) && (skip.add(r.n), true));
    const fitOnce = once(fits);
    const withOptions = (r) => {
        const vs = byN.get(r.n);
        return vs && vs.length > 1 ? { ...r, options: [...vs].sort((a, b) => a.price - b.price) } : r;
    };
    return {
        fits: fitOnce.map(withOptions),
        above: once(above, new Set(fitOnce.map((r) => r.n))).slice(0, 2).map(withOptions),
    };
}
// Every car once, for the Budget tab's "All cars" grid (owner, 2026-10-24: a
// Proton advisor wanted every model on screen with a verdict, the way a rival
// tool shows it). Same rows as budgetMatches, so the grid and the list agree.
//   status 'fit':  within budget; a model card shows its dearest variant that fits
//   status 'near': within ABOVE_MARGIN; topUp = the extra deposit that fits it
//   status 'over': further out; never given a deposit figure (noise on camera)
// A car with no row (no price, too old for a loan, deposit covers it) is left
// out, same as the list. Order: fits dearest first, then near and over by
// monthly, cheapest first, so the screen reads best answer to worst.
export const BUDGET_STATUS = ['fit', 'near', 'over'];
export function budgetAll(listings, opts) {
    const cap = Number(opts?.maxMonthly);
    if (!hasBudget(cap, opts))
        return [];
    const best = new Map();
    const nearCap = nearLine(cap, opts);
    for (const row of priceBudgetRows(listings, cap, opts)) {
        const status = row.fits ? 'fit' : (row.monthly <= nearCap ? 'near' : 'over');
        const cur = best.get(row.n);
        const rank = BUDGET_STATUS.indexOf(status);
        const better = !cur || rank < cur.rank
            || (rank === cur.rank && (status === 'fit' ? row.price > cur.price : row.monthly < cur.monthly));
        if (better) {
            best.set(row.n, {
                n: row.n, car: row.car, price: row.price, monthly: row.monthly, years: row.years,
                status, rank, topUp: status === 'near' ? row.topUp : null,
                fitYears: status === 'fit' ? null : row.fitYears,
            });
        }
    }
    return [...best.values()]
        .sort((a, b) => a.rank - b.rank || (a.status === 'fit' ? b.price - a.price : a.monthly - b.monthly));
}
// Budget > Viewer view (REVEAL-1, owner 2026-10-30: "Gaji korang berapa? Dapat
// kereta apa?"): the same budgetAll rows, told as one answer. No maths of its own.
//   best:   the dearest comfortable car (budgetAll lists fits dearest first)
//   next:   the cheapest tight / just-above car, with what would make it fit
//   ladder: up to `max` cars by price, a window that keeps best and next in view
// A row's verdict never changes here, so the reveal and the List view agree.
export const LADDER_MAX = 10;
export function revealPick(rows, max = LADDER_MAX) {
    const all = Array.isArray(rows) ? rows : [];
    const best = all.find((r) => r.status === 'fit') || null;
    const next = all.find((r) => r.status === 'near') || null;
    const byPrice = [...all].sort((a, b) => a.price - b.price || a.n - b.n);
    const anchor = best || next;
    let start = 0;
    if (anchor && byPrice.length > max) {
        const at = byPrice.indexOf(anchor);
        // Most of the window below the answer (what they can have), a few above it.
        start = Math.min(Math.max(0, at - Math.ceil(max * 0.6)), byPrice.length - max);
    }
    const ladder = byPrice.slice(start, start + max).map((r) => ({ ...r, best: r === best }));
    return { best, next, ladder };
}
// A viewer's handle as the seller typed it from the comments: one "@", no
// spaces, short enough for one line on camera. Empty in, empty out.
export const HANDLE_MAX = 24;
export function viewerHandle(text) {
    const s = String(text ?? '').replace(/\s+/g, '').replace(/^@+/, '').slice(0, HANDLE_MAX - 1);
    return s ? `@${s}` : '';
}
// Saved rebates (every car, liveCopy.js) last until the month ends, Malaysia
// time: promos run by the month, and a rebate that quietly outlived its promo
// would put a wrong price on stream.
export const myMonth = (d = new Date()) => new Date(new Date(d).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 7);
// The last day of a 'YYYY-MM' month, as a UTC date (format it with timeZone UTC).
export function monthEnd(month) {
    const [y, m] = String(month).split('-').map(Number);
    return new Date(Date.UTC(y, m, 0));
}
// Saved rebates now last until the seller changes them (owner, 2026-11-11: "it
// should save each input until changed"); the month-end wipe is gone. Keys are
// "<listing>" or "<listing>:<variantId>"; only positive amounts are kept.
export function savedRebates(saved) {
    if (!saved || typeof saved.rebates !== 'object' || !saved.rebates)
        return {};
    const out = {};
    for (const [id, v] of Object.entries(saved.rebates)) {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0)
            out[id] = String(n);
    }
    return out;
}
export const fmtRate = (n) => {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return String(v);
};
// The after-live summary, from the seller's own analytics rows in the live
// window. Counts only — the report can still be on screen during a stream, so
// it never names a buyer.
//   events: [{ event_type, session_id, car_id }]
//   listings: the presenter's array (#N = index + 1)
export function liveReport({ events, newLeads, listings, startedAt, endedAt }) {
    const rows = Array.isArray(events) ? events : [];
    const sessions = new Set();
    // Visitors who came through a TikTok / Instagram in-app browser: in practice
    // the bio link, the one way a live viewer can reach the page (BIOLINK-1).
    const bioSessions = new Set();
    let carTaps = 0;
    let whatsappTaps = 0;
    const tapsByCar = new Map();
    for (const e of rows) {
        if (e.event_type === 'minipage_view') {
            if (e.session_id)
                sessions.add(e.session_id);
            const ch = e.metadata && e.metadata.channel;
            if (e.session_id && (ch === 'tiktok' || ch === 'instagram'))
                bioSessions.add(e.session_id);
        }
        else if (e.event_type === 'minipage_card_click') {
            carTaps += 1;
            if (e.car_id)
                tapsByCar.set(e.car_id, (tapsByCar.get(e.car_id) || 0) + 1);
        }
        else if (e.event_type === 'whatsapp_click') {
            whatsappTaps += 1;
        }
    }
    let topCar = null;
    for (const [carId, taps] of tapsByCar) {
        const idx = (listings || []).findIndex((c) => c.id === carId);
        if (idx < 0)
            continue;
        if (!topCar || taps > topCar.taps) {
            const c = listings[idx];
            topCar = { n: idx + 1, name: carLabel(c), taps };
        }
    }
    const minutes = Math.max(0, Math.round((new Date(endedAt) - new Date(startedAt)) / 60000));
    return {
        minutes,
        visitors: sessions.size,
        fromBio: bioSessions.size,
        carTaps,
        whatsappTaps,
        newLeads: Number.isFinite(newLeads) ? newLeads : null,
        topCar: topCar && topCar.taps >= 2 ? topCar : null,
    };
}
// IDEA-62 (owner, 2026-12-11): the car the live was really about. Ranked by
// time ON SCREEN (the seller's own choice, so the report says "most shown",
// never "most wanted"), then the real buyer signal from the same window: page
// taps and WhatsApp taps on that car (by car_id), plus the variant / colour
// chips tapped while it was up. Counts only, never a viewer name.
// screenMs: Map|object car id -> ms on screen. picks: Map|object car id ->
// { variants, colours }. Needs a minute on screen, or there is no focus.
export const FOCUS_MIN_MS = 60 * 1000;
const entriesOf = (m) => (m instanceof Map ? [...m.entries()] : Object.entries(m || {}));
export function liveFocus({ screenMs, picks, events, listings }) {
    const list = listings || [];
    let best = null;
    for (const [id, ms] of entriesOf(screenMs)) {
        const n = list.findIndex((c) => c.id === id);
        if (n < 0 || !(ms >= FOCUS_MIN_MS))
            continue;
        if (!best || ms > best.ms)
            best = { id, ms, n: n + 1 };
    }
    if (!best)
        return null;
    const car = list[best.n - 1];
    const pk = (picks instanceof Map ? picks.get(best.id) : (picks || {})[best.id]) || {};
    let pageTaps = 0;
    let waTaps = 0;
    for (const e of Array.isArray(events) ? events : []) {
        if (e.car_id !== best.id)
            continue;
        if (e.event_type === 'minipage_card_click')
            pageTaps += 1;
        else if (e.event_type === 'whatsapp_click')
            waTaps += 1;
    }
    return {
        id: best.id,
        n: best.n,
        slug: car.slug || null,
        name: carLabel(car),
        minutes: Math.max(1, Math.round(best.ms / 60000)),
        variantPicks: pk.variants || 0,
        colourPicks: pk.colours || 0,
        pageTaps,
        waTaps,
    };
}
// The one next step offered for that car: a tool the seller has not used yet
// beats sharing. 'poster' = no loan poster made this month and the seller has
// a panel that can open one; else 'share' (copy the car's link to post).
export function focusNextStep({ postersThisMonth, canPoster }) {
    return canPoster && postersThisMonth === 0 ? 'poster' : 'share';
}
// Variant chips on camera: drop the words every variant starts with ("1.3"
// on every Saga), so four chips fit one row on a phone. The full name stays
// in the title and everywhere else (carLabel). Never empties a name.
export function shortVariantNames(names) {
    const parts = (names || []).map((n) => String(n || '').trim().split(/\s+/));
    let k = 0;
    while (parts.length > 1 && parts.every((p) => p.length > k + 1 && p[k] === parts[0][k]))
        k += 1;
    return parts.map((p) => p.slice(k).join(' '));
}
// What a new-car variant has that the next cheaper one does not (owner,
// 2026-10-24: live hosts sell on "AV dapat 360 camera"). Read off
// new_car_models.specs (safety, then features). ADDITIONS ONLY: the spec
// sheets leave things out (one lists cruise control on Lite but not on
// Prime), so "loses X" would put a false claim on camera. The cheapest
// variant has nothing below it and gets its headline items instead.
// Returns { over: <cheaper variant's name> | null, seats: <n if it differs> | null,
// items: [short labels] }. Seats are apart: fewer seats is not a "+".
const specLabel = (s) => String(s || '')
    .replace(/\s*\([^)]*\)/g, '')
    .split(',')[0]
    .replace(/(\d+)-degree/i, '$1')
    .trim();
const specKey = (s) => specLabel(s).toLowerCase();
const specList = (v) => [...(v?.specs?.safety || []), ...(v?.specs?.features || [])];
export function variantExtras(variants, current, max = 4) {
    const list = (variants || []).filter((v) => v && v.price != null)
        .slice().sort((a, b) => Number(a.price) - Number(b.price));
    const i = list.findIndex((v) => v.model_id === current?.model_id);
    if (i < 0 || !current?.specs)
        return { over: null, seats: null, items: [] };
    const mine = specList(current);
    if (i === 0) {
        const items = [];
        if (current.specs.airbags)
            items.push(`${current.specs.airbags} airbags`);
        const cam = mine.find((s) => /camera/i.test(s));
        if (cam)
            items.push(specLabel(cam));
        const screen = mine.find((s) => /inch.*(screen|display)|touchscreen/i.test(s));
        if (screen)
            items.push(specLabel(screen));
        return { over: null, seats: null, items: items.slice(0, max) };
    }
    const below = list[i - 1];
    const had = new Set(specList(below).map(specKey));
    const items = [];
    const seen = new Set();
    for (const s of mine) {
        const k = specKey(s);
        if (!k || had.has(k) || seen.has(k))
            continue;
        seen.add(k);
        items.push(specLabel(s));
    }
    const seats = current.specs.seats && below.specs?.seats && current.specs.seats !== below.specs.seats
        ? current.specs.seats : null;
    return { over: below.variant, seats, items: items.slice(0, seats ? max - 1 : max) };
}
// Car order + brand focus for the Live presenter (LIVE-ORDER / LIVE-FOCUS, owner
// 2026-11-23). "#N" is a car's position in the mini page's list, and the seller
// arranges that list themselves (saved on the account, profiles.car_order), so the
// stream and the page always agree. Brands group by first appearance in that list.
// Hidden brands (the seller's focus, on the device) drop out of Next/Back, the Jump
// list and Budget; the numbers never change.
export const brandName = (c) => String(c?.brand || '').trim() || 'Other';
// Brands in `listings`, saved order first (if any), then first appearance.
export function orderedBrands(listings, saved) {
    const present = [];
    (listings || []).forEach((c) => { const b = brandName(c); if (!present.includes(b))
        present.push(b); });
    const pinned = (Array.isArray(saved) ? saved : []).filter((b) => present.includes(b));
    return [...pinned, ...present.filter((b) => !pinned.includes(b))];
}
// [{ brand, rows: [index in listings] }], each brand's cars keep the list order.
export function brandGroups(listings, saved) {
    return orderedBrands(listings, saved).map((brand) => ({
        brand,
        rows: (listings || []).map((c, i) => (brandName(c) === brand ? i : -1)).filter((i) => i >= 0),
    }));
}
// The order Next / Back walk the cars: brand by brand, hidden brands skipped.
// Never empty while there are cars: if every brand were hidden, all show.
export function walkOrder(listings, hidden = []) {
    const all = brandGroups(listings, []).flatMap((g) => g.rows);
    const shown = all.filter((i) => !hidden.includes(brandName(listings[i])));
    return shown.length ? shown : all;
}
// Move one brand up (-1) or down (+1) in a list of brand names.
export function moveBrand(order, brand, d) {
    const i = order.indexOf(brand);
    const j = i + d;
    if (i < 0 || j < 0 || j >= order.length)
        return order;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
}
// The full id list after moving a whole brand up/down: the cars regroup brand by
// brand, so after any arrange each brand's cars sit together.
export function moveBrandIds(listings, brand, d) {
    const order = moveBrand(orderedBrands(listings, []), brand, d);
    return brandGroups(listings, order).flatMap((g) => g.rows.map((i) => listings[i].id));
}
// The full id list after moving car i up/down WITHIN its brand (brands regrouped
// first). null when it cannot move.
export function moveCarIds(listings, i, d) {
    const ids = brandGroups(listings, []).flatMap((g) => g.rows.map((k) => listings[k].id));
    const at = ids.indexOf(listings[i]?.id);
    const to = at + d;
    if (at < 0 || to < 0 || to >= ids.length)
        return null;
    const byId = new Map(listings.map((c) => [c.id, c]));
    if (brandName(byId.get(ids[to])) !== brandName(listings[i]))
        return null;
    [ids[at], ids[to]] = [ids[to], ids[at]];
    return ids;
}
// Puts a saved id order onto a list of cars: saved ones first in that order, the
// rest (new cars) after, in their own order.
export function applyCarOrder(list, order) {
    if (!Array.isArray(order) || !order.length)
        return list;
    const rank = new Map(order.map((id, k) => [id, k]));
    return [...list].sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9));
}
// The saved order to write after a pin changes: the pinned cars move to the front of it, so the pin
// still shows (the page applies the saved order after the pins). [] = no saved order, nothing to write.
export function pinsFirst(order, pins) {
    if (!Array.isArray(order) || !order.length || !Array.isArray(pins) || !pins.length)
        return [];
    return [...pins, ...order.filter((id) => !pins.includes(id))];
}
// One-brand page links (PAGE-BRAND, owner 2026-11-23): /s/<slug>?brand=proton shows
// only that brand, for a seller who sends Proton buyers a Proton-only page. The key
// is the brand in lower case, words joined by "-" ("Mercedes Benz" -> mercedes-benz).
export const brandKey = (b) => String(b || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// The brand a ?brand= value names among these cars, or null (a wrong or old link
// shows the whole page rather than an empty one).
export function brandFromParam(listings, param) {
    const k = brandKey(param);
    if (!k)
        return null;
    return orderedBrands(listings, []).find((b) => brandKey(b) === k) || null;
}
