// The crawler's "how it works" steps (FIND_ME_SEO) must say what the page says (fm.how* in the locales).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIND_ME_SEO } from "../src/config/findMeCopy.js";

for (const lang of ["ms", "en"]) {
  const { fm } = JSON.parse(readFileSync(new URL(`../src/i18n/locales/${lang}.json`, import.meta.url)));
  const c = FIND_ME_SEO[lang];
  assert.equal(c.h1, `${fm.heroA} ${fm.heroB}`);
  assert.equal(c.intro, fm.heroBody);
  assert.equal(c.howTitle, fm.howTitle);
  assert.deepEqual(c.steps, [1, 2, 3].map((n) => [fm[`how${n}`], fm[`how${n}Sub`].replace("{{max}}", "5")]));
}
assert.equal(FIND_ME_SEO.ms.faq.length, FIND_ME_SEO.en.faq.length);
console.log("findMeCopy: ok");
