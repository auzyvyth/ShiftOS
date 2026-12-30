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

// Variants that share a value, in page order: [[value, [names]]]. Variants without it are left out.
function groups(rows, value) {
  const out = new Map();
  for (const r of rows) {
    const v = value(r);
    if (!v) continue;
    if (!out.has(v)) out.set(v, []);
    out.get(v).push(r.variant);
  }
  return [...out];
}

// "Semua varian: X." when every variant shares it, else "A dan B: X. C: Y."
function perVariant(rows, value, ms) {
  const g = groups(rows, value);
  if (!g.length) return "";
  if (g.length === 1 && g[0][1].length === rows.length) return `${ms ? "Semua varian" : "All variants"}: ${g[0][0]}.`;
  return g.map(([v, names]) => `${listWords(names, ms ? "dan" : "and")}: ${v}.`).join(" ");
}

// One spec column per variant, from the variant facts. A line nobody has is left out.
function factCompare(rows, facts, lang) {
  const ms = lang !== "en";
  const t = (m, e) => (ms ? m : e);
  const yes = (x) => (x ? t("Ada", "Yes") : null);
  const unit = (x, u) => (x == null ? null : `${typeof x === "object" ? x[lang] : x.toLocaleString("en-MY")} ${u}`);
  const lines = [
    [t("Enjin", "Engine"), (f) => f.engine?.[lang]],
    [t("Kuasa", "Power"), (f) => unit(f.power, "PS")],
    [t("Tork", "Torque"), (f) => unit(f.torque, "Nm")],
    [t("Kotak gear", "Gearbox"), (f) => f.gearbox?.[lang]],
    [t("Pemacu", "Drive"), (f) => f.drive],
    [t("Bateri", "Battery"), (f) => unit(f.battery, "kWh")],
    [t("Jarak elektrik", "Electric range"), (f) => f.range && `${f.range.km.toLocaleString("en-MY")} km${f.range.cycle ? ` (${f.range.cycle})` : ""}`],
    [t("Cas AC", "AC charging"), (f) => unit(f.ac, "kW")],
    [t("Cas DC", "DC charging"), (f) => unit(f.dc, "kW")],
    [t("0-100 km/j", "0-100 km/h"), (f) => unit(f.zero, t("saat", "s"))],
    [t("Jimat minyak (angka pembuat)", "Fuel use (maker's figure)"), (f) => f.fuel],
    [t("Saiz rim", "Wheels"), (f) => f.wheels],
    [t("Skrin tengah", "Centre screen"), (f) => f.screen],
    [t("Tempat duduk", "Seats"), (f) => f.seats && String(f.seats)],
    [t("Beg udara", "Airbags"), (f) => f.airbags && String(f.airbags)],
    ["ADAS", (f) => yes(f.adas)],
    [t("Kamera", "Camera"), (f) => (f.camera === "360" ? "360°" : f.camera ? t("Undur", "Reverse") : null)],
    ["Apple CarPlay", (f) => (f.carplay === "wireless" ? t("Tanpa wayar", "Wireless") : yes(f.carplay))],
    ["Sunroof", (f) => yes(f.sunroof)],
    [t("But elektrik", "Powered tailgate"), (f) => yes(f.tailgate)],
    [t("Tempat duduk berventilasi", "Ventilated seats"), (f) => yes(f.vent)],
    ["Dashcam", (f) => yes(f.dashcam)],
    ["ASEAN NCAP", (f) => f.ncap && f.ncap.replace("stars", t("bintang", "stars"))],
  ];
  return lines.map(([label, value]) => {
    const values = rows.map((r) => value(facts(r)) || null);
    return values.some(Boolean) ? { label, values: values.map((v) => v || "-") } : null;
  }).filter(Boolean);
}

function factSize(rows, facts, lang) {
  const t = (m, e) => (lang !== "en" ? m : e);
  return [
    [t("Panjang", "Length"), "length", "mm"],
    [t("Lebar", "Width"), "width", "mm"],
    [t("Tinggi", "Height"), "height", "mm"],
    [t("Jarak roda", "Wheelbase"), "wheelbase", "mm"],
    [t("Jarak dari tanah", "Ground clearance"), "clearance", "mm"],
    [t("Ruang but", "Boot"), "boot", "L"],
    [t("Tangki minyak", "Fuel tank"), "tank", "L"],
  ].map(([label, key, u]) => {
    const all = [...new Set(rows.map((r) => facts(r)[key]).filter(Boolean))].sort((a, b) => a - b);
    if (!all.length) return null;
    const n = (x) => x.toLocaleString("en-MY");
    return { label, value: `${n(all[0])}${all.length > 1 ? ` ${t("hingga", "to")} ${n(all[all.length - 1])}` : ""} ${u}` };
  }).filter(Boolean);
}

