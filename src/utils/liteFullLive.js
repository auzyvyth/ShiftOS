// LITE-FULL-LIVE (owner, 2026-12-22, picked "Full Live presenter" for Lite): a Lite salesman gets one Live a
// calendar month (Malaysia time) with the full presenter's Budget tab and its Viewer view. Every other Live stays
// the basic presenter. The DB decides which Live that is (migration 20261227b_lite_full_live.sql, inside
// my_plan_allowances()); this file only reads its answer, so the numbers (1 a month, 3 minute grace) are never
// typed in the app.
//
// Reads the allowance object from usePlanAllowances (src/hooks/usePlanAllowances.js).
// Used by: src/components/live/LivePresenter.jsx (unlocks Budget for that Live, report line),
//          src/pages/SalesmanProfilePage.jsx (the seller-only line beside the Live button).
//
// Before the migration runs the keys are missing: liteFullLiveState returns null and nothing new shows.

// null = not a Lite seller, or the DB does not know the full Live yet (hide everything new).
// Otherwise { limit, used, left, now, graceMin, resetsAt }:
//   now   = the Live being opened (or the one running) may use the full presenter
//   left  = full Lives still to come this month (0 while the month's full Live is running)
export function liteFullLiveState(allowance) {
  if (!allowance || allowance.premium) return null;
  if (allowance.full_live_limit == null || typeof allowance.full_live_now !== 'boolean') return null;
  const limit = Number(allowance.full_live_limit) || 0;
  if (limit <= 0) return null;
  return {
    limit,
    used: Number(allowance.full_lives_used) || 0,
    left: Math.max(0, Number(allowance.full_lives_left) || 0),
    now: allowance.full_live_now === true,
    graceMin: Number(allowance.full_live_grace_min) || 0,
    resetsAt: allowance.resets_at || null,
  };
}

// Should this presenter open with Budget unlocked? Only a Lite seller on their own page (the caller checks that)
// whose allowance says this Live is the month's full one.
export const opensFullLive = (allowance) => liteFullLiveState(allowance)?.now === true;
