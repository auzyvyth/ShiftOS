/* eslint-env node */
// TRACK-REAL (2026-12-02): who sent an analytics event, read from the request's
// User-Agent on the server, so the numbers count people and not machines.
//
// Only a COARSE class is ever kept: phone / tablet / computer. The full
// User-Agent string, the IP address and any fingerprint are never stored, so an
// event cannot be traced back to a person (PDPA: we keep no data that identifies
// the visitor). Pure, no DB: tests/analyticsEvent.test.mjs pins it.

// Machines that run our JavaScript and would otherwise be counted as visitors:
// search and AI crawlers that render pages, link-preview fetchers, speed testers,
// uptime monitors, headless browsers and scripts. Kept narrow on purpose: a real
// phone browser must never match.
const BOT_UA = new RegExp([
  'bot\\b', 'bot/', 'crawl', 'spider', 'slurp',
  'headless', 'phantomjs', 'puppeteer', 'playwright', 'selenium', 'prerender',
  'lighthouse', 'pagespeed', 'chrome-lighthouse', 'ptst', 'gtmetrix',
  'pingdom', 'uptimerobot', 'statuscake', 'site24x7',
  'facebookexternalhit', 'facebookcatalog', 'meta-externalagent', 'meta-externalfetcher',
  '^whatsapp/', 'telegrambot', 'slackbot', 'discordbot', 'embedly', 'skypeuripreview', 'bingpreview',
  'python-requests', 'python-urllib', 'aiohttp', '^curl/', '^wget', 'node-fetch', '^axios',
  'go-http-client', '^java/', 'libwww', 'httpclient', 'scrapy',
  'gptbot', 'chatgpt-user', 'oai-searchbot', 'claudebot', 'claude-user', 'perplexity', 'bytespider',
  'amazonbot', 'applebot', 'baiduspider', 'petalbot', 'semrush', 'ahrefs', 'mj12',
].join('|'), 'i');

/** True when the request came from a machine, or from nothing we can read. */
export function isBotUA(ua) {
  if (typeof ua !== 'string' || ua.trim().length < 10) return true;
  return BOT_UA.test(ua);
}

/** 'm' phone, 't' tablet, 'd' computer. Never anything finer. */
export function deviceClass(ua) {
  const s = typeof ua === 'string' ? ua : '';
  if (/ipad|tablet|kindle|silk|playbook/i.test(s)) return 't';
  if (/android/i.test(s) && !/mobile/i.test(s)) return 't';
  if (/mobi|iphone|ipod|android/i.test(s)) return 'm';
  return 'd';
}
