// Run: npm run test:storefrontroutes
// Guards SUBDOMAIN-1 (src/config/storefrontRoutes.js + middleware.js): which pages a dealer
// subdomain serves, and that every route in App.jsx has been sorted into one side or the other.
import fs from 'fs';
import { isDrevoOnlyPath, mainPathForUnknown, isPageRequest, DREVO_ONLY } from '../src/config/storefrontRoutes.js';

let pass = 0;
const fails = [];
const eq = (a, e, label) => { if (JSON.stringify(a) === JSON.stringify(e)) pass++; else fails.push(`${label}: got ${JSON.stringify(a)}, want ${JSON.stringify(e)}`); };

// Storefront pages stay on the dealer's site.
for (const p of ['/', '/cars', '/cars/2025-toyota-alphard', '/stories', '/stories/x', '/your-story', '/calculator', '/compare',
  '/account', '/account/messages', '/saved', '/auth/callback', '/auth/confirm', '/reset-password', '/unsubscribe', '/loan/abc', '/deal/abc',
  '/showroom', '/new-cars/proton', '/used-cars/toyota/vios']) {
  eq(isDrevoOnlyPath(p), false, `${p} stays on the dealer site`);
}
// Drevo's own pages move to drevo.my.
for (const p of ['/compare/proton-saga-vs-perodua-bezza', '/terms', '/privacy', '/login', '/LOGIN', '/signup', '/plans', '/shiftos', '/dms', '/for-salesmen', '/articles/x', '/guides',
  '/dashboard', '/dashboard/leads', '/salesman-premium/leads', '/platform/home', '/dealer-onboarding/starter', '/s/ahmad', '/terms/']) {
  eq(isDrevoOnlyPath(p), true, `${p} moves to drevo.my`);
}
// Prefix match is by whole segment, never by letters.
eq(isDrevoOnlyPath('/termsx'), false, 'a longer word is not /terms');
eq(isDrevoOnlyPath('/sx'), false, 'a longer word is not /s');

eq(mainPathForUnknown('/'), '/', 'home stays home');
eq(mainPathForUnknown('/cars'), '/showroom', 'cars -> showroom');
eq(mainPathForUnknown('/cars/abc'), '/showroom/abc', 'a car -> the same car on the marketplace');
eq(mainPathForUnknown('/stories'), '/stories', 'others keep their path');

eq(isPageRequest('GET', '/terms'), true, 'a page load');
eq(isPageRequest('HEAD', '/'), true, 'HEAD too');
eq(isPageRequest('POST', '/terms'), false, 'never a POST');
eq(isPageRequest('GET', '/api/wa'), false, 'never an API call');

// Every route in App.jsx is sorted: Drevo-only, or kept on purpose. A new route fails here until placed.
const KEEP = new Set(['', 'cars', 'stories', 'your-story', 'calculator', 'compare', 'account', 'saved', 'auth', 'reset-password',
  'unsubscribe', 'loan', 'semak-loan', 'deal', 'showroom', 'new-cars', 'used-cars', ':dealerSlug', '*']);
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
const segs = new Set([...app.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1].split('/')[1] ?? m[1]));
for (const s of segs) {
  const placed = DREVO_ONLY.has(s) || KEEP.has(s);
  eq(placed, true, `route segment "${s}" is placed in DREVO_ONLY or KEEP`);
  if (DREVO_ONLY.has(s) && KEEP.has(s)) fails.push(`"${s}" is in both lists`);
}

// The edge middleware, end to end, with the database read stubbed.
process.env.VITE_SUPABASE_ANON_KEY = 'test-key';
const dealers = new Set(['chew']);
let reads = 0;
globalThis.fetch = async (u) => {
  reads++;
  const sub = new URL(u).searchParams.get('subdomain')?.replace('eq.', '');
  return new Response(JSON.stringify(dealers.has(sub) ? [{ subdomain: sub }] : []), { status: 200 });
};
const { default: middleware } = await import('../middleware.js');
const run = async (url, method = 'GET') => middleware(new Request(url, { method }), { waitUntil() {} });
const loc = (r) => (r && r.status === 302 ? r.headers.get('location') : null);

eq(loc(await run('https://chew.drevo.my/terms')), 'https://drevo.my/terms', 'real dealer: terms -> drevo.my');
eq(loc(await run('https://chew.drevo.my/login?x=1')), 'https://drevo.my/login?x=1', 'query string is kept');
eq(loc(await run('https://chew.drevo.my/')), null, 'real dealer home stays');
eq(loc(await run('https://chew.drevo.my/cars/abc')), null, 'real dealer car stays');
eq(loc(await run('https://sentimas.drevo.my/')), 'https://drevo.my/', 'unknown subdomain home -> drevo.my');
eq(loc(await run('https://sentimas.drevo.my/terms')), 'https://drevo.my/terms', 'unknown subdomain terms -> drevo.my');
eq(loc(await run('https://sentimas.drevo.my/cars/abc')), 'https://drevo.my/showroom/abc', 'unknown subdomain car -> showroom');
eq(loc(await run('https://drevo.my/terms')), null, 'the main site is untouched');
eq(loc(await run('https://www.drevo.my/terms')), null, 'www is untouched');
eq(loc(await run('https://shift-os-git-staging-shift-os.vercel.app/terms')), null, 'staging is untouched');
eq(loc(await run('https://sentimas.drevo.my/api/wa', 'POST')), null, 'API calls are never moved');
const before = reads;
await run('https://chew.drevo.my/stories');
eq(reads, before, 'a known dealer is read from the cache, not the database');

// The database failing never takes a dealer's site down.
globalThis.fetch = async () => { throw new Error('down'); };
eq(loc(await run('https://newdealer.drevo.my/')), null, 'database down: the page loads as before');

if (fails.length) { console.error(fails.join('\n')); console.error(`${fails.length} failed, ${pass} passed`); process.exit(1); }
console.log(`storefront routes: ${pass} passed`);
