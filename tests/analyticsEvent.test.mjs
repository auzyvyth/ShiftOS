// ANALYTICS-SPOOF: the /api/track shape check. Run: npm run test:analytics
import assert from 'node:assert/strict';
import { cleanEvent, slugAllowed } from '../lib/analyticsEvent.js';

const SID = '0b8e6f2a-3c1d-4e5f-8a9b-0c1d2e3f4a5b';
const CAR = '11111111-2222-4333-8444-555555555555';
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('a normal car view passes', () => {
  const r = cleanEvent({ event_type: 'car_view', session_id: SID, car_id: CAR, car_name: 'Myvi', page_path: '/showroom/x', salesman_slug: 'ali-cars' });
  assert.equal(r.event_type, 'car_view');
  assert.equal(r.car_id, CAR);
  assert.equal(r.salesman_slug, 'ali-cars');
});
t('unknown event type is dropped', () => assert.equal(cleanEvent({ event_type: 'drop_table', session_id: SID }), null));
t('missing or invented session id is dropped', () => {
  assert.equal(cleanEvent({ event_type: 'page_view' }), null);
  assert.equal(cleanEvent({ event_type: 'page_view', session_id: 'abc' }), null);
});
t('non-object bodies are dropped', () => {
  for (const b of [null, 'x', 42, [], undefined]) assert.equal(cleanEvent(b), null);
});
t('bad ids and slugs become null, not errors', () => {
  const r = cleanEvent({ event_type: 'page_view', session_id: SID, car_id: 'nope', dealer_id: '1 or 1=1', salesman_slug: '../admin' });
  assert.equal(r.car_id, null); assert.equal(r.dealer_id, null); assert.equal(r.salesman_slug, null);
});
t('page_path must be a path; long text is cut', () => {
  assert.equal(cleanEvent({ event_type: 'page_view', session_id: SID, page_path: 'https://evil' }).page_path, null);
  assert.equal(cleanEvent({ event_type: 'page_view', session_id: SID, car_name: 'x'.repeat(999) }).car_name.length, 120);
});
t('time_spent must be a sane whole number', () => {
  assert.equal(cleanEvent({ event_type: 'page_exit', session_id: SID, time_spent: 42 }).time_spent, 42);
  for (const v of [-1, 1.5, 1e9, 'x']) assert.equal(cleanEvent({ event_type: 'page_exit', session_id: SID, time_spent: v }).time_spent, null);
});
t('oversized metadata is dropped, small metadata kept', () => {
  assert.deepEqual(cleanEvent({ event_type: 'share', session_id: SID, metadata: { channel: 'tiktok' } }).metadata, { channel: 'tiktok' });
  assert.equal(cleanEvent({ event_type: 'share', session_id: SID, metadata: { a: 'x'.repeat(3000) } }).metadata, null);
});
t('no extra columns pass through', () => {
  const r = cleanEvent({ event_type: 'page_view', session_id: SID, id: CAR, created_at: '2000-01-01' });
  assert.equal('id' in r, false); assert.equal('created_at' in r, false);
});

t('a seller is credited only when real and under this dealer (or standalone)', () => {
  const D1 = '11111111-1111-4111-8111-111111111111', D2 = '22222222-2222-4222-8222-222222222222';
  assert.equal(slugAllowed(null, D1), false);                                  // made-up name
  assert.equal(slugAllowed({ role: 'dealer', dealer_id: null }, D1), false);   // not a seller
  assert.equal(slugAllowed({ role: 'salesman', dealer_id: D1 }, D1), true);    // their own dealer
  assert.equal(slugAllowed({ role: 'salesman', dealer_id: D1 }, D2), false);   // another dealer's car
  assert.equal(slugAllowed({ role: 'salesman', dealer_id: D1 }, null), false); // no dealer on the event
  assert.equal(slugAllowed({ role: 'salesman', dealer_id: null }, D2), true);  // standalone / broker
});
console.log(`\n${n} passed`);

