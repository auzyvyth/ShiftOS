/* eslint-env browser */
// Vercel Edge Middleware — rate-limits public form submissions and dealer AI calls.
// Fails open if Upstash credentials are not configured so the site continues to
// work during local dev and before env vars are added.

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { storefrontSubdomain } from './src/config/site.js';

const PROTECTED = new Set([
  '/api/enquiry',
  '/api/whatsapp-lead',
  '/api/booking',
  '/api/call-number',
  '/api/wa',
  '/api/track',
  '/api/waitlist',
  '/api/ai-messages',
  '/api/car-specs',
  '/api/auth-account-status',
  '/api/auth-throttle',
]);

// Per-IP sliding-window limits
const LIMITS = {
  '/api/enquiry':      { window: '60 s',  max: 5,  prefix: 'rl:enquiry' },
  '/api/whatsapp-lead':{ window: '60 s',  max: 8,  prefix: 'rl:walead' },
  '/api/booking':      { window: '60 s',  max: 3,  prefix: 'rl:booking' },
  // Low enough that bulk harvesting a number per listing is impractical, high
  // enough that a real buyer comparing a few cars never hits it.
  '/api/call-number':  { window: '60 s',  max: 6,  prefix: 'rl:callnum' },
  // CDP-3: one seller WhatsApp number per tap. A buyer messaging a handful of
  // sellers fits easily; walking every listing for numbers does not.
  '/api/wa':           { window: '60 s',  max: 10, prefix: 'rl:wa' },
  '/api/waitlist':     { window: '300 s', max: 3,  prefix: 'rl:waitlist' },
  // ANALYTICS-SPOOF: one page fires several events (view, card clicks, exit).
  // Generous because Malaysian mobile carriers put many phones behind one IP;
  // a script inflating one seller's numbers still hits it fast.
  '/api/track':        { window: '60 s',  max: 120, prefix: 'rl:track' },
  '/api/ai-messages':  { window: '60 s',  max: 20, prefix: 'rl:ai' },
  '/api/car-specs':    { window: '60 s',  max: 30, prefix: 'rl:carspecs' },
  // SEC-B5: Turnstile is the real gate; this is belt-and-braces for the
  // window where TURNSTILE_SECRET is unset and verifyTurnstile fails open.
  // A real login retries a handful of times a minute at most.
  '/api/auth-account-status': { window: '60 s', max: 10, prefix: 'rl:acctstatus' },
  // Login throttle + auth-email gate. One sign-in attempt is a check plus at
  // most one fail; a reset/magic-link tap is one gate call. Room for a few
  // retries per minute and phones sharing a carrier IP.
  '/api/auth-throttle':       { window: '60 s', max: 20, prefix: 'rl:auththrottle' },
};

let limiters = null;

function buildLimiters() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const redis = new Redis({ url, token });
  const result = {};
  for (const [path, cfg] of Object.entries(LIMITS)) {
    result[path] = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(cfg.max, cfg.window),
      prefix: cfg.prefix,
    });
  }
  return result;
}

// PERF (2026-10-18): `/` and `/showroom` on the main domain are served by
// api/shell.js, which puts the newest cars and their first photos into the
// HTML (and is cached on Vercel's CDN). Only for real visitors on the plain,
// unfiltered page: a filtered URL shows other cars, a dealer subdomain is a
// different page, and crawlers keep their own route (vercel.json -> api/og).
const SHELL_PAGES = { '/': 'home', '/showroom': 'showroom' };
// Tracking params do not change what the page shows.
const TRACKING_PARAM = /^(utm_\w+|ref|fbclid|gclid|ttclid|igshid|mc_\w+)$/;
const CRAWLER = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|slack|discord|embedly|preview|perplexity|gpt|claude|anthropic|cohere|ia_archiver|google-inspectiontool|googleother|meta-external/i;

function shellRewrite(req, url) {
  // Crawlers on `/` (2026-12-08): vercel.json's crawler rewrite to api/og never fires for `/`, because
  // Vercel serves the static index.html before it reads rewrites. So Googlebot got the bare app for the
  // home page (marketplace AND every dealer storefront) and had to run it; when its renderer held old
  // code it rendered the error screen (error_logs "reading 'default'", Googlebot, drevo.my/). Send them
  // to the same crawler page every other route already gets. Other paths have no static file, so the
  // vercel.json rule reaches them.
  if (url.pathname === '/' && req.method === 'GET' && CRAWLER.test(req.headers.get('user-agent') || '')) {
    return new Response(null, { headers: { 'x-middleware-rewrite': new URL('/api/og?path=/', url).toString() } });
  }
  const page = SHELL_PAGES[url.pathname];
  if (!page || req.method !== 'GET') return null;
  if (storefrontSubdomain(url.hostname)) return null;
  if ([...url.searchParams.keys()].some((k) => !TRACKING_PARAM.test(k))) return null;
  if (CRAWLER.test(req.headers.get('user-agent') || '')) return null;
  // Same as @vercel/edge rewrite(). Tracking params are dropped so every
  // visitor shares one CDN copy.
  return new Response(null, { headers: { 'x-middleware-rewrite': new URL(`/api/shell?p=${page}`, url).toString() } });
}

// HONEYPOT-1 (owner, 2026-11-27): decoy web paths. The NAMES are never in git: they come from the
// HONEYPOT_PATHS env var in Vercel (comma separated, e.g. "/a,/b/c"). A hit is logged + alerted through
// the honeypot_record() database function (service key), and the visitor gets a plain 404. No env var = off.
let decoyRaw = null;
let decoySet = new Set();
function isDecoy(pathname) {
  const raw = process.env.HONEYPOT_PATHS || '';
  if (raw !== decoyRaw) {
    decoyRaw = raw;
    decoySet = new Set(raw.split(',').map((x) => x.trim().toLowerCase().replace(/\/+$/, '')).filter(Boolean));
  }
  if (!decoySet.size) return false;
  return decoySet.has(pathname.toLowerCase().replace(/\/+$/, ''));
}

