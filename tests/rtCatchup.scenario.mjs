// RT-CATCHUP scenario: seller's phone hides, the buyer finishes the loan check,
// the live message is LOST (frozen page), seller returns 30s later.
// Expect: the notification reaches the screen once, by catch-up. Then the same
// row arriving live as well must not be handed over a second time.
let listeners = {};
globalThis.document = { visibilityState: 'visible', addEventListener: (ev, fn) => { listeners[ev] = fn; } };
const { liveChannel } = await import('../src/lib/liveChannel.js');
const { installRealtimeIdle } = await import('../src/lib/realtimeIdle.js');

let pass = 0, fail = 0;
const is = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); } };

const notif = { id: 'n1', salesman_id: 'u1', type: 'loan_check_done', ref_id: 'lead1', created_at: null };
let broadcast = null; let connected = true; let connects = 0;
const client = {
  realtime: { getChannels: () => [{}], isConnected: () => connected, connect: () => { connects += 1; connected = true; }, disconnect: () => { connected = false; } },
  channel: () => { const ch = { on: (_t, _f, cb) => { broadcast = cb; return ch; }, subscribe: (cb) => { cb && cb('SUBSCRIBED'); return ch; } }; return ch; },
  removeChannel: () => {},
  from: () => {
    const q = { _f: {}, select() { return q; }, gt(c, v) { q._gt = v; return q; }, order() { return q; }, eq(c, v) { q._f[c] = v; return q; },
      limit() { return q; },
      then(res, rej) { const data = q._gt ? (Date.parse(notif.created_at) > Date.parse(q._gt) ? [notif] : []) : [notif]; return Promise.resolve({ data, error: null }).then(res, rej); } };
    return q;
  },
};
installRealtimeIdle(client);
const got = [];
liveChannel(client, 'premium').on('postgres_changes', { event: 'INSERT', table: 'salesman_notifications', filter: 'salesman_id=eq.u1' }, (p) => got.push(p.new.id)).subscribe();

const realNow = Date.now;
let now = Date.parse('2026-12-12T10:00:00Z');
Date.now = () => now;
document.visibilityState = 'hidden'; listeners.visibilitychange();      // seller looks away
now += 12000; notif.created_at = new Date(now).toISOString();            // buyer submits; live message lost
connected = false;                                                       // the OS closed the socket
now += 18000;                                                            // 30s away in total
document.visibilityState = 'visible'; listeners.visibilitychange();     // seller looks back
Date.now = realNow;
await new Promise((r) => setTimeout(r, 1700));
is('reopened the socket', connects, 1);
is('the loan check notice reached the screen by catch-up', got, ['n1']);
await broadcast({ payload: { op: 'INSERT', id: 'n1', key: 'id', table: 'salesman_notifications' } });
await new Promise((r) => setTimeout(r, 20));
is('the same notice arriving live as well is not shown twice', got, ['n1']);

console.log(`rtCatchup scenario: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
