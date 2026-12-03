// Tripwire console rules (src/utils/honeypotView.js). Run: npm run test:honeypotview
import assert from "node:assert/strict";
import {
  classifyAgent, isSignedIn, reasonsFor, severityOf, touchesByIp, filterHits, summarize, toCsv, fmtMyt, mytDay, hitCount, placeOf,
} from "../src/utils/honeypotView.js";

const NOW = Date.parse("2026-12-03T06:00:00Z");
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const EDGE = CHROME + " Edg/120.0";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

// ---- who is calling -------------------------------------------------------------------------------
assert.equal(classifyAgent(CHROME).browser, "Chrome");
assert.equal(classifyAgent(CHROME).os, "Windows");
assert.equal(classifyAgent(EDGE).browser, "Edge", "Edge also says Chrome");
assert.equal(classifyAgent(IPHONE).browser, "Safari");
assert.equal(classifyAgent(IPHONE).mobile, true);
assert.equal(classifyAgent("sqlmap/1.7").tool, "scanner");
assert.equal(classifyAgent("Mozilla/5.0 (compatible; Nuclei)").tool, "scanner");
assert.equal(classifyAgent("curl/8.4.0").tool, "script");
assert.equal(classifyAgent("python-requests/2.31").tool, "script");
assert.equal(classifyAgent("Mozilla/5.0 (compatible; Googlebot/2.1)").tool, "crawler");
assert.equal(classifyAgent("").tool, "none");
assert.equal(classifyAgent(null).tool, "none");
assert.equal(classifyAgent("whatever").tool, "other");

// ---- signed in: the database's uid decides, a guest does not count ------------------------------
assert.equal(isSignedIn({ uid: null }), false);
assert.equal(isSignedIn({ uid: "u1" }), true);
assert.equal(isSignedIn({ uid: "u1", detail: { jwt: { is_anonymous: "true" } } }), false, "guest buyer");
assert.equal(isSignedIn({ uid: "u1", detail: { jwt: { is_anonymous: "false" } } }), true);

// ---- reasons + severity ---------------------------------------------------------------------------
const quiet = { id: 1, kind: "path", name: "/x", action: "GET", ip: "1.1.1.1", user_agent: CHROME, at: "2026-12-03T05:00:00Z", hits: 1 };
assert.equal(severityOf(quiet), "low");
assert.equal(severityOf({ ...quiet, user_agent: "curl/8" }), "medium");
assert.equal(severityOf({ ...quiet, user_agent: "sqlmap/1" }), "high");
assert.equal(severityOf({ ...quiet, uid: "u1" }), "high");
assert.equal(severityOf({ ...quiet, kind: "table", action: "INSERT" }), "high");
assert.equal(severityOf({ ...quiet, kind: "rpc", action: "CALL" }), "medium");
assert.equal(severityOf(quiet, 12), "high", "many touches from one address");
assert.ok(reasonsFor(quiet).every((r) => r.text.length > 0));

// ---- grouping + counts ----------------------------------------------------------------------------
const hits = [
  { ...quiet, id: 1, ip: "1.1.1.1", hits: 5, country: "MY", at: "2026-12-03T04:00:00Z", last_at: "2026-12-03T04:10:00Z" },
  { ...quiet, id: 2, ip: "2.2.2.2", hits: 1, country: "US", user_agent: "sqlmap/1", kind: "rpc", name: "fn_a", at: "2026-12-02T10:00:00Z" },
  { ...quiet, id: 3, ip: "1.1.1.1", hits: 2, country: "MY", at: "2026-12-03T05:00:00Z" },
  { ...quiet, id: 4, ip: "3.3.3.3", uid: "u9", kind: "table", name: "t_a", action: "UPDATE", at: "2026-11-01T00:00:00Z" },
];
assert.equal(hitCount({ hits: 0 }), 1);
assert.equal(hitCount({}), 1);
const byIp = touchesByIp(hits);
assert.equal(byIp[0].ip, "1.1.1.1");
assert.equal(byIp[0].touches, 7);
assert.equal(byIp[0].rows, 2);

const w7 = filterHits(hits, { days: 7 }, NOW);
assert.equal(w7.length, 3, "the 1 November row is outside 7 days");
assert.equal(w7[0].id, 3, "newest first");
assert.equal(filterHits(hits, { days: 90, signedInOnly: true }, NOW).length, 1);
assert.equal(filterHits(hits, { days: 7, kind: "rpc" }, NOW).length, 1);
assert.equal(filterHits(hits, { days: 7, ip: "1.1.1.1" }, NOW).length, 2);
assert.equal(filterHits(hits, { days: 7, q: "SQLMAP" }, NOW).length, 1, "search is case-blind");

const s = summarize(w7, 7, NOW);
assert.equal(s.touches, 8);
assert.equal(s.visitors, 2);
assert.equal(s.repeat, 1, "only 1.1.1.1 has 3+ touches");
assert.equal(s.attackTools, 1);
assert.equal(s.series.length, 7);
assert.equal(s.series[6].day, "2026-12-03");
assert.equal(s.series[6].count, 7);
assert.equal(s.countries[0].key, "MY");

// ---- Malaysia time --------------------------------------------------------------------------------
assert.equal(mytDay(Date.parse("2026-12-03T17:00:00Z")), "2026-12-04", "01:00 MYT is already tomorrow");
assert.equal(fmtMyt(Date.parse("2026-12-03T05:44:04Z")), "3 Dec, 13:44:04 MYT");

// ---- export is safe to open in a spreadsheet -----------------------------------------------------
const evil = { ...quiet, id: 9, name: '=HYPERLINK("http://x")', user_agent: 'a,"b"' };
const csv = toCsv([evil]);
assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`), csv);
assert.ok(csv.includes('"a,""b"""'));
assert.equal(csv.split("\n").length, 2);

assert.equal(placeOf({ city: "Klang", country: "MY", detail: { geo: { region: "10" } } }), "Klang, 10, MY");
assert.equal(placeOf({}), null);

console.log("honeypotView ok");