// Everything a decoy touch tells us about the visitor (HONEYPOT-1 detail, 2026-12-03). Allowlist only:
// cookie / authorization VALUES are never copied, just whether they were sent (a real person's session
// must not end up in a log table). Vercel's own geo / network headers are included when present.
const DECOY_HEADERS = [
  'user-agent', 'referer', 'origin', 'host', 'accept', 'accept-language', 'accept-encoding', 'content-type',
  'content-length', 'x-forwarded-for', 'x-forwarded-proto', 'x-requested-with', 'sec-ch-ua', 'sec-ch-ua-mobile',
  'sec-ch-ua-platform', 'sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest', 'sec-fetch-user',
  'upgrade-insecure-requests', 'dnt', 'x-vercel-id', 'x-vercel-ja3-digest', 'x-vercel-ja4-digest',
  'x-vercel-ip-asn', 'x-vercel-ip-as-name',
];
const decode = (v) => { try { return decodeURIComponent(v); } catch { return v; } };

function decoyDetail(req, pathname) {
  const h = req.headers;
  const headers = {};
  for (const name of DECOY_HEADERS) {
    const v = h.get(name);
    if (v) headers[name] = v.slice(0, 300);
  }
  const g = (n) => { const v = h.get(n); return v ? decode(v).slice(0, 80) : undefined; };
  const geo = {
    country: g('x-vercel-ip-country'), region: g('x-vercel-ip-country-region'), city: g('x-vercel-ip-city'),
    postal: g('x-vercel-ip-postal-code'), lat: g('x-vercel-ip-latitude'), lon: g('x-vercel-ip-longitude'),
    timezone: g('x-vercel-ip-timezone'), continent: g('x-vercel-ip-continent'),
  };
  for (const k of Object.keys(geo)) if (!geo[k]) delete geo[k];
  let search = '';
  try { search = new URL(req.url).search.slice(0, 500); } catch { /* none */ }
  return {
    source: 'edge', method: req.method, path: pathname.slice(0, 200), query: search || undefined,
    headers, geo,
    flags: { cookie: !!h.get('cookie'), authorization: !!h.get('authorization') },
  };
}

function reportDecoy(req, pathname) {
  const base = process.env.VITE_SUPABASE_URL || 'https://lemdkdizdlcirhbzqlos.supabase.co';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return Promise.resolve();
  const ip = req.headers.get('x-real-ip')?.trim() || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || null;
  const send = (body) => fetch(`${base}/rest/v1/rpc/honeypot_record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  const base5 = {
    p_kind: 'path', p_name: pathname.slice(0, 120), p_action: req.method,
    p_ip: ip, p_ua: (req.headers.get('user-agent') || '').slice(0, 300),
  };
  // The detailed form needs migration 20261203c. Until it is applied the server answers 404 for the
  // 6-argument call, so retry with the old 5 and the hit is still logged and alerted.
  return send({ ...base5, p_detail: decoyDetail(req, pathname) })
    .then((r) => (r.ok ? r : send(base5)))
    .catch(() => send(base5).catch(() => {}));
}

export default async function middleware(req, event) {
  const url = new URL(req.url);
  const { pathname } = url;

  if (isDecoy(pathname)) {
    const sent = reportDecoy(req, pathname);
    if (event && typeof event.waitUntil === 'function') event.waitUntil(sent);
    else await sent;
    return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
  }

  const shell = shellRewrite(req, url);
  if (shell) return shell;

  if (!PROTECTED.has(pathname)) return;

  // MOBILE-6: the native app calls these cross-origin, so a real POST is now
  // preceded by a CORS preflight OPTIONS. It carries no body and the route
  // handler answers it before doing any work — don't spend rate-limit budget
  // on it too, or every native request costs two hits against the same IP cap.
  if (req.method === 'OPTIONS') return;

  if (!limiters) limiters = buildLimiters();
  if (!limiters) return; // Upstash not configured — pass through

  // Rate-limit key = the client IP. Prefer x-real-ip, which Vercel's edge sets to
  // the true connecting IP; the FIRST token of x-forwarded-for is client-supplied,
  // so keying on it alone let an attacker rotate a spoofed value to slip the
  // throttle. Fall back to XFF (then localhost) only when x-real-ip is absent.
  const ip =
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    '127.0.0.1';

  const { success, limit, remaining, reset } = await limiters[pathname].limit(ip);

  if (!success) {
    return new Response(
      JSON.stringify({ error: 'Too many requests. Please try again later.' }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'X-RateLimit-Limit': String(limit),
          'X-RateLimit-Remaining': String(remaining),
          'X-RateLimit-Reset': String(reset),
          'Retry-After': String(Math.ceil((reset - Date.now()) / 1000)),
        },
      },
    );
  }
}

export const config = {
  // First entry: every page-like path (so a decoy path from HONEYPOT_PATHS can be caught), not the app's own
  // assets or files with a static extension. The handler returns at once unless the path is a decoy.
  matcher: ['/((?!assets/|api/|brands/|models/|news/|_vercel/|.*\\.(?:js|css|png|jpe?g|webp|gif|svg|ico|woff2?|map|json|txt|xml|mp4|onnx|wasm|webmanifest)$).*)', '/', '/showroom', '/api/enquiry', '/api/whatsapp-lead', '/api/booking', '/api/call-number', '/api/wa', '/api/track', '/api/waitlist', '/api/ai-messages', '/api/car-specs', '/api/auth-account-status', '/api/auth-throttle'],
};
