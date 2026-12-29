// NEWCAR-SEO: everything the search-ready new-car page says, built from the database rows plus
// src/config/newCarSeo.js. The app (NewCarModelPage) and the crawler page (api/og.js) both call
// this, so a search engine reads exactly what a buyer reads. Pure JS: no React, no browser.
import { SEO_MODELS } from "../config/newCarSeo.js";
import { slugPart, rm, fmtDate, newModelPath } from "./newCars.js";
import { monthlyPayment, defaultEir, DEFAULT_LOAN_RATIO } from "./financing.js";

export const SEO_TENURES = [7, 9];

export const seoConfig = (brandSlug, modelSlug) =>
  SEO_MODELS[`${String(brandSlug || "").toLowerCase()}/${String(modelSlug || "").toLowerCase()}`] || null;

export const seoPath = (cfg, lang) => `${lang === "en" ? "/en" : ""}${newModelPath(cfg.brand, cfg.model)}`;

// The year in the title is the current Malaysian year; the page also says when the figures were checked.
export const myDateISO = (now = Date.now()) => new Date(now + 8 * 3600e3).toISOString().slice(0, 10);

export const dbModels = (cfg) => [...new Set(cfg.variants.map((v) => v.dbModel))];

// The brand's new_car_models rows in, this page's variants out, in the config's order. A variant the
// database no longer has (switched off in the console) is not shown.
export function seoRows(cfg, brandRows) {
  return cfg.variants.map((v) => {
    const r = (brandRows || []).find((x) => x.is_active !== false && slugPart(x.model) === slugPart(v.dbModel) && x.variant === v.dbVariant);
    if (!r) return null;
    const specs = { ...(r.specs || {}), ...v.specs };
    delete specs.price_status;
    return { ...r, model: cfg.model, dbModel: v.dbModel, variant: v.label, price_sabah_sarawak: r.price_sabah_sarawak ?? v.east ?? null, effective_from: v.from || r.effective_from, specs };
  }).filter(Boolean);
}

// One list of advisors for a page that covers two database models (S70 and S70 RS). Each advisor
// keeps their card for each, so a tap on an RS price opens the chat about their RS card.
export function mergeAdvisors(byModel) {
  const out = new Map();
  for (const [model, list] of byModel) {
    for (const a of list || []) {
      if (!a?.slug) continue;
      const prev = out.get(a.slug);
      if (!prev) out.set(a.slug, { ...a, cards: a.card_id ? { [model]: a.card_id } : {} });
      else if (a.card_id) { prev.cards[model] = a.card_id; prev.card_id = prev.card_id || a.card_id; }
    }
  }
  return [...out.values()];
}

export const advisorCard = (a, dbModel) => a?.cards?.[dbModel] || a?.card_id || null;

export function seoMonthly(cfg, price, years) {
  if (!price) return null;
  const rate = defaultEir({ condition: "new", brand: cfg.brand });
  return Math.round(monthlyPayment(price * DEFAULT_LOAN_RATIO, rate, years * 12));
}

