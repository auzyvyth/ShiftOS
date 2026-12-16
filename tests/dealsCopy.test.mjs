// OFFERS-1: the /deals words + grouping shared by the crawler render and the sitemap (src/config/dealsCopy.js).
import { readFileSync } from "node:fs";
import { GIFT_NAMES, groupDeals, offersOf, resolveDealsPath, dealsSitemapPaths, modelCopy, brandCopy, indexCopy, dealsPath } from "../src/config/dealsCopy.js";
import { GIFT_KEYS } from "../src/utils/pageSite.js";

let pass = 0, fail = 0;
const is = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else { fail++; console.error(`FAIL ${name}\n  got  ${g}\n  want ${w}`); }
};

// The gift list lives in four places and must match: GIFT_NAMES here, GIFT_KEYS (pageSite.js), GIFTS (offerIcons.jsx).
const icons = readFileSync(new URL("../src/components/offers/offerIcons.jsx", import.meta.url), "utf8");
const parsed = [...icons.matchAll(/\{ key: "(\w+)", en: "([^"]+)"/g)].map((m) => [m[1], m[2]]);
is("gift keys equal GIFT_KEYS", Object.keys(GIFT_NAMES), GIFT_KEYS);
is("gift names equal offerIcons.en", Object.fromEntries(parsed), GIFT_NAMES);

const row = (brand, model, slug, rebate, gifts = [], other = null) => ({ brand, model, slug, full_name: slug, rebate, gifts, other });
const rows = [
  row("Perodua", "Myvi", "a", 3000, ["tint", "dashcam", "fuel"]),
  row("Perodua", "Myvi", "b", 1500, [], "x"),
  row("Perodua", "Myvi", "c", null, ["mats"]),
  row("Proton", "X50", "d", 2000),
  row("Nobrand", "Z", "e", 1),            // a brand we do not list: ignored, like the page
  { brand: "Honda", model: "City", full_name: "no slug", rebate: 1 }, // no slug: ignored
];
const g = groupDeals(rows);
is("brands in platform order", g.map((x) => x.brand), ["Proton", "Perodua"]);
is("counts", g.map((x) => x.count), [1, 3]);
is("model path", dealsPath("Perodua", "Myvi"), "/deals/perodua/myvi");
is("offers sorted: highest rebate first, no rebate last", offersOf(rows, "Perodua", "Myvi").map((o) => o.slug), ["a", "b", "c"]);
is("sitemap lists only pages with offers", dealsSitemapPaths(rows), ["/deals", "/deals/proton", "/deals/proton/x50", "/deals/perodua", "/deals/perodua/myvi"]);
is("sitemap empty with no offers", dealsSitemapPaths([]), []);
is("sitemap empty on junk", dealsSitemapPaths(null), []);
is("resolve index", resolveDealsPath(undefined, undefined, rows).brand, null);
is("resolve brand", resolveDealsPath("perodua", undefined, rows).brand, "Perodua");
is("resolve model (case + slug)", resolveDealsPath("perodua", "MYVI", rows).model, "Myvi");
is("brand with no offers is a 404", resolveDealsPath("honda", undefined, rows), null);
is("unknown brand is a 404", resolveDealsPath("nobrand", undefined, rows), null);
is("model with no offers is a 404", resolveDealsPath("perodua", "axia", rows), null);
is("a malformed escape is a 404, not an error", resolveDealsPath("%E0%A4%A", undefined, rows), null);
is("a malformed model escape is a 404", resolveDealsPath("perodua", "%E0%A4%A", rows), null);

// Words: only numbers that are in the rows, never the banned phrases, never a km.
const mc = modelCopy("Perodua", "Myvi", offersOf(rows, "Perodua", "Myvi"));
is("model title", mc.title, "Perodua Myvi offers from sales advisors | Drevo");
is("model intro quotes the rows", mc.intro, "3 advisors list an offer on the Perodua Myvi. Rebates up to RM 3,000, depending on the advisor. Gifts include Tinted glass, Dashcam and Full tank.");
const all = [mc, brandCopy("Perodua", g[1]), indexCopy(g), indexCopy([])].map((c) => JSON.stringify(c)).join(" ");
is("no banned words", /best deal|real offer|top deal|\bkm\b/i.test(all), false);
is("descriptions fit", [mc.description, brandCopy("Perodua", g[1]).description, indexCopy(g).description].every((d) => d.length <= 160), true);
is("one advisor reads right", modelCopy("Proton", "X50", offersOf(rows, "Proton", "X50")).intro, "1 advisor lists an offer on the Proton X50. Rebates up to RM 2,000.");

console.log(`dealsCopy: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
