// CMP-PAIRS (owner 2027-01-01): the popular new-car comparisons that have a page of their own for search,
// /compare/<slug>. Everything reads this one list:
//   page      src/pages/ComparePairPage.jsx   (route in App.jsx)
//   crawlers  api/og.js, buildComparePairHtml (vercel.json sends bots there)
//   sitemap   api/sitemap.js
//   links     src/components/ComparePairLinks.jsx (on /compare and on each pair page)
// Words and figures: src/utils/comparePairs.js. Each model needs an entry in config/newCarSeo(More).js,
// because its variants and checked facts come from there, the same as its model page.
export const COMPARE_PAIRS = [
  { slug: 'proton-saga-vs-perodua-bezza', a: ['Proton', 'Saga'], b: ['Perodua', 'Bezza'] },
  { slug: 'perodua-myvi-vs-proton-saga', a: ['Perodua', 'Myvi'], b: ['Proton', 'Saga'] },
  { slug: 'proton-x50-vs-perodua-ativa', a: ['Proton', 'X50'], b: ['Perodua', 'Ativa'] },
  { slug: 'honda-city-vs-toyota-vios', a: ['Honda', 'City'], b: ['Toyota', 'Vios'] },
  { slug: 'proton-s70-vs-honda-city', a: ['Proton', 'S70'], b: ['Honda', 'City'] },
];

export const POPULAR_COMPARE = { ms: 'Perbandingan popular', en: 'Popular comparisons' };

export const comparePairPath = (slug) => `/compare/${slug}`;
export const comparePair = (slug) => COMPARE_PAIRS.find((p) => p.slug === String(slug || '').toLowerCase()) || null;
export const pairName = (p) => `${p.a[0]} ${p.a[1]} vs ${p.b[0]} ${p.b[1]}`;
