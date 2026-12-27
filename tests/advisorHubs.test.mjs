// Run: npm run test:advisorhubs
//
// Advisor hubs (/sales-advisors/...). Rows are shaped like get_advisor_directory(), with the
// messy spellings seen on live profiles on 2026-12-20 ("Penang " with a space, a city typed as
// "Wilayah persekutuan", "Sungai jawi" in lower case, a state left empty).
import {
  ADVISOR_BASE, stateOf, townOf, areasOf, toAdvisor, buildDirectory, resolveHub, hubPaths, hubCrumbs,
  advisorCrumbs, hubFaqs, hubCopy, hubJsonLd, filterOptions, applyFilter, profilePriority, USED, hubLastmod,
} from '../src/utils/advisorHubs.js';

let pass = 0;
const fails = [];
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) pass++;
  else fails.push(`${label}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, label) { if (cond) pass++; else fails.push(label); }

// States and towns
eq(stateOf('Penang ')?.slug, 'pulau-pinang', 'Penang with a trailing space');
eq(stateOf('Pulau Pinang')?.name, 'Pulau Pinang', 'Pulau Pinang');
eq(stateOf('KL')?.slug, 'kuala-lumpur', 'KL');
eq(stateOf('Malacca')?.slug, 'melaka', 'Malacca');
eq(stateOf('Narnia'), null, 'unknown state');
eq(townOf('Sungai jawi'), { slug: 'sungai-jawi', name: 'Sungai Jawi' }, 'town title case + slug');
eq(townOf('Wilayah persekutuan '), null, 'a state name is not a town');
eq(townOf('Seluruh Malaysia'), null, 'the whole country is not a town');
eq(townOf('Seluruh semenanjung Malaysia'), null, 'a region typed as a sentence is not a town (live row 2026-12-20)');
eq(townOf('Lembah Klang')?.slug, 'lembah-klang', 'a named area is kept');
eq(townOf('0123456789'), null, 'a phone number is not a town');
eq(areasOf('Butterworth, Bukit Mertajam dan Seberang Jaya / Penang').map((a) => a.slug),
  ['butterworth', 'bukit-mertajam', 'seberang-jaya'], 'areas split on , dan / and the state dropped');
eq(areasOf('A1,B2,C3,D4,E5,F6,G7,H8,I9,J10').length, 8, 'at most 8 areas');

const R = (o) => ({ slug: 's', name: 'N', avatar_url: 'https://x/a.jpg', dealership: null, brand: null, seller_type: 'broker',
  city: null, state: null, areas: null, job_title: null, full_page: false, verified: false, cars: 1, lastmod: '2026-12-01T00:00:00Z', ...o });
const rows = [
  R({ slug: 'ali', name: 'Ali', brand: 'Proton', city: 'Shah Alam', state: 'Selangor', cars: 4 }),
  R({ slug: 'bala', name: 'Bala', brand: 'Proton', city: 'Shah Alam', state: 'Selangor', cars: 2, full_page: true, areas: 'Klang, Subang Jaya', job_title: 'Senior SA' }),
  R({ slug: 'chong', name: 'Chong', brand: 'Proton', city: 'Wilayah persekutuan ', state: 'Kuala Lumpur', cars: 1 }),
  R({ slug: 'dina', name: 'Dina', brand: 'Perodua', city: 'Ipoh', state: 'Perak', cars: 3, full_page: true }),
  R({ slug: 'eli', name: 'Eli', brand: null, city: 'Sungai jawi', state: 'Penang ', cars: 6 }),
  R({ slug: 'fay', name: 'Fay', brand: 'Proton', city: null, state: null, cars: 2 }),
  R({ slug: 'testsales', name: 'Test', brand: 'Proton', city: 'Shah Alam', state: 'Selangor', cars: 9 }),
  R({ slug: 'gone', name: 'Gone', brand: 'Honda', city: 'Ipoh', state: 'Perak', cars: 0 }),
];

// Lite gets no photo / areas / job title even when the row carries them; Premium does.
const lite = toAdvisor(R({ slug: 'x', areas: 'Klang', job_title: 'SA', avatar_url: 'https://x/a.jpg' }));
eq([lite.avatar, lite.areas.length, lite.jobTitle], [null, 0, null], 'Lite: no photo, areas or title on the hub');
const prem = toAdvisor(rows[1]);
eq(prem.towns.map((t) => t.slug), ['shah-alam', 'klang', 'subang-jaya'], 'Premium appears in home town + each area served');

const dir = buildDirectory(rows, { exclude: ['testsales'] });
eq(dir.advisors.map((a) => a.slug), ['dina', 'bala', 'eli', 'ali', 'fay', 'chong'], 'Premium first, then cars; test + zero-car rows dropped');
eq(dir.brands.map((b) => b.slug), ['proton', 'perodua', USED.slug], 'used & recon last');

const sel = resolveHub(dir, 'proton', 'selangor');
eq(sel.advisors.map((a) => a.slug), ['bala', 'ali'], 'state hub order');
eq(resolveHub(dir, 'proton', 'selangor', 'klang').advisors.map((a) => a.slug), ['bala'], 'only Premium reaches the town it serves');
eq(resolveHub(dir, 'proton', 'kuala-lumpur').state.towns.length, 0, 'a junk city makes no town hub');
eq(resolveHub(dir, 'honda'), null, 'brand with no active advisor -> 404');
eq(resolveHub(dir, 'proton', 'johor'), null, 'empty state -> 404');
eq(resolveHub(dir, 'proton', 'selangor', 'ipoh'), null, 'town in another state -> 404');
eq(resolveHub(dir, 'proton').advisors.length, 4, 'brand hub includes an advisor with no state');

const paths = hubPaths(dir);
ok(paths.includes(ADVISOR_BASE), 'sitemap lists the index');
ok(paths.includes('/sales-advisors/proton/selangor/klang'), 'sitemap lists a Premium service-area town');
ok(paths.includes('/sales-advisors/kereta-terpakai/pulau-pinang/sungai-jawi'), 'sitemap lists the used hub town');
ok(!paths.some((p) => p.includes('honda')), 'no hub without an active advisor');
eq(hubPaths(buildDirectory([])), [], 'no rows (migration not applied yet) -> no hub URLs');
eq(hubLastmod(buildDirectory([R({ slug: 'a', brand: 'Proton', state: 'Perak', lastmod: '2026-12-05T10:00:00Z' }), R({ slug: 'b', brand: 'Proton', state: 'Perak', lastmod: '2026-12-09T10:00:00Z' })]), '/sales-advisors/proton/perak'), '2026-12-09', 'hub lastmod = newest advisor');

// STOCK-VS-CATALOGUE (owner, 2026-12-26): a new-car brand advisor's `cars` includes model cards, so no
// hub with one states a count of cars for sale.
ok(!/cars for sale|\d+ cars?\b/i.test(JSON.stringify([hubCopy(sel, 'en'), hubFaqs(sel, 'en')])), 'new-brand hub claims no car count (EN)');
ok(!/kereta untuk dijual|\d+ kereta/i.test(JSON.stringify([hubCopy(sel), hubFaqs(sel)])), 'new-brand hub claims no car count (BM)');
ok(hubCopy(resolveHub(dir, USED.slug), 'en').description.includes('6 cars for sale'), 'used & recon hub still counts real cars');

// Filter
eq(filterOptions(sel).map((o) => o.key), ['shah-alam', 'klang', 'subang-jaya'], 'state hub filters by town');
eq(applyFilter(sel, 'klang').map((a) => a.slug), ['bala'], 'filter by town');
eq(applyFilter(resolveHub(dir, 'proton'), 'kuala-lumpur').map((a) => a.slug), ['chong'], 'brand hub filters by state');

// Crumbs, copy, schema
const town = resolveHub(dir, 'proton', 'selangor', 'shah-alam');
eq(hubCrumbs(town).map((c) => c.name), ['Drevo', 'Penasihat Jualan', 'Proton', 'Selangor', 'Shah Alam'], 'crumbs');
eq(hubCrumbs(town).at(-1).path, null, 'last crumb has no link');
eq(advisorCrumbs(dir.advisors.find((a) => a.slug === 'eli')).map((c) => c.path),
  ['/', '/sales-advisors', '/sales-advisors/kereta-terpakai', '/sales-advisors/kereta-terpakai/pulau-pinang', '/sales-advisors/kereta-terpakai/pulau-pinang/sungai-jawi', null], 'mini page crumbs');
eq(hubCopy(town).h1, 'Penasihat jualan Proton di Shah Alam, Selangor', 'Malay H1');
ok(!/\b(anda|kat|nak|tak|dah)\b/i.test(JSON.stringify([hubCopy(town), hubFaqs(town)])), 'professional Malay: no pronoun or short forms');
const faqs = hubFaqs(town);
const ld = hubJsonLd(town, town.advisors, faqs, 'https://drevo.my');
eq(ld.map((o) => o['@type']), ['BreadcrumbList', 'ItemList', 'FAQPage'], 'three JSON-LD blocks');
eq(ld[2].mainEntity.map((q) => q.name), faqs.map((f) => f.q), 'FAQPage = the visible FAQs');
const p0 = ld[1].itemListElement[0].item;
eq([p0['@type'], p0.address.addressCountry, p0.address.addressRegion], ['Person', 'MY', 'Selangor'], 'Person with MY address');
ok(!JSON.stringify(ld).match(/telephone|email|streetAddress/), 'no phone, email or street in the schema');
eq(p0.hasOccupation.occupationLocation.map((l) => l.name), ['Shah Alam', 'Klang', 'Subang Jaya'], 'Premium: every town served');
eq(ld[1].itemListElement[1].item.hasOccupation.occupationLocation.map((l) => l.name), ['Shah Alam'], 'Lite: home town only');
eq([profilePriority(prem), profilePriority(lite)], ['0.8', '0.6'], 'sitemap priority');

if (fails.length) {
  console.error(`advisorHubs: ${fails.length} failed, ${pass} passed`);
  for (const f of fails) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`advisorHubs: ${pass} passed`);
