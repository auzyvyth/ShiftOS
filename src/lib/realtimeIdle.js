// IO-6 (2026-10-22): live updates stop on a hidden screen and catch up on return.
//
// While ANY postgres_changes listener is connected, Supabase Realtime polls the
// database for changes nonstop (realtime.list_changes, ~100k calls in 2 days).
// Seller panels stay open all day and night in background tabs, so the poller
// never rests, and on 2026-10-22 the database's disk budget ran out (TODO IO).
//
// So: a client whose tab has been hidden for HIDDEN_MS disconnects its realtime
// socket. On return it reconnects (phoenix rejoins every channel by itself:
// a disconnect errors each channel, and socket.onOpen rejoins errored ones),
// and REPLAYS what it missed: for each postgres_changes listener, the rows of
// its table, under its filter, changed since the disconnect, fed to the SAME
// callback as { eventType: 'INSERT' | 'UPDATE', new: row }. Screens need no
// code of their own, RLS decides what comes back exactly as it does for live
// events, and a seller still gets the "New booking" toast for what arrived.
//
// Missed DELETEs are not replayed (leads are soft-deleted, an UPDATE). Events
// before the disconnect were delivered live, so `since` is the disconnect time.

// RT-CATCHUP (2026-12-12, owner: "the lead card does not update until I refresh"):
// a PHONE freezes a page in the background, so the 2-minute timer above often
// never runs, and the OS may close the socket: what changed while the seller
// looked away was lost until a reload (a buyer finished the loan check, the
// card stayed on "Sent"). Now ANY return after SHORT_AWAY_MS also catches up
// the liveChannel lists, since the moment the page was hidden. A row that came
// live as well is handed over once (`claimInsert`, liveChannel.js).

import { liveBindings, liveTopic, claimInsert } from './liveChannel.js';

const HIDDEN_MS = 2 * 60 * 1000;
export const SHORT_AWAY_MS = 10 * 1000;
const SKEW_MS = 5 * 1000;
const REPLAY_LIMIT = 200;
const REJOIN_WAIT_MS = 1500;
// Tried in order; a table's first existing column is remembered (the tables
// were built in the dashboard, so the repo cannot say which they have).
// Only for a table NOT in KNOWN_TIME_COLUMNS; the probe runs at most once per
// table per session (the answer, even "none", is cached).
const TIME_COLUMNS = ['updated_at', 'last_message_at', 'created_at'];
// Real columns, checked against the live DB 2026-11-09. Probing the wrong
// column logs a Postgres error each time (lead_activities.updated_at,
// dealer_notifications.last_message_at...), so known tables skip the probe.
// A new table with a live listener: add it here.
export const KNOWN_TIME_COLUMNS = {
  appointments: 'updated_at',
  car_listings: 'updated_at',
  chat_messages: 'created_at',
  chat_threads: 'last_message_at',
  dealer_notifications: 'created_at',
  lead_activities: 'created_at',
  leads: 'updated_at',
  loan_checks: 'updated_at',
  profiles: 'created_at',
  salesman_notifications: 'created_at',
  stock_units: 'updated_at',
  whatsapp_enquiries: 'updated_at',
};

// "salesman_id=eq.<uuid>" -> { column, value }. Only `eq` is used in the app;
// anything else returns null and that listener is not replayed.
export function parseFilter(filter) {
  if (!filter) return { column: null, value: null };
  const m = /^([a-z_][a-z0-9_]*)=eq\.(.+)$/i.exec(String(filter));
  return m ? { column: m[1], value: m[2] } : null;
}

// A row created after `since` is an INSERT, anything else an UPDATE; then the
// listener's own event filter decides whether it hears it.
export function replayEvent(row, since, listenFor) {
  const created = row?.created_at ? Date.parse(row.created_at) : NaN;
  const type = Number.isFinite(created) && created >= since ? 'INSERT' : 'UPDATE';
  const ev = String(listenFor || '*').toUpperCase();
  return ev === '*' || ev === type ? type : null;
}

const timeColumnCache = new Map(); // table -> column | null

export async function timeColumnFor(client, table) {
  if (timeColumnCache.has(table)) return timeColumnCache.get(table);
  if (Object.prototype.hasOwnProperty.call(KNOWN_TIME_COLUMNS, table)) {
    timeColumnCache.set(table, KNOWN_TIME_COLUMNS[table]);
    return KNOWN_TIME_COLUMNS[table];
  }
  let found = null;
  for (const col of TIME_COLUMNS) {
    // eslint-disable-next-line no-await-in-loop
    const { error } = await client.from(table).select(col).limit(0);
    if (!error) { found = col; break; }
  }
  timeColumnCache.set(table, found);
  return found;
}

