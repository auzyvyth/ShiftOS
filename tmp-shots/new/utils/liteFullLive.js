// LITE-FULL-LIVE (owner, 2026-12-22, picked "Full Live presenter" for Lite): a Lite salesman gets one Live a
// calendar month (Malaysia time) with the full presenter's Budget tab and its Viewer view. Every other Live stays
// the basic presenter. The DB decides which Live that is (migration 20261227b_lite_full_live.sql, inside
// my_plan_allowances()); this file only reads its answer, so the numbers (1 a month, 3 minute grace) are never
// typed in the app.
//
// Reads the allowance object from usePlanAllowances (src/hooks/usePlanAllowances.js).
// Used by: src/components/live/LivePresenter.jsx (unlocks Budget for that Live, report line),
//          src/pages/SalesmanProfilePage.jsx (the question before the Live, the seller-only line under WhatsApp).
//
// v2 (owner, 2026-12-22 after testing: "always ask first ... under 5 minutes keep it usable"): the seller is
// asked on their page before the Live (full_live_offer), and only a Live they said yes to counts (migration
// 20261227d, claim_full_live). Without the full_live_offer key (the older 20261227b function, or none) this file
// returns null, so nothing full is offered or opened.
// null = not a Lite seller, or the DB does not know the full Live yet (hide everything new).
// Otherwise { limit, used, left, now, graceMin, resetsAt }:
//   now   = the Live being opened (or the one running) may use the full presenter
//   left  = full Lives still to come this month (0 while the month's full Live is running)
export function liteFullLiveState(allowance) {
    if (!allowance || allowance.premium)
        return null;
    if (allowance.full_live_limit == null || typeof allowance.full_live_now !== 'boolean')
        return null;
    if (typeof allowance.full_live_offer !== 'boolean')
        return null; // v2 keys only (20261227d)
    const limit = Number(allowance.full_live_limit) || 0;
    if (limit <= 0)
        return null;
    return {
        limit,
        used: Number(allowance.full_lives_used) || 0,
        left: Math.max(0, Number(allowance.full_lives_left) || 0),
        now: allowance.full_live_now === true,
        offer: allowance.full_live_offer === true, // ask before the next Live
        graceMin: Number(allowance.full_live_grace_min) || 0,
        resetsAt: allowance.resets_at || null,
    };
}
// Is the running (or just ended) Live already marked full? Then a refresh or rejoin opens Budget with no question.
// Only a Lite seller on their own page (the caller checks that).
export const opensFullLive = (allowance) => liteFullLiveState(allowance)?.now === true;
