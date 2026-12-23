// node tests/crawlers.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isCrawler } from '../src/config/crawlers.js';
import middleware from '../middleware.js';

// Every name vercel.json sends to api/og must be known to api/og, or it loops.
const rule = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url))).rewrites
  .flatMap((r) => r.has || []).find((h) => h.key === 'user-agent').value;
const names = rule.match(/\((.*)\)/)[1].split('|');
assert.ok(names.length > 20);
for (const n of names) assert.ok(isCrawler(`Mozilla/5.0 (compatible; ${n}/1.0)`), n);

const chrome = 'Mozilla/5.0 (Linux; Android 14; SM-A556E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36';
const people = [
  chrome,
  `${chrome} Telegram-Android/12.1.1 (Samsung SM-A556E; Android 14; SDK 34; AVERAGE)`,
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Slack/4.41 Chrome/130.0.0.0 Electron/33.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Claude/1.0 Chrome/138.0.0.0 Electron/37.0.0 Safari/537.36',
  'Mozilla/5.0 (Linux; Android 13; CUBOT NOTE 50) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
  '',
];
for (const ua of people) assert.equal(isCrawler(ua), false, ua);

// The home page: a person gets the normal page, a crawler the crawler page.
const target = async (ua) => {
  const r = await middleware(new Request('https://drevo.my/', { headers: { 'user-agent': ua } }), {});
  return new URL(r.headers.get('x-middleware-rewrite')).pathname;
};
for (const ua of people) assert.equal(await target(ua), '/api/shell', ua);
assert.equal(await target('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), '/api/og');
assert.equal(await target('WhatsApp/2.23.20.0'), '/api/og');
console.log('crawlers: ok');
