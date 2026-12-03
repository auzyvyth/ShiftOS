// HONEYPOT-1 console view (Safety > Tripwire). Pure functions, no React, no network.
// Everything a visitor sent us is TEXT THEY CHOSE: nothing here is trusted, and the screen only ever
// prints it as text. The word "signed in" comes from the database's own uid, never from a header.

const MS = { hour: 3600e3, day: 86400e3 };

// ---- who is calling: browser, script or attack tool ----------------------------------------------
const SCANNERS = /sqlmap|nikto|nmap|masscan|zgrab|nuclei|acunetix|nessus|wpscan|dirbuster|gobuster|ffuf|feroxbuster|burp|hydra|metasploit|openvas|havij|arachni|w3af|jaeles|dirsearch|whatweb|censys|shodan|leakix|netsparker|appscan|zaproxy|owasp/i;
const SCRIPTS = /curl\/|wget\/|python-requests|python-urllib|aiohttp|httpx|go-http-client|okhttp|java\/|libwww|axios|node-fetch|undici|postman|insomnia|httpie|powershell|ruby|php\/|scrapy|restsharp|apache-httpclient|guzzle|reqwest|deno\//i;
const CRAWLERS = /googlebot|bingbot|duckduckbot|baiduspider|yandex|ahrefs|semrush|mj12bot|dotbot|petalbot|facebookexternalhit|twitterbot|linkedinbot|slackbot|whatsapp|telegrambot|applebot|bytespider|gptbot|claudebot|ccbot|bot\b|spider|crawler/i;

export function classifyAgent(ua) {
  const s = String(ua || '').trim();
  if (!s) return { tool: 'none', label: 'No browser identity', browser: null, os: null, mobile: false };
  const os = /windows nt/i.test(s) ? 'Windows' : /android/i.test(s) ? 'Android'
    : /iphone|ipad|ipod|ios/i.test(s) ? 'iOS' : /mac os x|macintosh/i.test(s) ? 'macOS'
    : /cros/i.test(s) ? 'ChromeOS' : /linux|x11/i.test(s) ? 'Linux' : null;
  const mobile = /mobile|android|iphone|ipod/i.test(s);
  const m = s.match(SCANNERS);
  if (m) return { tool: 'scanner', label: `Attack tool (${m[0].toLowerCase()})`, browser: null, os, mobile };
  const sc = s.match(SCRIPTS);
  if (sc) return { tool: 'script', label: `Script (${sc[0].replace(/\/$/, '').toLowerCase()})`, browser: null, os, mobile };
  const cr = s.match(CRAWLERS);
  if (cr) return { tool: 'crawler', label: `Crawler (${cr[0].toLowerCase()})`, browser: null, os, mobile };
  const browser = /edg\//i.test(s) ? 'Edge' : /opr\/|opera/i.test(s) ? 'Opera' : /firefox\//i.test(s) ? 'Firefox'
    : /samsungbrowser/i.test(s) ? 'Samsung Internet' : /chrome\/|crios/i.test(s) ? 'Chrome'
    : /safari\//i.test(s) ? 'Safari' : null;
  if (!browser) return { tool: 'other', label: 'Unrecognised client', browser: null, os, mobile };
  return { tool: 'browser', label: `${browser}${os ? ' on ' + os : ''}`, browser, os, mobile };
}

export const TOOL_WORD = {
  scanner: 'Attack tool', script: 'Script', crawler: 'Crawler', browser: 'Browser', none: 'No identity', other: 'Unrecognised',
};

// ---- one hit, read -------------------------------------------------------------------------------
const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
export const hitCount = (h) => Math.max(1, num(h.hits) || 1);
export const lastSeen = (h) => new Date(h.last_at || h.at).getTime();
export const firstSeen = (h) => new Date(h.at).getTime();

// Signed in = the database saw a real (non-guest) account behind the request.
export function isSignedIn(h) {
  if (!h || !h.uid) return false;
  const j = h.detail?.jwt;
  if (j && String(j.is_anonymous) === 'true') return false;
  return true;
}

export const KIND_WORD = { path: 'Web path', table: 'Database table', rpc: 'Database function' };

// Why a touch matters, in plain words. Order = importance. No score: each reason is a fact we hold.
export function reasonsFor(h, ipTouches = hitCount(h)) {
  const out = [];
  const a = classifyAgent(h.user_agent);
  if (isSignedIn(h)) out.push({ level: 'high', text: 'A signed-in account did this' });
  if (a.tool === 'scanner') out.push({ level: 'high', text: 'Known attack tool' });
  if (h.kind !== 'path') out.push({ level: 'medium', text: 'Went to the database API directly, not a web page' });
  if (h.kind === 'table' && ['INSERT', 'UPDATE', 'DELETE'].includes(h.action)) out.push({ level: 'high', text: `Tried to ${h.action.toLowerCase()} data` });
  if (a.tool === 'script') out.push({ level: 'medium', text: 'A script, not a person with a browser' });
  if (a.tool === 'none') out.push({ level: 'medium', text: 'Sent no browser identity at all' });
  if (ipTouches >= 10) out.push({ level: 'high', text: `${ipTouches} touches from this address` });
  else if (ipTouches >= 3) out.push({ level: 'medium', text: `${ipTouches} touches from this address` });
  if (!out.length) out.push({ level: 'low', text: a.tool === 'crawler' ? 'Search or link crawler' : 'Single touch from a normal browser' });
  return out;
}

export function severityOf(h, ipTouches) {
  const r = reasonsFor(h, ipTouches);
  return r.some((x) => x.level === 'high') ? 'high' : r.some((x) => x.level === 'medium') ? 'medium' : 'low';
}
export const SEVERITY_WORD = { high: 'High', medium: 'Medium', low: 'Low' };

