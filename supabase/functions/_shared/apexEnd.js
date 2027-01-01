// What happens to a seller's connected social accounts after Drevo Apex ends (APEX-END, 2027-01-01).
// One pure file (no imports), so the edge function and `npm run test:apexend` share it.
//
// The rule (Terms, section 3A, src/legal/legalDocs.js; change both together):
//   - Apex ended: posting and replies stop at once (context.ts sellerAccess). The accounts stay
//     connected for KEEP_DAYS so the seller can start Apex again; they can disconnect them sooner.
//   - After KEEP_DAYS, or once the Drevo account is deleted, Drevo disconnects them, so Zernio
//     stops billing for them.
// Used by zernio-seller/ended.ts (the seller's status screen and the daily cleanup).

export const KEEP_DAYS = 7;
export const SHOW_DAYS = 30; // how long the "Apex has ended" screen stays once nothing is connected
const DAY = 86400000;

// The seller-facing facts of an ended subscription, or null while it is paid up / never bought.
export function endedView(paidUntil, now) {
  const end = Date.parse(paidUntil || '');
  if (!Number.isFinite(end) || end > now) return null;
  return { ended_at: new Date(end).toISOString(), disconnect_on: new Date(end + KEEP_DAYS * DAY).toISOString() };
}

// Should the daily cleanup disconnect this seller's accounts? 'deleted' | 'ended' | null.
// `person` = the profiles row ({role, deleted_at}) or null when it no longer exists.
// Only positive evidence disconnects: a seller with no subscription record is left alone.
export function disconnectDue(person, paidUntil, now) {
  if (!person || person.deleted_at) return 'deleted';
  if (person.role === 'superadmin') return null;
  const ended = endedView(paidUntil, now);
  return ended && now >= Date.parse(ended.disconnect_on) ? 'ended' : null;
}