// The questions the spec sheet can answer. Nothing is asked that the figures can't answer.
function factFaqs(cfg, rows, facts, lang) {
  const ms = lang !== "en";
  const t = (m, e) => (ms ? m : e);
  const name = `${cfg.brand} ${cfg.model}`;
  const f = facts;
  const out = [];
  const add = (q, a) => { if (a) out.push({ q, a }); };
  add(t(`Berapa kuasa ${name}?`, `How much power does the ${name} have?`), perVariant(rows, (r) => {
    const x = f(r);
    const val = (v, u) => (v == null ? null : `${typeof v === "object" ? v[lang] : v} ${u}`);
    return [listWords([val(x.power, "PS"), val(x.torque, "Nm")].filter(Boolean), t("dan", "and")), (x.power || x.torque) && x.gearbox?.[lang]].filter(Boolean).join(", ");
  }, ms));
  const range = perVariant(rows, (r) => {
    const x = f(r);
    if (!x.range) return "";
    return `${x.range.km} km${x.range.cycle ? ` (${x.range.cycle})` : ""}${x.battery ? t(`, bateri ${x.battery} kWh`, `, ${x.battery} kWh battery`) : ""}`;
  }, ms);
  add(t(`Berapa jauh ${name} boleh pergi dengan sekali cas?`, `How far does the ${name} go on one charge?`),
    range && `${range} ${t("Jarak sebenar bergantung pada kelajuan, penyaman udara dan cara memandu.", "Real range depends on speed, air-conditioning and how you drive.")}`);
  add(t(`Berapa kelajuan cas ${name}?`, `How fast does the ${name} charge?`), perVariant(rows, (r) => {
    const x = f(r);
    return [x.ac && `AC ${t("sehingga", "up to")} ${x.ac} kW`, x.dc && `DC ${t("sehingga", "up to")} ${x.dc} kW`].filter(Boolean).join(", ");
  }, ms));
  const fuel = perVariant(rows, (r) => f(r).fuel, ms);
  add(t(`Berapa jimat minyak ${name}?`, `How fuel efficient is the ${name}?`),
    fuel && `${fuel} ${t("Ini angka yang dinyatakan pembuat; penggunaan sebenar bergantung pada jalan dan cara memandu.", "These are the maker's figures; real use depends on the road and how you drive.")}`);
  const adas = rows.filter((r) => f(r).adas).map((r) => r.variant);
  add(t(`Adakah ${name} mempunyai ADAS?`, `Does the ${name} have ADAS?`), adas.length && (adas.length === rows.length
    ? t("Ya, semua varian disenaraikan dengan ciri bantuan pemanduan (ADAS). Tanya penasihat fungsi mana yang ada pada varian pilihan anda.", "Yes, every variant is listed with driver assistance (ADAS). Ask the advisor which functions your variant has.")
    : t(`${listWords(adas, "dan")} disenaraikan dengan ciri bantuan pemanduan (ADAS). Untuk varian lain, tanya penasihat apa yang termasuk.`, `${listWords(adas, "and")} ${adas.length > 1 ? "are" : "is"} listed with driver assistance (ADAS). For the other variants, ask the advisor what is included.`)));
  const hasBoot = rows.some((r) => f(r).boot);
  add(hasBoot ? t(`Berapa tempat duduk dan ruang but ${name}?`, `How many seats and how big is the boot of the ${name}?`) : t(`Berapa tempat duduk ${name}?`, `How many seats does the ${name} have?`),
    perVariant(rows, (r) => [
      f(r).seats && t(`${f(r).seats} tempat duduk`, `${f(r).seats} seats`),
      f(r).boot && t(`ruang but ${f(r).boot} L`, `${f(r).boot} L boot`),
    ].filter(Boolean).join(", "), ms));
  return out;
}

