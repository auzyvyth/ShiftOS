// "Copy for WhatsApp" (src/utils/listingCopy.js): how the specs/features boxes become
// bullets. The old reader cut every line at every comma, so sentences, auction grades and
// "304PS, 400Nm" were split into broken bullets. Cases below are taken from real listings.
import assert from "node:assert/strict";
import { parseListText, buildCopyText, buildListingFacts } from "../src/utils/listingCopy.js";

const items = (raw) => parseListText(raw).filter((e) => e.kind === "item").map((e) => e.text);
const kinds = (raw) => parseListText(raw).map((e) => e.kind);

// A one-line comma list is still one bullet per item.
assert.deepEqual(items("Sunroof, 360 camera, Leather seats, Blind spot monitor"),
  ["Sunroof", "360 camera", "Leather seats", "Blind spot monitor"]);
assert.deepEqual(items("G-PKG,DIGITAL METER,DIM,BSM,KEYLESS, P/START,PB,BC,AW,"),
  ["G-PKG", "DIGITAL METER", "DIM", "BSM", "KEYLESS", "P/START", "PB", "BC", "AW"]);
assert.deepEqual(items("Panoramic roof, 360 camera, HUD, BSM, alloy wheels."),
  ["Panoramic roof", "360 camera", "HUD", "BSM", "alloy wheels"]);

// Numbers are never cut in half.
for (const keep of [
  "Mileage: 28,595 km", "Black | 28,595 km | Japanese Spec", "Auction grade: (5,A)",
  "Auction grade: 4.5, B", "304PS, 400Nm", "2024, unregistered Japan recond",
  "HONDA CIVIC TYPE R FL5, 866KM", "Adaptive dampers: Comfort, Sport, +R, Individual",
]) assert.deepEqual(items(keep), [keep], keep);
assert.deepEqual(items("235PS at 7,000rpm, 250Nm at 3,700rpm"), ["235PS at 7,000rpm", "250Nm at 3,700rpm"]);

// Sentences stay whole, as written.
for (const s of [
  "Sharp, aggressive, and fully loaded.",
  "Clean, well-maintained example with low mileage. Ready for its next owner.",
  "A low-mileage, highly optioned 992 Carrera ready for immediate enjoyment.",
]) assert.deepEqual(parseListText(s), [{ kind: "text", text: s }], s);

// Markdown lists: one bullet per line, no "• - x", bold becomes WhatsApp bold.
const md = "**Key highlights**\n- Glass sunroof  \n- 18-inch BBS wheels, Michelin tyres\n\n**Selling price: RM895,000**";
assert.deepEqual(parseListText(md), [
  { kind: "heading", text: "*Key highlights*" },
  { kind: "item", text: "Glass sunroof" },
  { kind: "item", text: "18-inch BBS wheels, Michelin tyres" },
  { kind: "gap", text: "" },
  { kind: "heading", text: "*Selling price: RM895,000*" },
]);
assert.deepEqual(kinds("### Key Highlights:\n- HUD"), ["heading", "item"]);
assert.deepEqual(kinds("Key Features:\nPower sunroof"), ["heading", "item"]);

// Blank and divider lines: never first, last or doubled.
assert.deepEqual(kinds("\n━━━━━━━━\nSunroof\n\n\n━━━━\nHUD\n\n"), ["item", "gap", "item"]);
assert.deepEqual(parseListText(null), []);
assert.deepEqual(kinds("Condition: good\n\nOwners: "), ["item"]); // an empty title at the end is dropped
assert.deepEqual(kinds("#SubaruBRZ #BRZS #ZD8"), ["text"]);

// The whole post: no broken bullets, no "#" tags built from sentences.
const post = buildCopyText({
  condition: "recon", year: 2022, brand: "Lexus", model: "IS", selling_price: 230000,
  features: "Sunroof, 360 camera",
  specs: "Black | 28,595 km\nSharp, aggressive, and fully loaded.\nAuction grade: (5,A)",
  options: "Line one.\nLine two.",
});
assert.match(post, /   • Black \| 28,595 km\n   Sharp, aggressive, and fully loaded\.\n   • Auction grade: \(5,A\)/);
assert.match(post, /   Line one\.\n   Line two\./);
assert.match(post, /#lexus #is #sunroof #360camera\n/);
assert.doesNotMatch(post, /• (aggressive|and fully loaded|A\))/);

const facts = buildListingFacts({ year: 2024, brand: "Toyota", model: "GR Yaris", specs: "304PS, 400Nm\n**Equipped with**\n- JBL sound" });
assert.match(facts, /^Specs: 304PS, 400Nm; JBL sound$/m);

console.log("listingCopy: ok");
