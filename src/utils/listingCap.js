// How many cars a seller may have live, and whether "Add car" is open (LISTING-RULES, 2026-12-14).
// Mirrors the database exactly: `enforce_listing_cap` (on insert) and `enforce_listing_cap_on_publish`
// (on a status change, migration 20261214a). Change one, change the other, and the test
// (npm run test:listingcap) next to it.
import { PLAN_CONFIG } from "./planConfig.js";

// These do NOT take a place: a sold, archived, hidden (unpublished) or private car.
export const CAP_FREE_STATUSES = ["sold", "archived", "unpublished", "private"];

// A seller on Premium whose payment has lapsed is held to the Lite limit (same rule as the DB).
export function effectiveListingCap(profile, now = Date.now()) {
  if (!profile) return null;
  const plan = profile.plan;
  const lapsed = profile.role === "salesman" && plan === "salesman_full" && !profile.dealer_id
    && !((profile.plan_expires_at && new Date(profile.plan_expires_at).getTime() > now) || profile.payment_status === "received");
  const key = lapsed ? "salesman_lite" : plan;
  const cap = PLAN_CONFIG[key]?.listingCap;
  return cap == null ? null : cap;
}

export function countsTowardCap(car) {
  if (!car || car.new_car_model_id) return false; // new-car price cards never count
  return !CAP_FREE_STATUSES.includes(car.status);
}

// { cap, used, full }. cap null = no limit on this plan.
export function listingCapState(profile, listings, now = Date.now()) {
  const cap = effectiveListingCap(profile, now);
  const used = (listings || []).filter(countsTowardCap).length;
  return { cap, used, full: cap != null && used >= cap };
}