// "All variants use ..." / "A and B use ...; C uses ...", from the engine facts.
function engineLine(rows, facts, lang) {
  const ms = lang !== "en";
  const g = groups(rows, (r) => {
    const e = facts(r).engine;
    if (!e) return "";
    if (e.kind === "ev") return ms ? "motor elektrik sepenuhnya" : "a fully electric motor";
    return ms ? `enjin ${e.ms}` : `${/^8|^11/.test(e.en) ? "an" : "a"} ${e.en} engine`;
  });
  if (!g.length) return "";
  if (g.length === 1 && g[0][1].length === rows.length) {
    return rows.length === 1
      ? (ms ? `Ia menggunakan ${g[0][0]}.` : `It uses ${g[0][0]}.`)
      : (ms ? `Semua varian menggunakan ${g[0][0]}.` : `All variants use ${g[0][0]}.`);
  }
  return g.map(([v, names]) => (ms ? `${listWords(names, "dan")} menggunakan ${v}.` : `${listWords(names, "and")} ${names.length > 1 ? "use" : "uses"} ${v}.`)).join(" ");
}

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

  const byLabel = Object.fromEntries(cfg.variants.map((v) => [v.label, v.facts || {}]));
  const facts = (r) => byLabel[r.variant] || {};
  // Makers publish on-the-road prices without insurance, except where the config says retail (BYD).
  const retail = cfg.basis === "retail";
  const basis = retail
    ? t("harga runcit disyorkan sebelum yuran pendaftaran dan insurans", "recommended retail price before registration fees and insurance")
    : t("atas jalan tanpa insurans", "on the road without insurance");
  const note = cfg.note ? ` ${t(cfg.note.ms, cfg.note.en)}` : "";
  const engines = cfg.enginesLine ? t(cfg.enginesLine.ms, cfg.enginesLine.en) : engineLine(rows, facts, lang);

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
  const compare = cfg.compare
    ? cfg.compare.map((c) => ({ label: t(c.ms, c.en), values: pick(ms && c.ms_v ? c.ms_v : c.v) }))
    : factCompare(rows, facts, lang);
  const size = cfg.size ? cfg.size.map((s) => ({ label: t(s.ms, s.en), value: s.v })) : factSize(rows, facts, lang);
  const promos = (cfg.promos || []).filter((p) => today <= p.until).map((p) => t(p.ms, p.en));

  const firstPriced = prices.find((p) => p.pen);
  const priceList = listWords(prices.filter((p) => p.pen).map((p) => `${p.variant} ${rm(p.pen)}`), t("dan", "and"));
  const eastList = listWords(prices.filter((p) => p.east).map((p) => `${p.variant} ${rm(p.east)}`), t("dan", "and"));

  const warranty = cfg.warrantyText ? t(cfg.warrantyText.ms, cfg.warrantyText.en) : (() => {
    const w = perVariant(rows, (r) => facts(r).warranty?.[lang], ms);
    return w && `${w} ${t(`Tertakluk kepada terma ${cfg.brand}.`, `${cfg.brand}'s terms apply.`)}`;
  })();
  const faqs = [
    priceList && {
      q: t(`Berapa harga ${name} ${year}?`, `How much is the ${name} in ${year}?`),
      a: t(`Di Semenanjung Malaysia, ${priceList}. Semua harga ${retail ? "ialah " : ""}${basis}, disemak pada ${checked}.`,
        `In Peninsular Malaysia: ${priceList}. All prices are ${retail ? "recommended retail prices before registration fees and insurance" : basis}, checked on ${checked}.`) + note,
    },
    eastList && {
      q: t(`Berapa harga ${name} di Sabah dan Sarawak?`, `What does the ${name} cost in Sabah and Sarawak?`),
      a: t(`Harga untuk Malaysia Timur: ${eastList}. Untuk Labuan dan Langkawi, tanya penasihat kerana kami belum mengesahkan harganya.`,
        `East Malaysia prices: ${eastList}. For Labuan and Langkawi, ask an advisor: we have not confirmed those prices.`),
    },
    firstPriced && {
      q: t(`Berapa ansuran bulanan ${name}?`, `What is the monthly instalment for the ${name}?`),
      a: t(`Anggaran ansuran ${firstPriced.variant} ialah ${rm(firstPriced.monthly[0])} sebulan untuk 7 tahun atau ${rm(firstPriced.monthly[1])} sebulan untuk 9 tahun, dengan bayaran pendahuluan ${down}% dan kadar faedah efektif (EIR) ${rate}% setahun. Kadar sebenar ditentukan oleh bank.`,
        `The estimate for the ${firstPriced.variant} is ${rm(firstPriced.monthly[0])} a month over 7 years or ${rm(firstPriced.monthly[1])} a month over 9 years, with ${down}% down and an effective interest rate (EIR) of ${rate}% a year. The bank sets your actual rate.`),
    },
    {
      q: t(`${name} ada berapa varian?`, `How many variants does the ${name} have?`),
      a: [t(`${n} varian: ${listWords(names, "dan")}.`, `${n} ${n === 1 ? "variant" : "variants"}: ${listWords(names, "and")}.`),
        cfg.variantsMore ? t(cfg.variantsMore.ms, cfg.variantsMore.en) : engines].filter(Boolean).join(" "),
    },
    ...(cfg.faqs ? cfg.faqs.map((x) => ({ q: t(x.q.ms, x.q.en), a: t(x.a.ms, x.a.en) })) : factFaqs(cfg, rows, facts, lang)),
    cfg.colours.length > 0 && {
      q: t(`Apa warna ${name} yang ada?`, `What colours does the ${name} come in?`),
      a: t(`${listWords(cfg.colours, "dan")}. Warna boleh berbeza mengikut varian dan stok bilik pameran, jadi sahkan dengan penasihat.`,
        `${listWords(cfg.colours, "and")}. Colours can differ by variant and by showroom stock, so confirm with the advisor.`),
    },
    warranty && { q: t(`Berapa lama waranti ${name}?`, `How long is the ${name} warranty?`), a: warranty },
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

  const hasGap = !cfg.compare && compare.some((r) => r.values.includes("-"));
  return {
    lang,
    year,
    name,
    title: t(`Harga ${name} ${year}: Varian, Ansuran & Spesifikasi | Drevo`, `${name} Price ${year} Malaysia: Variants, Monthly & Specs | Drevo`),
    description: t(`Harga ${name} ${year} dari ${rm(from)} di Semenanjung. ${n} varian: ${listWords(names, "dan")}. Semak ansuran bulanan, spesifikasi, warna dan soalan lazim.`,
      `${name} ${year} price from ${rm(from)} in Peninsular Malaysia. ${n} variants: ${listWords(names, "and")}. Monthly instalments, specs, colours and FAQ.`),
    h1: t(`Harga ${name} ${year}`, `${name} Price ${year}`),
    intro: [
      t(`${name} ${year} bermula ${rm(from)} di Semenanjung${eastFrom ? ` dan ${rm(eastFrom)} di Sabah dan Sarawak` : ""}, ${retail ? "" : "harga "}${basis}${top > from ? `, sehingga ${rm(top)} untuk varian tertinggi` : ""}.`,
        `The ${year} ${name} starts at ${rm(from)} in Peninsular Malaysia${eastFrom ? ` and ${rm(eastFrom)} in Sabah and Sarawak` : ""}, ${basis}${top > from ? `, and goes up to ${rm(top)}` : ""}.`),
      engines,
      t(`Harga rasmi ditetapkan ${cfg.brand}, jadi yang membezakan ialah penasihat jualan. ${n > 1 ? "Banding varian" : "Semak spesifikasi"} di bawah, kemudian mesej penasihat terus.`,
        `${cfg.brand} sets the price, so what differs is the sales advisor. ${n > 1 ? "Compare the variants" : "Check the specs"} below, then message an advisor.`),
    ].filter(Boolean).join(" "),
    priceH: t(`Senarai harga ${name} ${year}`, `${name} ${year} price list`),
    cols: {
      variant: t("Varian", "Variant"), pen: t("Semenanjung", "Peninsular"), east: t("Sabah / Sarawak", "Sabah / Sarawak"),
      mo: (y) => t(`Sebulan (${y} thn)`, `Monthly (${y} yrs)`),
    },
    priceRows: prices,
    priceNote: t(`${basis[0].toUpperCase()}${basis.slice(1)}. Ansuran ialah anggaran untuk harga Semenanjung: pendahuluan ${down}%, EIR ${rate}% setahun. Disemak pada ${checked}.`,
      `${basis[0].toUpperCase()}${basis.slice(1)}. Monthly figures are estimates on the Peninsular price: ${down}% down, EIR ${rate}% a year. Checked on ${checked}.`) + note,
    ask: t("Tanya penasihat", "Ask an advisor"),
    promoH: t("Promosi semasa", "Current promotions"),
    promos,
    compareH: t(`Spesifikasi ${name}: banding varian`, `${name} specs: compare variants`),
    variantNames: names,
    compare,
    compareNote: hasGap ? t("Tanda - bermaksud maklumat itu tidak disenaraikan dalam sumber kami. Sahkan dengan penasihat.", "A dash means our sources do not list it. Confirm with the advisor.") : "",
    sizeH: t("Saiz dan kapasiti", "Size and capacity"),
    size,
    sizeNote: cfg.sizeNote ? t(cfg.sizeNote.ms, cfg.sizeNote.en) : t("Angka yang diterbitkan; boleh berbeza mengikut varian.", "Published figures; they can differ by variant."),
    faqH: t(`Soalan lazim ${name}`, `${name} questions and answers`),
    faqs,
    relatedH: t(`Model ${cfg.brand} lain`, `Other ${cfg.brand} models`),
    sourcesH: t("Sumber harga dan spesifikasi", "Price and spec sources"),
    sources: cfg.sources.map((x) => ({ url: x.url, name: typeof x.name === "string" ? x.name : x.name[ms ? "ms" : "en"] })),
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