// TRACK-REAL: machines are dropped, people keep only a coarse device class.
import { isBotUA, deviceClass } from '../lib/visitorClass.js';
import { detectChannel } from '../src/utils/detectChannel.js';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const TIKTOK = 'Mozilla/5.0 (Linux; Android 13; V2207) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/110.0 Mobile Safari/537.36 trill_340204 BytedanceWebview/d8a21c6';
const FB = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0]';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
t('real browsers and in-app browsers are people', () => {
  for (const ua of [IPHONE, ANDROID, TIKTOK, FB, DESKTOP]) assert.equal(isBotUA(ua), false, ua);
});
t('crawlers, previews, headless and scripts are machines', () => {
  for (const ua of [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0)',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'WhatsApp/2.23.20.0', 'curl/8.4.0', 'python-requests/2.31', 'Mozilla/5.0 (compatible; GPTBot/1.2)',
    'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Mobile Safari/537.36 Chrome-Lighthouse',
    '', undefined,
  ]) assert.equal(isBotUA(ua), true, String(ua));
});
t('device class is coarse', () => {
  assert.equal(deviceClass(IPHONE), 'm'); assert.equal(deviceClass(ANDROID), 'm');
  assert.equal(deviceClass(DESKTOP), 'd');
  assert.equal(deviceClass('Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X)'), 't');
});
t('sources: in-app apps, search, AI answers, Threads', () => {
  assert.equal(detectChannel(TIKTOK, ''), 'tiktok');
  assert.equal(detectChannel(FB, ''), 'facebook');
  assert.equal(detectChannel(IPHONE.replace('Safari', 'GSA/350.0 Safari'), ''), 'google');
  assert.equal(detectChannel(IPHONE, 'https://www.google.com/'), 'google');
  assert.equal(detectChannel(IPHONE, 'https://www.bing.com/'), 'search');
  assert.equal(detectChannel(IPHONE, 'https://chatgpt.com/'), 'ai');
  assert.equal(detectChannel(IPHONE, 'https://gemini.google.com/'), 'ai');
  assert.equal(detectChannel(IPHONE, 'https://l.threads.com/'), 'threads');
  assert.equal(detectChannel(IPHONE, ''), null);
});
console.log(`TRACK-REAL: ${n} checks so far ok`);

// TRACK-REAL 2: a machine leaves one bare row per page it opens.
import { machineLanding, machineRow } from '../lib/visitorClass.js';
t('a machine is counted on landings only, with the page and nothing else', () => {
  assert.equal(machineLanding('page_view'), true);
  assert.equal(machineLanding('whatsapp_click'), false);
  assert.equal(machineLanding('engaged'), false);
  const r = machineRow(cleanEvent({ event_type: 'car_view', session_id: SID, car_id: CAR, salesman_slug: 'ali', referrer: 'https://x', page_path: '/showroom/x', metadata: { channel: 'tiktok' } }));
  assert.deepEqual(r, { event_type: 'machine', session_id: SID, page_path: '/showroom/x', salesman_slug: null, car_id: null, car_name: null, dealer_id: null, referrer: null, time_spent: null, metadata: null });
});
t("a browser cannot send 'machine' itself", () => assert.equal(cleanEvent({ event_type: 'machine', session_id: SID }), null));
t("'engaged' is accepted", () => assert.equal(cleanEvent({ event_type: 'engaged', session_id: SID }).event_type, 'engaged'));

// TRACK-GAPS: a type must be in BOTH the API's list and the table's CHECK, or it is silently dropped.
import { readFileSync } from 'node:fs';
import { EVENT_TYPES } from '../lib/analyticsEvent.js';
t('the /for-salesmen WhatsApp tap is accepted, and the CHECK lists every type the API takes', () => {
  assert.equal(cleanEvent({ event_type: 'landing_whatsapp_click', session_id: SID }).event_type, 'landing_whatsapp_click');
  const sql = readFileSync(new URL('../supabase/migrations/20270123a_usage_metrics.sql', import.meta.url), 'utf8');
  for (const type of EVENT_TYPES) assert.ok(sql.includes(`'${type}'`), `${type} is missing from the CHECK`);
});

// A team salesman's tap with no car and no dealer still belongs to somebody.
import { withSellerDealer } from '../lib/analyticsEvent.js';
t('a team salesman tap with no car gets their dealer; other events and sellers do not change', () => {
  const tap = cleanEvent({ event_type: 'whatsapp_click', session_id: SID, salesman_slug: 'ali' });
  const team = { role: 'salesman', dealer_id: 'dealer-1' };
  const filled = withSellerDealer(tap, team);
  assert.equal(filled.dealer_id, 'dealer-1');
  assert.equal(slugAllowed(team, filled.dealer_id), true);
  assert.equal(withSellerDealer(tap, { role: 'salesman', dealer_id: null }), tap);
  assert.equal(withSellerDealer(tap, null), tap);
  assert.equal(withSellerDealer({ ...tap, dealer_id: 'other' }, team).dealer_id, 'other');
  assert.equal(withSellerDealer({ ...tap, car_id: CAR }, team).dealer_id, tap.dealer_id);
  const view = cleanEvent({ event_type: 'page_view', session_id: SID, salesman_slug: 'ali' });
  assert.equal(withSellerDealer(view, team), view);
});
console.log(`TAP-SELLER: ${n} checks so far ok`);
