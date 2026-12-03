// Usage: node tools/i18n-check.mjs [--strict]
// 1. en.json and ms.json must hold the same keys (plural suffixes _one/_other ignored).
// 2. Every literal t('a.b') / i18n.t('a.b') in src/ must exist in BOTH files.
// Reports only by default; --strict exits 1 on any problem (not wired into `npm test`
// yet: the repo already had a handful of drifted keys when this was added).
import fs from "fs";
import path from "path";

const root = new URL("..", import.meta.url).pathname;
const load = (l) => JSON.parse(fs.readFileSync(path.join(root, `src/i18n/locales/${l}.json`), "utf8"));
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
const base = (k) => k.replace(/_(one|other|zero|few|many|two)$/, "");
const en = new Set(flat(load("en")).map(base));
const ms = new Set(flat(load("ms")).map(base));
// A key that points at a group (t("x.items", { returnObjects: true })) exists when anything lives under it.
const withParents = (set) => new Set([...set].flatMap((k) => k.split(".").map((_, i, a) => a.slice(0, i + 1).join("."))));
const enAll = withParents(en);
const msAll = withParents(ms);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? walk(p) : /\.(jsx?|mjs)$/.test(e.name) ? [p] : [];
});
const used = new Map();
for (const f of walk(path.join(root, "src"))) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/(?<![\w$])(?:i18n\.)?t\(\s*['"]([A-Za-z][\w]*(?:\.[\w]+)+)['"]/g)) {
    if (!used.has(m[1])) used.set(m[1], path.relative(root, f));
  }
}
const onlyEn = [...en].filter((k) => !ms.has(k));
const onlyMs = [...ms].filter((k) => !en.has(k));
const missing = [...used].filter(([k]) => !enAll.has(k) || !msAll.has(k));
console.log(`keys: en ${en.size}, ms ${ms.size} | literal t() keys in src: ${used.size}`);
if (onlyEn.length) console.log(`\nin en only (${onlyEn.length}):\n  ` + onlyEn.join("\n  "));
if (onlyMs.length) console.log(`\nin ms only (${onlyMs.length}):\n  ` + onlyMs.join("\n  "));
if (missing.length) console.log(`\nused in code but missing (${missing.length}):\n  ` + missing.map(([k, f]) => `${k}  (${f})`).join("\n  "));
const bad = onlyEn.length + onlyMs.length + missing.length;
console.log(bad ? `\n${bad} problem(s)` : "\nOK");
if (bad && process.argv.includes("--strict")) process.exit(1);
