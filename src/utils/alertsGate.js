// ALERTS-GATE (owner, 2026-12-21): the rule for who must turn lead alerts on before the
// seller dashboard opens. Kept apart from components/onboarding/SellerAlertsGate.jsx (which
// reads the database and draws the screen) so it can be tested with plain node
// (tests/alertsGate.test.mjs).

// New signups only: accounts created on or after this moment. Existing sellers are not touched.
// To extend the gate to every seller, move this date back (for example to '2020-01-01').
// On 21 Dec 2026, 20 of 33 onboarded sellers had no push device and would then be gated.
export const GATE_FROM = '2026-12-22T00:00:00+08:00';

// Exactly the seller dashboard routes. Not /salesman-onboarding (it has its own last step),
// not public pages, never the Live presentation page.
export function onSellerDashboard(pathname = '') {
  return pathname === '/salesman' || pathname.startsWith('/salesman/')
    || pathname === '/salesman-lite' || pathname.startsWith('/salesman-lite/')
    || pathname === '/salesman-premium' || pathname.startsWith('/salesman-premium/');
}

// profile: { role, onboarding_complete, created_at }. hasDevice: true / false, or null when
// the device read failed (a failed read is never "no device", so never a gate).
export function needsAlertsGate(profile, hasDevice, gateFrom = GATE_FROM) {
  if (!profile || profile.role !== 'salesman' || !profile.onboarding_complete) return false;
  if (!profile.created_at || new Date(profile.created_at) < new Date(gateFrom)) return false;
  return hasDevice === false;
}
