// Stand-in for src/supabaseClient.js on the screenshot page: sample data only, no network.
const S = window.SAMPLE;
function chain(data) {
  return new Proxy(function () {}, {
    get(_, k) {
      if (k === 'then') return (a, b) => Promise.resolve({ data, error: null, count: 0 }).then(a, b);
      if (k === 'catch') return (b) => Promise.resolve({ data, error: null }).catch(b);
      if (k === 'finally') return (f) => Promise.resolve().finally(f);
      if (k === 'maybeSingle' || k === 'single') return () => chain(Array.isArray(data) ? data[0] || null : data);
      if (k === 'eq') return (col, val) => chain(Array.isArray(data) ? data.filter((r) => r[col] === undefined || r[col] === val) : data);
      return () => chain(data);
    },
  });
}
const client = {
  rpc: (name, args) => chain(name === 'get_new_car_listing_info' ? S.info[args?.p_listing_id] || null : null),
  from: (table) => chain(table === 'new_car_colours' ? S.colours
    : table === 'profiles' ? [{ id: 'sample-seller', role: 'salesman', plan: 'salesman_full', payment_status: 'received', is_active: true, full_name: 'Aiman Sample', avatar_url: S.avatar, slug: 'sample' }] : []),
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'sample-seller' }, access_token: 'sample' } }, error: null }),
    getUser: async () => ({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  channel: () => chain(null),
  removeChannel: () => {},
  functions: { invoke: async () => ({ data: null, error: null }) },
  storage: { from: () => chain(null) },
};
export const supabase = client;
export const publicClient = client;
export const SUPABASE_URL = 'https://sample.invalid';
export const SUPABASE_ANON_KEY = 'sample';
export const INITIAL_URL = '';
