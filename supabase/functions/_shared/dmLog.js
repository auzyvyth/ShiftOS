// Proof that the "harga" auto DM went (DM-LOG, 2026-12-30): what Zernio's send log says, cut down
// to what the seller needs. ONE pure file, shared with `npm run test:dmlog`.
//
// How it connects:
//   zernio-seller/dmlog.ts   the `dm_log` action: reads the seller's own automation rows
//                            (seller_comment_automations), Zernio's GET /comment-automations and
//                            GET /comment-automations/{id}/logs, then calls these two.
//   CommentDmCard.jsx        draws the answer. Nothing is stored or written to a log.
// The comment's own words are never passed on: only who, when, which car and how it went.
export const LOG_AUTOMATIONS = 15; // automations whose log is read in one go
export const LOG_ENTRIES = 20;     // lines shown

const count = (v) => Math.max(0, Math.round(Number(v) || 0));

// rows: the seller's automation rows, newest first. stats: Map(automation id -> Zernio's stats).
// Read the logs of those Zernio says have sent or failed; where it gives no counts, the newest.
export function pickAutomations(rows, stats) {
  const used = (rows || []).filter((r) => {
    const s = stats.get(String(r.automation_id));
    if (!s || (s.dmsSent === undefined && s.dmsFailed === undefined)) return true;
    return count(s.dmsSent) + count(s.dmsFailed) > 0;
  });
  return used.slice(0, LOG_AUTOMATIONS);
}

// logs: Map(automation id -> log rows). cars: rows of {id, year, brand, model}.
export function shapeDmLog(rows, stats, logs, cars) {
  const names = new Map((cars || []).map((c) => [c.id, [c.year, c.brand, c.model].filter(Boolean).join(' ')]));
  let sent = 0;
  let failed = 0;
  const entries = [];
  for (const r of rows || []) {
    const s = stats.get(String(r.automation_id));
    const list = logs.get(String(r.automation_id)) || [];
    sent += s?.dmsSent !== undefined ? count(s.dmsSent) : list.filter((l) => l.status === 'sent').length;
    failed += s?.dmsFailed !== undefined ? count(s.dmsFailed) : list.filter((l) => l.status === 'failed').length;
    for (const l of list) {
      entries.push({
        at: l.createdAt || null,
        platform: r.platform,
        car: names.get(r.listing_id) || '',
        name: String(l.commenterUsername || l.commenterName || '').slice(0, 60),
        status: ['sent', 'failed', 'pending', 'skipped', 'gated'].includes(l.status) ? l.status : 'pending',
        reason: l.status === 'failed' ? String(l.error || '').slice(0, 160) : '',
      });
    }
  }
  entries.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { ok: true, sent, failed, entries: entries.slice(0, LOG_ENTRIES) };
}
