import { NEWS_FUNNELS, NEWS_ORDER, furthestStage, sellerStatus, funnelCounts, countedRows, alertsNote } from '../src/utils/newsFunnel.js';
let pass = 0, fail = 0;
const eq = (name, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : fail++; if (!ok) console.log('FAIL', name, JSON.stringify(a), '!=', JSON.stringify(b)); };
const F = NEWS_FUNNELS.loan_check_link;
const T = '2026-12-13T01:00:00.000Z';

eq('never shown', furthestStage(F, {}), -1);
eq('null log', furthestStage(F, null), -1);
eq('shown only', furthestStage(F, { shown: T }), 0);
eq('tried', furthestStage(F, { shown: T, tried: T }), 1);
eq('real buyer path counts as started', furthestStage(F, { shown: T, real: T }), 1);
eq('real_sent = finished, skipping practice stages', furthestStage(F, { shown: T, real: T, real_sent: T }), 5);
eq('answered = finished', furthestStage(F, { shown: T, tried: T, lead: T, sent: T, opened: T, answered: T }), 5);
eq('a missed stamp in the middle still counts', furthestStage(F, { shown: T, tried: T, sent: T }), 3);

eq('status finished', sellerStatus(F, { log: { answered: T } }).text, 'Finished');
eq('status finished real', sellerStatus(F, { log: { real_sent: T } }).text, 'Finished (sent to a real buyer)');
eq('status skipped', sellerStatus(F, { log: { shown: T, tried: T, skipped: 'send' } }).text, 'Skipped at: Send');
eq('status skipped unknown step', sellerStatus(F, { log: { skipped: 'zzz' } }).text, 'Skipped at: zzz');
eq('status later', sellerStatus(F, { log: { shown: T, later: 2 } }).text, 'Said later 2x');
eq('status not shown', sellerStatus(F, { entitled: true, log: {} }).text, 'Not shown yet');
eq('status seen before tracking', sellerStatus(F, { seen: true, log: {} }).text, 'Done before tracking started');
eq('status not premium', sellerStatus(F, { entitled: false }).text, 'Not on Premium');
eq('status stopped', sellerStatus(F, { log: { shown: T, tried: T, lead: T } }).text, 'Stopped after: Made the practice lead');
eq('finished beats skipped', sellerStatus(F, { log: { answered: T, skipped: 'answer' } }).tone, 'good');

const rows = [
  { log: { shown: T } }, { log: { shown: T } }, { log: { shown: T } },
  { log: { shown: T, tried: T } },
  { log: { shown: T, tried: T, lead: T, sent: T, opened: T, answered: T } },
  { log: {} },
];
const c = funnelCounts(F, rows);
eq('counts', c.map((x) => x.n), [5, 2, 1, 1, 1, 1]);
eq('lost', c.map((x) => x.lost), [0, 3, 1, 0, 0, 0]);
eq('worst = started (3 lost)', c.filter((x) => x.worst).map((x) => x.id), ['started']);
eq('one person lost is never "worst"', funnelCounts(F, [{ log: { shown: T } }, { log: { shown: T, tried: T } }]).some((x) => x.worst), false);
eq('empty', funnelCounts(F, []).map((x) => x.n), [0, 0, 0, 0, 0, 0]);

const all = [{ slug: 'premiummotors' }, { slug: 'AiryMotors' }, { slug: 'hafiz' }];
eq('test accounts out', countedRows(all).map((r) => r.slug), ['hafiz']);
eq('test accounts in', countedRows(all, { includeTest: true }).length, 3);

// Brand deals (owner, 2026-12-16).
const B = NEWS_FUNNELS.brand_deals;
eq('bd: stages', B.stages.map((s) => s.id), ['shown', 'answered', 'posted', 'finished']);
eq('bd: no promo counts as answered', furthestStage(B, { shown: T, no_promo: 1 }), 1);
eq('bd: posted', furthestStage(B, { shown: T, started: T, posted: T, saves: 2 }), 2);
eq('bd: finished', sellerStatus(B, { log: { shown: T, started: T, posted: T, finished: T } }).text, 'Finished');
eq('bd: skipped partway', sellerStatus(B, { log: { shown: T, started: T, skipped: 'model' } }).text, 'Skipped at: Partway through the models (old version)');
eq('bd: later', sellerStatus(B, { log: { shown: T, later: 3 } }).text, 'Said later 3x');
eq('bd: no outcome line', B.outcome, null);
eq('order lists all four', NEWS_ORDER, ['loan_check_link', 'brand_deals', 'profile_fields', 'lead_alerts']);
// LEAD-ALERTS-LOG: a seller who tapped but blocked stops after "tapped"; skipping names the screen.
const LA = NEWS_FUNNELS.lead_alerts;
eq('alerts: tapped then blocked', furthestStage(LA, { shown: 'x', tapped: 'x', result: 'blocked' }), 1);
eq('alerts: allowed is the end', furthestStage(LA, { shown: 'x', tapped: 'x', allowed: 'x' }), 2);
eq('alerts: skipped on iPhone', sellerStatus(LA, { log: { shown: 'x', skipped: 'ios' } }).text, 'Skipped at: iPhone, before adding to Home Screen');
eq('alerts: row note', alertsNote({ device: 'android_chrome', result: 'blocked' }), 'Android Chrome, blocked');
eq('alerts: row note, no result yet', alertsNote({ device: 'threads' }), 'Threads app browser');
eq('every listed funnel exists', NEWS_ORDER.every((k) => !!NEWS_FUNNELS[k]), true);

console.log(`newsFunnel: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