// Test hook.
export function _resetTimeColumnCache() { timeColumnCache.clear(); }

// Catch up after a hide? 'full' = the socket was dropped on purpose (every
// listener replays); 'live' = a shorter look-away (liveChannel lists only:
// their new rows are deduped by claimInsert, legacy postgres_changes ones are not).
export function catchUpKind({ pausedAt, hiddenAt, now }) {
  if (pausedAt != null) return 'full';
  if (hiddenAt != null && now - hiddenAt >= SHORT_AWAY_MS) return 'live';
  return null;
}

async function replayBinding(client, binding, since) {
  const f = binding?.filter || {};
  if (!f.table || (f.schema && f.schema !== 'public')) return;
  const parsed = parseFilter(f.filter);
  if (!parsed) return;
  const col = await timeColumnFor(client, f.table);
  if (!col) return;
  let q = client.from(f.table).select('*').gt(col, new Date(since).toISOString())
    .order(col, { ascending: true }).limit(REPLAY_LIMIT);
  if (parsed.column) q = q.eq(parsed.column, parsed.value);
  const { data, error } = await q;
  if (error || !Array.isArray(data)) return;
  for (const row of data) {
    const eventType = replayEvent(row, since, f.event);
    if (!eventType) continue;
    if (eventType === 'INSERT' && binding.topic && !claimInsert(client, binding.topic, row.id)) continue;
    try {
      binding.callback({
        schema: 'public', table: f.table, commit_timestamp: row[col], eventType,
        new: row, old: { id: row.id }, errors: null,
      });
    } catch (e) { console.error('realtimeIdle replay:', e); }
  }
}

// `since` for plain postgres_changes listeners (null = skip them), `liveSince`
// for liveChannel lists: from the moment the page was HIDDEN, because a frozen
// phone may have lost the socket long before the 2-minute timer ran.
function replayMissed(client, since, liveSince = since) {
  const channels = since == null ? [] : (client.realtime?.getChannels?.() || []);
  channels.forEach((ch) => {
    (ch.bindings?.postgres_changes || []).forEach((b) => { replayBinding(client, b, since); });
  });
  // IO-2: screens on liveChannel listen by Broadcast; their bindings live in
  // its registry, in the same { filter, callback } shape replayBinding reads.
  liveBindings(client).forEach((b) => {
    replayBinding(client, { filter: { schema: 'public', table: b.table, filter: b.filter, event: b.event }, topic: liveTopic(b.table, b.filter), callback: b.callback }, liveSince);
  });
}

const installed = new WeakSet();

// Call once per client (App.jsx: main + public; AdminPage: the console's).
export function installRealtimeIdle(client) {
  if (!client?.realtime || installed.has(client) || typeof document === 'undefined') return;
  installed.add(client);
  let hideTimer = null;
  let pausedAt = null;
  let hiddenAt = null;

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      if (hiddenAt == null) hiddenAt = Date.now();
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        if (!client.realtime.getChannels().length) return;
        pausedAt = Date.now();
        client.realtime.disconnect();
      }, HIDDEN_MS);
      return;
    }
    clearTimeout(hideTimer);
    const kind = catchUpKind({ pausedAt, hiddenAt, now: Date.now() });
    const since = pausedAt != null ? pausedAt - SKEW_MS : null;
    const liveSince = (hiddenAt ?? pausedAt) - SKEW_MS;
    hiddenAt = null;
    pausedAt = null;
    if (!kind) return;
    if (kind === 'live') {
      if (!liveBindings(client).length) return;
      // The phone may have closed the socket while frozen: reopen it now rather
      // than wait on the client's own retry timer.
      if (client.realtime.isConnected && !client.realtime.isConnected()) client.realtime.connect();
      setTimeout(() => replayMissed(client, null, liveSince), REJOIN_WAIT_MS);
      return;
    }
    client.realtime.connect();
    // After the channels have rejoined, so a change made while they were
    // rejoining lands in the replay instead of falling between the two.
    setTimeout(() => replayMissed(client, since, liveSince), REJOIN_WAIT_MS);
  };
  document.addEventListener('visibilitychange', onVisibility);
}
