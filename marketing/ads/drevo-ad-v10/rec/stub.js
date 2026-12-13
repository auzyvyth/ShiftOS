// Recording stub for src/supabaseClient.js: no network. Every query is answered from
// window.__FX ({ rpc: {name: data | {byArg: ...}}, tables: {table: rows} }) and logged to window.__QLOG.
const FX = () => globalThis.__FX || { rpc: {}, tables: {} };
const LOG = (e) => { (globalThis.__QLOG ||= []).push(e); };
const ok = (data, extra = {}) => Promise.resolve({ data, error: null, count: Array.isArray(data) ? data.length : 0, status: 200, ...extra });
function query(table, getRows, kind) {
  const filters = []; let single = null, head = false, lim = null, mutate = kind;
  const run = () => {
    if (mutate && mutate !== 'select') { LOG({ table, op: mutate }); const w = globalThis.__FX_WRITE?.(table, mutate, filters); return w ?? null; }
    let rows = getRows(); if (!Array.isArray(rows)) return rows;
    for (const [op, col, val] of filters) rows = rows.filter((r) => {
      if (!(col in r)) return true;
      if (op === 'eq') return String(r[col]) === String(val);
      if (op === 'neq') return String(r[col]) !== String(val);
      if (op === 'in') return val.map(String).includes(String(r[col]));
      if (op === 'is') return val === null ? r[col] == null : r[col] === val;
      return true;
    });
    if (lim != null) rows = rows.slice(0, lim);
    return rows;
  };
  const res = () => { const d = run(); LOG({ table, filters, n: Array.isArray(d) ? d.length : d == null ? 0 : 1 }); return d; };
  const q = {
    then: (a, b) => { const d = res(); const v = single ? (Array.isArray(d) ? d[0] ?? null : d) : d; return ok(head ? null : v, { count: Array.isArray(d) ? d.length : 0 }).then(a, b); },
    maybeSingle: () => { single = 1; return q; }, single: () => { single = 1; return q; },
    eq: (c, v) => (filters.push(['eq', c, v]), q), neq: (c, v) => (filters.push(['neq', c, v]), q),
    in: (c, v) => (filters.push(['in', c, v]), q), is: (c, v) => (filters.push(['is', c, v]), q),
    limit: (n) => ((lim = n), q),
    select: (_s, o) => { if (o?.head) head = true; return q; },
    insert: () => ((mutate = 'insert'), q), update: () => ((mutate = 'update'), q), upsert: () => ((mutate = 'upsert'), q), delete: () => ((mutate = 'delete'), q),
    abortSignal: () => q, returns: () => q, throwOnError: () => q, csv: () => q,
  };
  for (const m of ['gte', 'lte', 'gt', 'lt', 'order', 'range', 'match', 'not', 'or', 'filter', 'contains', 'containedBy', 'ilike', 'like', 'textSearch', 'overlaps']) q[m] = () => q;
  return q;
}
function rpc(name, args = {}) {
  return query('rpc:' + name, () => {
    const v = FX().rpc[name]; LOG({ rpc: name, args });
    return typeof v === 'function' ? v(args) : v ?? null;
  });
}
const channel = () => { const c = { on: () => c, subscribe: (cb) => { cb?.('SUBSCRIBED'); return c; }, unsubscribe: () => Promise.resolve(), track: () => Promise.resolve(), untrack: () => Promise.resolve(), send: () => Promise.resolve('ok'), presenceState: () => ({}) }; return c; };
const session = () => globalThis.__FX_SESSION || null;
const client = {
  rpc, from: (t) => query(t, () => FX().tables[t] ?? []), channel, removeChannel: () => Promise.resolve(), removeAllChannels: () => Promise.resolve(), getChannels: () => [],
  storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: '/rec-img/' + p } }), upload: () => ok({}), createSignedUrl: () => ok({ signedUrl: '' }), list: () => ok([]), remove: () => ok([]) }) },
  functions: { invoke: (n, o) => { LOG({ fn: n }); return ok(globalThis.__FX?.fn?.[n] ?? null); } },
  auth: {
    getSession: () => ok({ session: session() }), getUser: () => ok({ user: session()?.user ?? null }),
    onAuthStateChange: (cb) => { setTimeout(() => cb(session() ? 'SIGNED_IN' : 'INITIAL_SESSION', session()), 0); return { data: { subscription: { unsubscribe() {} } } }; },
    refreshSession: () => ok({ session: session() }), signOut: () => ok({}), signInWithOAuth: () => ok({}), signInWithPassword: () => ok({}),
    setSession: () => ok({ session: session() }), exchangeCodeForSession: () => ok({ session: session() }),
  },
};
export const supabase = client;
export const publicClient = client;
export const SUPABASE_URL = 'https://stub.invalid';
export const SUPABASE_ANON_KEY = 'stub';
export const INITIAL_URL = typeof window !== 'undefined' ? window.location.href : '';
