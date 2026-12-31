const profile = { id: 'seller1', role: 'salesman', dealer_id: 'd1', plan: 'salesman_full', is_active: true, full_name: 'Nama Anda', slug: 'demo' };
const variants = [
  { model_id: 'v1', variant: 'Prime', price: 59800, transmission: 'Auto', specs: {} },
  { model_id: 'v2', variant: 'Premium', price: 69800, transmission: 'Auto', specs: {} },
];
const colours = [
  { colour: 'Marble Cream', hex: '#e9e4d4', variant: null, extra: 0 },
  { colour: 'Graphite Silver', hex: '#9aa3ad', variant: null, extra: 500 },
  { colour: 'Teal Green', hex: '#63c9bd', variant: null, extra: 0 },
];
const chain = (data, one) => {
  const p = new Proxy(function () {}, {
    get(_, k) {
      if (k === 'then') return (ok, bad) => Promise.resolve({ data, error: null, count: 0 }).then(ok, bad);
      if (k === 'maybeSingle' || k === 'single') return () => chain(one, one);
      return () => p;
    },
  });
  return p;
};
const session = { user: { id: 'seller1' } };
export const supabase = {
  from: (t) => (t === 'profiles' ? chain([profile], profile) : t === 'new_car_colours' ? chain(colours, colours[0]) : chain([], null)),
  rpc: (name) => (name === 'get_new_car_listing_info'
    ? chain([], { brand: 'Proton', model: 'e.MAS 5', variants, specs: {} })
    : name === 'get_new_car_variants_batch' ? chain([], null) : chain([], null)),
  auth: {
    getSession: async () => ({ data: { session } }), getUser: async () => ({ data: { user: session.user } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  channel: () => chain([], null), removeChannel: () => {}, functions: { invoke: async () => ({ data: null, error: null }) },
  storage: { from: () => chain([], null) },
};
export const publicClient = supabase;
export const SUPABASE_URL = 'https://example.invalid';
export const SUPABASE_ANON_KEY = '';
export const INITIAL_URL = '';
