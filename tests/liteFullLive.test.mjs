// LITE-FULL-LIVE: the app's reading of my_plan_allowances() (migration 20261227b). The DB decides; this checks
// that the app hides everything new when the keys are missing and reads them right when they are there.
import { liteFullLiveState, opensFullLive } from '../src/utils/liteFullLive.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, '- got', JSON.stringify(got), 'want', JSON.stringify(want)); }
};

const before = { premium: false, quote_limit: 3, quotes_left: 3, resets_at: '2027-01-01T00:00:00+08:00' };
const lite = { ...before, full_live_limit: 1, full_lives_used: 0, full_lives_left: 1, full_live_now: true, full_live_grace_min: 3 };

is('nothing loaded: hidden', liteFullLiveState(null), null);
is('before the migration (no keys): hidden', liteFullLiveState(before), null);
is('before the migration: presenter stays basic', opensFullLive(before), false);
is('Premium: no Lite line', liteFullLiveState({ ...lite, premium: true, full_live_limit: null }), null);
is('dealer (limit null): no Lite line', liteFullLiveState({ ...lite, full_live_limit: null }), null);
is('Lite, not used yet', liteFullLiveState(lite),
  { limit: 1, used: 0, left: 1, now: true, graceMin: 3, resetsAt: '2027-01-01T00:00:00+08:00' });
is('Lite, not used yet: opens full', opensFullLive(lite), true);
is('Lite, inside the full Live: opens full, 0 left',
  [opensFullLive({ ...lite, full_lives_used: 1, full_lives_left: 0 }), liteFullLiveState({ ...lite, full_lives_used: 1, full_lives_left: 0 }).left], [true, 0]);
is('Lite, used up: basic', opensFullLive({ ...lite, full_lives_used: 1, full_lives_left: 0, full_live_now: false }), false);
is('a string "true" is not a yes', opensFullLive({ ...lite, full_live_now: 'true' }), false);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
