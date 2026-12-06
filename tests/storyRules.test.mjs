// Drevo Stories (STORIES-1): the browser rules (src/utils/storyRules.js) and the database
// (migration 20261206b_dealer_stories.sql) must say the same, or the editor lets a dealer type
// something the save then refuses, or shows a story as ready when the publish will refuse it.
// The expected values below were read from the SQL functions on a local Postgres 16 (2026-12-06).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BANNED_CLAIMS, STORY_MIN_PHOTOS, STORY_MIN_TEXT, STORY_MIN_SECTIONS, STORY_MAX_TEXT, STORY_MAX_PHOTOS, QUOTE_MAX,
  COPY_SHARE_MAX, STORY_STEPS, STORY_AREAS, wordsProblem, costLabelOk, copyShare, storyGates, storyHeadline, monthLabel,
  storyFolder, cleanText,
} from "../src/utils/storyRules.js";

const sql = readFileSync(new URL("../supabase/migrations/20261206b_dealer_stories.sql", import.meta.url), "utf8");

// Same banned-claims list, in the same order.
const sqlList = sql.match(/unnest\(array\[([\s\S]*?)\]\)/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
assert.deepEqual(sqlList, BANNED_CLAIMS, "banned claims match the SQL list");

// Same numbers.
assert.match(sql, /v_usable >= 3 and char_length\(v_text\) >= 200/);
assert.equal(STORY_MIN_PHOTOS, 3);
assert.equal(STORY_MIN_TEXT, 200);
assert.match(sql, /v_backed >= 2/);
assert.equal(STORY_MIN_SECTIONS, 2);
assert.match(sql, /v_copy <= 0\.5/);
assert.equal(COPY_SHARE_MAX, 0.5);
assert.match(sql, /char_length\(dealer_text\) <= 2000/);
assert.equal(STORY_MAX_TEXT, 2000);
assert.match(sql, />= 12 then raise exception 'story_photo_cap'/);
assert.equal(STORY_MAX_PHOTOS, 12);
assert.match(sql, /char_length\(buyer_quote\) <= 300/);
assert.equal(QUOTE_MAX, 300);

// Same steps and areas, and the two loan-revealing steps are in neither.
for (const [key, label] of STORY_STEPS) assert.ok(sql.includes(`'${key}', '${label.replace("'", "''")}'`), `step ${key} in SQL`);
for (const [key, label] of STORY_AREAS) assert.ok(sql.includes(`'${key}', '${label}'`), `area ${key} in SQL`);
assert.ok(!STORY_STEPS.some(([k]) => k === "loan_settlement" || k === "puspakom_b7"));
assert.ok(!/\('?\d+, 'loan_settlement'|'puspakom_b7', '/.test(sql), "SQL step list has no loan step");

// Words: [text, wordsProblem, costLabelOk], as the SQL answered.
const CASES = [
  ["Honda City 1.5 V 2020", "", false], ["Call 012-345 6789", "number", false], ["sold RM85k", "money", false],
  ["Sold for rm 85,000", "money", false], ["Accident-Free unit", "claim", false], ["Bebas Banjir", "claim", false],
  ["Full Warranty included", "claim", false], ["farm3 tractor", "", true], ["Tyres replaced 2026", "", false],
  ["Brake pads", "", true], ["  ", "", false], ["Jaminan kualiti", "claim", false], ["RM 300 polish", "money", false],
  ["Brake pad 300", "", true],
];
for (const [t, problem, labelOk] of CASES) {
  assert.equal(wordsProblem(t), problem, `words: ${t}`);
  assert.equal(costLabelOk(t), labelOk, `label: ${t}`);
}

// Copy share, as the SQL answered.
assert.equal(copyShare("The buyer wanted a family car with room. We changed the tyres before delivery!",
  "we changed the tyres before delivery. Something else entirely here."), 0.5);
assert.equal(copyShare("Short. Tiny.", "Short. Tiny."), 0, "short sentences never count");

// The gates.
const base = {
  won: true, carSold: true, text: "x".repeat(200), photos: [{}, {}, {}], otherTexts: [],
  sections: { inspection: true, handover: true }, consent: { ok_publish: true },
};
assert.ok(storyGates(base).ok, "all four pass");
const why = (d, key) => storyGates(d).gates.find((g) => g.key === key);
assert.equal(why({ ...base, won: false }, "records").ok, false);
assert.equal(why({ ...base, photos: [{}, {}, { shows_buyer: true }] }, "photos_words").ok, false, "a face photo needs the buyer's yes");
assert.ok(why({ ...base, photos: [{}, {}, { shows_buyer: true }], consent: { ok_publish: true, ok_face: true } }, "photos_words").ok);
assert.match(why({ ...base, photos: [{}, {}, { shows_buyer: true }] }, "photos_words").why, /buyer/);
assert.equal(why({ ...base, text: "x".repeat(199) }, "photos_words").ok, false);
assert.equal(why({ ...base, text: "x".repeat(200) + " warranty" }, "photos_words").ok, false);
assert.equal(why({ ...base, signedBy: "Call 0123456789" }, "photos_words").ok, false);
const copied = "We changed the tyres before the handover day. " .repeat(6);
assert.equal(why({ ...base, text: copied, otherTexts: [copied] }, "photos_words").ok, false, "copied paragraph refused");
assert.equal(why({ ...base, sections: { inspection: true } }, "work").ok, false);
assert.equal(why({ ...base, consent: {} }, "consent").ok, false);
assert.equal(why({ ...base, consent: { ok_publish: true, withdrawn_at: "2026-12-01" } }, "consent").ok, false);

// Words shown.
assert.equal(storyHeadline({ car: { brand: "Toyota", model: "Camry", variant: "2.5V" }, days_to_delivery: 11 }),
  "Toyota Camry 2.5V, from first message to the keys in 11 days");
assert.equal(storyHeadline({ car: { brand: "Toyota", model: "Camry" }, days_to_delivery: 0, delivered_month: "2026-10" }),
  "Toyota Camry, delivered Oct 2026");
assert.equal(monthLabel("2026-10"), "Oct 2026");
assert.equal(storyFolder("d", "s"), "deliveries/d/stories/s");
assert.match(sql, /'\^deliveries\/' \|\| s\.dealer_id::text \|\| '\/stories\/'/);
assert.equal(cleanText("  a \t b\n\n\n\nc ", 100), "a b\n\nc");

console.log("storyRules: ok");