// ---- groups --------------------------------------------------------------------------------------
export function touchesByIp(hits) {
  const m = new Map();
  for (const h of hits) {
    const k = h.ip || 'unknown';
    const e = m.get(k) || { ip: k, touches: 0, rows: 0, first: Infinity, last: 0, country: null, city: null, kinds: new Set(), names: new Set(), agents: new Set(), signedIn: false };
    e.touches += hitCount(h); e.rows += 1;
    e.first = Math.min(e.first, firstSeen(h)); e.last = Math.max(e.last, lastSeen(h));
    e.country = e.country || h.country || null; e.city = e.city || h.city || null;
    e.kinds.add(h.kind); e.names.add(h.name); e.agents.add(classifyAgent(h.user_agent).tool);
    if (isSignedIn(h)) e.signedIn = true;
    m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.touches - a.touches || b.last - a.last);
}

function tally(hits, keyFn, weight = hitCount) {
  const m = new Map();
  for (const h of hits) {
    const k = keyFn(h);
    if (k == null || k === '') continue;
    m.set(k, (m.get(k) || 0) + weight(h));
  }
  return [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
}

export function filterHits(hits, { days = 7, kind = 'all', signedInOnly = false, q = '', ip = '' } = {}, now = Date.now()) {
  const from = now - days * MS.day;
  const needle = String(q || '').trim().toLowerCase();
  return hits.filter((h) => {
    if (lastSeen(h) < from) return false;
    if (kind !== 'all' && h.kind !== kind) return false;
    if (signedInOnly && !isSignedIn(h)) return false;
    if (ip && h.ip !== ip) return false;
    if (needle) {
      const hay = [h.ip, h.name, h.action, h.country, h.city, h.user_agent, h.referer, h.req_path, h.detail?.query].join(' ').toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  }).sort((a, b) => lastSeen(b) - lastSeen(a));
}

// Malaysia calendar day for a timestamp (the owner reads the console in MYT).
export function mytDay(ts) {
  return new Date(ts + 8 * MS.hour).toISOString().slice(0, 10);
}

export function summarize(hits, days, now = Date.now()) {
  const ips = touchesByIp(hits);
  const touches = hits.reduce((n, h) => n + hitCount(h), 0);
  const series = [];
  const byDay = new Map();
  for (const h of hits) byDay.set(mytDay(lastSeen(h)), (byDay.get(mytDay(lastSeen(h))) || 0) + hitCount(h));
  const shown = Math.min(days, 30);
  for (let i = shown - 1; i >= 0; i--) {
    const day = mytDay(now - i * MS.day);
    series.push({ day, count: byDay.get(day) || 0 });
  }
  const tools = tally(hits, (h) => classifyAgent(h.user_agent).tool);
  return {
    touches,
    rows: hits.length,
    visitors: ips.filter((x) => x.ip !== 'unknown').length,
    repeat: ips.filter((x) => x.touches >= 3).length,
    signedIn: hits.filter(isSignedIn).length,
    attackTools: tools.find((t) => t.key === 'scanner')?.count || 0,
    countries: tally(hits, (h) => h.country),
    topIps: ips.slice(0, 8),
    byDecoy: tally(hits, (h) => `${h.kind}:${h.name}`),
    byTool: tools,
    byHour: tally(hits, (h) => new Date(lastSeen(h) + 8 * MS.hour).getUTCHours()),
    series,
  };
}

// ---- words / time --------------------------------------------------------------------------------
export function fmtMyt(ts) {
  if (!ts || Number.isNaN(Number(ts))) return '-';
  const d = new Date(Number(ts) + 8 * MS.hour);
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCDate()} ${mon}, ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} MYT`;
}
export function ago(ts, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}
export function placeOf(h) {
  const g = h.detail?.geo || {};
  return [h.city || g.city, g.region, h.country || g.country].filter(Boolean).join(', ') || null;
}

// ---- export --------------------------------------------------------------------------------------
const csvCell = (v) => {
  let s = v == null ? '' : String(v);
  // A cell starting with = + - @ runs as a formula in Excel. These fields are attacker-chosen text.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function toCsv(hits) {
  const cols = ['first_seen', 'last_seen', 'touches', 'kind', 'decoy', 'action', 'ip', 'country', 'city', 'agent_type', 'user_agent', 'signed_in', 'method', 'path', 'query', 'referer'];
  const rows = hits.map((h) => [
    new Date(firstSeen(h)).toISOString(), new Date(lastSeen(h)).toISOString(), hitCount(h), h.kind, h.name, h.action,
    h.ip, h.country, h.city, classifyAgent(h.user_agent).tool, h.user_agent, isSignedIn(h) ? 'yes' : 'no',
    h.method, h.req_path, h.detail?.query, h.referer,
  ]);
  return [cols, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export function reportText(h, account) {
  const a = classifyAgent(h.user_agent);
  const lines = [
    `Tripwire touch #${h.id}`,
    `First: ${fmtMyt(firstSeen(h))}  Last: ${fmtMyt(lastSeen(h))}  Touches: ${hitCount(h)}`,
    `Touched: ${KIND_WORD[h.kind] || h.kind} / ${h.name} / ${h.action || '?'}`,
    `IP: ${h.ip || 'unknown'}  Place: ${placeOf(h) || 'unknown'}`,
    `Client: ${a.label}`,
    `User agent: ${h.user_agent || '(none)'}`,
  ];
  if (h.referer) lines.push(`Referer: ${h.referer}`);
  if (h.detail?.query) lines.push(`Query: ${h.detail.query}`);
  if (account) lines.push(`Account: ${[account.full_name, account.role, account.email].filter(Boolean).join(' / ')}`);
  lines.push('Why: ' + reasonsFor(h).map((r) => r.text).join('; '));
  return lines.join('\n');
}