const listWords = (xs, and) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}` : xs[0] || "");

// All words and tables for one language.
export function seoContent(cfg, rows, lang = "ms", today = myDateISO()) {
  const ms = lang !== "en";
  const t = (m, e) => (ms ? m : e);
  const year = today.slice(0, 4);
  const name = `${cfg.brand} ${cfg.model}`;
  const rate = defaultEir({ condition: "new", brand: cfg.brand });
  const down = Math.round((1 - DEFAULT_LOAN_RATIO) * 100);
  const checked = fmtDate(cfg.checked, lang);
  const pens = rows.map((r) => Number(r.price_peninsular)).filter((n) => n > 0);
  const easts = rows.map((r) => Number(r.price_sabah_sarawak)).filter((n) => n > 0);
  const from = pens.length ? Math.min(...pens) : null;
  const top = pens.length ? Math.max(...pens) : null;
  const eastFrom = easts.length ? Math.min(...easts) : null;
  const names = rows.map((r) => r.variant);
  const n = rows.length;

  const prices = rows.map((r) => {
    const pen = Number(r.price_peninsular) || null;
    return {
      variant: r.variant,
      pen,
      east: Number(r.price_sabah_sarawak) || null,
      monthly: SEO_TENURES.map((y) => seoMonthly(cfg, pen, y)),
    };
  });
  const fromMonthly = seoMonthly(cfg, from, 9);

  // The compare table only holds while the rows are the configured list, in order.
  const keep = cfg.variants.map((v) => rows.some((r) => r.variant === v.label));
  const pick = (list) => list.filter((_, i) => keep[i]);
  const compare = cfg.compare.map((c) => ({ label: t(c.ms, c.en), values: pick(ms && c.ms_v ? c.ms_v : c.v) }));
  const size = cfg.size.map((s) => ({ label: t(s.ms, s.en), value: s.v }));
  const promos = cfg.promos.filter((p) => today <= p.until).map((p) => t(p.ms, p.en));

  const priceList = listWords(prices.map((p) => `${p.variant} ${rm(p.pen)}`), t("dan", "and"));
  const eastList = listWords(prices.filter((p) => p.east).map((p) => `${p.variant} ${rm(p.east)}`), t("dan", "and"));

  const faqs = [
    {
      q: t(`Berapa harga ${name} ${year}?`, `How much is the ${name} in ${year}?`),
      a: t(`Di Semenanjung Malaysia, ${priceList}. Semua harga atas jalan tanpa insurans, disemak pada ${checked}.`,
        `In Peninsular Malaysia: ${priceList}. All prices are on the road without insurance, checked on ${checked}.`),
    },
    eastList && {
      q: t(`Berapa harga ${name} di Sabah dan Sarawak?`, `What does the ${name} cost in Sabah and Sarawak?`),
      a: t(`Harga untuk Malaysia Timur: ${eastList}. Untuk Labuan dan Langkawi, tanya penasihat kerana kami belum mengesahkan harganya.`,
        `East Malaysia prices: ${eastList}. For Labuan and Langkawi, ask an advisor: we have not confirmed those prices.`),
    },
    fromMonthly && {
      q: t(`Berapa ansuran bulanan ${name}?`, `What is the monthly instalment for the ${name}?`),
      a: t(`Anggaran ansuran ${names[0]} ialah ${rm(prices[0].monthly[0])} sebulan untuk 7 tahun atau ${rm(prices[0].monthly[1])} sebulan untuk 9 tahun, dengan bayaran pendahuluan ${down}% dan kadar faedah efektif (EIR) ${rate}% setahun. Kadar sebenar ditentukan oleh bank.`,
        `The estimate for the ${names[0]} is ${rm(prices[0].monthly[0])} a month over 7 years or ${rm(prices[0].monthly[1])} a month over 9 years, with ${down}% down and an effective interest rate (EIR) of ${rate}% a year. The bank sets your actual rate.`),
    },
    {
      q: t(`${name} ada berapa varian?`, `How many variants does the ${name} have?`),
      a: t(`${n} varian: ${listWords(names, "dan")}. Lite dan Prime menggunakan enjin 1.5L biasa, manakala RS Premium dan RS Sportline menggunakan enjin 1.5L turbo.`,
        `${n} variants: ${listWords(names, "and")}. The Lite and Prime use the 1.5L non-turbo engine; the RS Premium and RS Sportline use the 1.5L turbo.`),
    },
    {
      q: t("Apa beza enjin dan kotak gear antara Lite, Prime dan S70 RS?", "How do the engines and gearboxes differ between the Lite, Prime and S70 RS?"),
      a: t("Lite dan Prime: enjin 1.5L 120 PS dan 150 Nm dengan transmisi CVT. S70 RS: enjin 1.5L turbo 181 PS dan 290 Nm dengan transmisi dua klac (DCT) 7 kelajuan.",
        "Lite and Prime: a 1.5L engine with 120 PS and 150 Nm and a CVT. S70 RS: a 1.5L turbo with 181 PS and 290 Nm and a 7-speed dual clutch (DCT)."),
    },
    {
      q: t(`Adakah ${name} mempunyai ADAS?`, `Does the ${name} have ADAS?`),
      a: t("S70 RS Premium dan Sportline dilengkapi ADAS dan kamera 540°. Lite dan Prime tiada brek kecemasan automatik, tetapi ada pemantau titik buta, amaran trafik belakang dan 6 beg udara.",
        "The S70 RS Premium and Sportline have ADAS and a 540° camera. The Lite and Prime have no autonomous emergency braking, but they do have blind spot monitoring, rear cross traffic alert and 6 airbags."),
    },
    {
      q: t("S70 1.5TD Executive, Premium dan Flagship masih dijual?", "Are the S70 1.5TD Executive, Premium and Flagship still sold?"),
      a: t("Untuk turbo, pilihan baharu ialah S70 RS Premium dan RS Sportline (dilancarkan Disember 2026). Kalau anda jumpa unit 1.5TD lama, tanya penasihat tentang tahun dibuat dan baki stok.",
        "For turbo power, the current choices are the S70 RS Premium and RS Sportline (launched December 2026). If you come across an older 1.5TD unit, ask the advisor about its build year and how many are left."),
    },
    {
      q: t(`Apa warna ${name} yang ada?`, `What colours does the ${name} come in?`),
      a: t(`${listWords(cfg.colours, "dan")}. Stok warna berbeza mengikut bilik pameran, jadi sahkan dengan penasihat.`,
        `${listWords(cfg.colours, "and")}. Colour stock differs between showrooms, so confirm with the advisor.`),
    },
    {
      q: t(`Berapa lama waranti ${name}?`, `How long is the ${name} warranty?`),
      a: t("Waranti 5 tahun tanpa had perbatuan, serta 6 servis dengan upah percuma. Tertakluk kepada terma Proton.",
        "A 5-year, unlimited mileage warranty and 6 services with free labour. Proton's terms apply."),
    },
    {
      q: t(`Macam mana nak booking ${name}?`, `How do I book a ${name}?`),
      a: t("Pilih varian dan warna di halaman ini, kemudian WhatsApp salah seorang penasihat. Bayar hanya ke akaun syarikat rasmi atau di kaunter bilik pameran, jangan ke akaun peribadi penasihat, dan minta resit.",
        "Choose the variant and colour on this page, then WhatsApp one of the advisors. Pay only into the official company account or at the showroom counter, never to an advisor's personal account, and ask for a receipt."),
    },
    {
      q: t("Dokumen apa diperlukan untuk mohon loan?", "What documents do I need for a car loan?"),
      a: t("Biasanya bank minta salinan MyKad, lesen memandu, slip gaji 3 bulan dan penyata bank. Kalau berniaga sendiri, sediakan pendaftaran SSM dan penyata bank perniagaan. Senarai sebenar bergantung kepada bank.",
        "Banks usually ask for a copy of your MyKad, driving licence, 3 months of payslips and bank statements. If you run a business, have your SSM registration and business bank statements ready. The exact list depends on the bank."),
    },
    promos.length && {
      q: t(`Ada promosi ${name} sekarang?`, `Is there a ${name} promotion now?`),
      a: promos.join(" "),
    },
  ].filter(Boolean);

  return {
    lang,
    year,
    name,
    title: t(`Harga ${name} ${year}: Varian, Ansuran & Spesifikasi | Drevo`, `${name} Price ${year} Malaysia: Variants, Monthly & Specs | Drevo`),
    description: t(`Harga ${name} ${year} dari ${rm(from)} di Semenanjung. ${n} varian: ${listWords(names, "dan")}. Semak ansuran bulanan, spesifikasi, warna dan soalan lazim.`,
      `${name} ${year} price from ${rm(from)} in Peninsular Malaysia. ${n} variants: ${listWords(names, "and")}. Monthly instalments, specs, colours and FAQ.`),
    h1: t(`Harga ${name} ${year}`, `${name} Price ${year}`),
    intro: t(`${name} ${year} bermula ${rm(from)} di Semenanjung${eastFrom ? ` dan ${rm(eastFrom)} di Sabah dan Sarawak` : ""}, harga atas jalan tanpa insurans, sehingga ${rm(top)} untuk varian tertinggi. Ada dua pilihan enjin: 1.5L biasa untuk Lite dan Prime, dan 1.5L turbo untuk S70 RS. Harga rasmi ditetapkan Proton, jadi yang membezakan ialah penasihat jualan. Banding varian di bawah, kemudian mesej penasihat terus.`,
      `The ${year} ${name} starts at ${rm(from)} in Peninsular Malaysia${eastFrom ? ` and ${rm(eastFrom)} in Sabah and Sarawak` : ""}, on the road without insurance, and goes up to ${rm(top)}. There are two engines: a 1.5L for the Lite and Prime, and a 1.5L turbo for the S70 RS. Proton sets the price, so what differs is the sales advisor. Compare the variants below, then message an advisor.`),
    priceH: t(`Senarai harga ${name} ${year}`, `${name} ${year} price list`),
    cols: {
      variant: t("Varian", "Variant"), pen: t("Semenanjung", "Peninsular"), east: t("Sabah / Sarawak", "Sabah / Sarawak"),
      mo: (y) => t(`Sebulan (${y} thn)`, `Monthly (${y} yrs)`),
    },
    priceRows: prices,
    priceNote: t(`Atas jalan tanpa insurans. Ansuran ialah anggaran untuk harga Semenanjung: pendahuluan ${down}%, EIR ${rate}% setahun. Disemak pada ${checked}.`,
      `On the road without insurance. Monthly figures are estimates on the Peninsular price: ${down}% down, EIR ${rate}% a year. Checked on ${checked}.`),
    ask: t("Tanya penasihat", "Ask an advisor"),
    promoH: t("Promosi semasa", "Current promotions"),
    promos,
    compareH: t(`Spesifikasi ${name}: banding varian`, `${name} specs: compare variants`),
    variantNames: names,
    compare,
    sizeH: t("Saiz dan kapasiti", "Size and capacity"),
    size,
    sizeNote: t(cfg.sizeNote.ms, cfg.sizeNote.en),
    faqH: t(`Soalan lazim ${name}`, `${name} questions and answers`),
    faqs,
    relatedH: t(`Model ${cfg.brand} lain`, `Other ${cfg.brand} models`),
    sourcesH: t("Sumber harga dan spesifikasi", "Price and spec sources"),
    sources: cfg.sources,
    otherLang: { href: seoPath(cfg, ms ? "en" : "ms"), label: ms ? "Read in English" : "Baca dalam Bahasa Melayu" },
  };
}

// Breadcrumb, the car with its price range, and the FAQ, for search and answer engines.
export function seoJsonLd(cfg, content, rows, site, image) {
  const url = `${site}${seoPath(cfg, content.lang)}`;
  const pens = rows.map((r) => Number(r.price_peninsular)).filter((n) => n > 0);
  const crumbs = [
    { name: "Drevo", item: site },
    { name: cfg.brand, item: `${site}/new-cars/${slugPart(cfg.brand)}` },
    { name: cfg.model, item: url },
  ];
  return [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })) },
    pens.length ? {
      "@context": "https://schema.org", "@type": "Car", name: content.name, url,
      brand: { "@type": "Brand", name: cfg.brand }, model: cfg.model, bodyType: cfg.bodyType,
      itemCondition: "https://schema.org/NewCondition", description: content.description, ...(image ? { image } : {}),
      offers: { "@type": "AggregateOffer", priceCurrency: "MYR", lowPrice: Math.min(...pens), highPrice: Math.max(...pens), offerCount: pens.length },
    } : null,
    { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: content.lang === "ms" ? "ms-MY" : "en-MY", mainEntity: content.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ].filter(Boolean);
}

export const seoAlternates = (cfg, site) => [
  { lang: "ms-MY", href: `${site}${seoPath(cfg, "ms")}` },
  { lang: "en-MY", href: `${site}${seoPath(cfg, "en")}` },
  { lang: "x-default", href: `${site}${seoPath(cfg, "ms")}` },
];
