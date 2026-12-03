// Car detail page SEO copy, BM + EN. Shared by the SPA (CarDetailPage.jsx
// Helmet) and the crawler render (api/og.js buildCarHtml) so the two cannot
// drift. Malay first (owner rule): crawlers get BM with an English block under
// it, the same shape /for-salesmen uses. Flip CAR_SEO_DEFAULT_LANG to "en" to
// put English back in the title, description and headings in one line.
//
// Seller-typed text and database values (colour, transmission, fuel, features)
// are passed through untouched; only our own words are translated here.

import { hiddenPriceText, hiddenPriceShort } from "../utils/hiddenPrice.js";

export const CAR_SEO_DEFAULT_LANG = "ms";

const rm = (n) => `RM ${Math.round(n).toLocaleString("en-MY")}`;

const COPY = {
  en: {
    htmlLang: "en",
    ogLocale: "en_MY",
    dateLocale: "en-MY",
    malaysia: "Malaysia",
    home: "Home",
    showroom: "Showroom",
    listingTitle: (site) => `Car Listing | ${site}`,
    title: ({ name, state, price }) => `${name} for sale in ${state || "Malaysia"} — ${price} | Drevo`,
    spaTitle: ({ name, site }) => `${name} for sale in Malaysia | ${site}`,
    spaDescription: ({ name, state, price, mileage, transmission, fuel }) =>
      `${name} for sale${state ? ` in ${state}` : " in Malaysia"}. ${price}. ${mileage ? `${mileage}km` : ""}${transmission ? `, ${transmission}` : ""}${fuel ? `, ${fuel}` : ""}. Listed on Drevo.`,
    enquireText: hiddenPriceText("en"),
    enquireShort: hiddenPriceShort("en"),
    description: ({ name, price, specs, feats, location, hidden }) =>
      `${name}${hidden ? ` for sale. ${price}` : ` for ${price}`}. ${specs}.${feats.length ? ` Features: ${feats.slice(0, 6).join(", ")}.` : ""} Located in ${location}. Browse on drevo.my.`,
    schemaDescription: ({ name, colour, feats }) =>
      `${name}${colour ? ` in ${colour}` : ""} for sale in Malaysia${feats.length ? `. Features: ${feats.join(", ")}` : ""}.`,
    heroAlt: ({ name, colour, featShort, location }) =>
      `${name}${colour ? ` in ${colour}` : ""}${featShort ? ` with ${featShort}` : ""} for sale in ${location}`,
    photoAlt: ({ name, i, location }) => `${name} — photo ${i} — for sale in ${location}`,
    rows: { year: "Year", brand: "Brand", model: "Model", variant: "Variant", mileage: "Mileage", transmission: "Transmission", fuel: "Fuel", body: "Body", colour: "Colour", engine: "Engine", condition: "Condition", location: "Location" },
    recon: (grade) => `Recon${grade ? ` (grade ${grade})` : ""}`,
    used: "Used",
    about: "About this car",
    atAGlance: "At a glance",
    features: (list) => `Options & features: ${list}.`,
    soldBy: "Sold by",
    agentSuffix: " (car agent)",
    moreFromSeller: (name) => `More cars for sale from ${name}`,
    moreModel: (brand, model) => `More used ${brand} ${model} for sale`,
    browseMore: "Browse more used cars on drevo.my",
    facts: ({ car, label, dateStr, live, hub }) => {
      const out = [];
      if (dateStr) out.push(`Listed on Drevo since ${dateStr}.`);
      out.push({ available: "Status: available.", reserved: "Status: reserved.", sold: "Status: sold." }[car.status] || null);
      if (hub && hub.count > 1 && hub.minPrice != null) {
        const years = hub.minYear && hub.maxYear && hub.minYear !== hub.maxYear ? `, ${hub.minYear} to ${hub.maxYear} models` : "";
        out.push(`${hub.count} ${label} are listed on Drevo right now${live ? ", including this one" : ""}, asking ${rm(hub.minPrice)} to ${rm(hub.maxPrice)}${years}.`);
      } else if (hub && hub.count === 1 && live) {
        out.push(`This is the only ${label} listed on Drevo right now.`);
      }
      if (hub?.sold > 0) out.push(`${hub.sold} ${label} ${hub.sold === 1 ? "has" : "have"} sold on Drevo.`);
      return out.filter(Boolean);
    },
  },
  ms: {
    htmlLang: "ms",
    ogLocale: "ms_MY",
    dateLocale: "ms-MY",
    malaysia: "Malaysia",
    home: "Laman Utama",
    showroom: "Showroom",
    listingTitle: (site) => `Senarai Kereta | ${site}`,
    title: ({ name, state, price }) => `${name} dijual di ${state || "Malaysia"} — ${price} | Drevo`,
    spaTitle: ({ name, site }) => `${name} dijual di Malaysia | ${site}`,
    spaDescription: ({ name, state, price, mileage, transmission, fuel }) =>
      `${name} dijual${state ? ` di ${state}` : " di Malaysia"}. ${price}. ${mileage ? `${mileage}km` : ""}${transmission ? `, ${transmission}` : ""}${fuel ? `, ${fuel}` : ""}. Disenaraikan di Drevo.`,
    enquireText: hiddenPriceText("ms"),
    enquireShort: hiddenPriceShort("ms"),
    description: ({ name, price, specs, feats, location, hidden }) =>
      `${name}${hidden ? ` dijual. ${price}` : ` pada harga ${price}`}. ${specs}.${feats.length ? ` Ciri-ciri: ${feats.slice(0, 6).join(", ")}.` : ""} Lokasi: ${location}. Layari di drevo.my.`,
    schemaDescription: ({ name, colour, feats }) =>
      `${name}${colour ? ` warna ${colour}` : ""} dijual di Malaysia${feats.length ? `. Ciri-ciri: ${feats.join(", ")}` : ""}.`,
    heroAlt: ({ name, colour, featShort, location }) =>
      `${name}${colour ? ` warna ${colour}` : ""}${featShort ? ` dengan ${featShort}` : ""} dijual di ${location}`,
    photoAlt: ({ name, i, location }) => `${name} — gambar ${i} — dijual di ${location}`,
    rows: { year: "Tahun", brand: "Jenama", model: "Model", variant: "Varian", mileage: "Jarak tempuh", transmission: "Transmisi", fuel: "Bahan api", body: "Jenis badan", colour: "Warna", engine: "Enjin", condition: "Keadaan", location: "Lokasi" },
    recon: (grade) => `Recon${grade ? ` (gred ${grade})` : ""}`,
    used: "Terpakai",
    about: "Tentang kereta ini",
    atAGlance: "Ringkasan",
    features: (list) => `Pilihan & ciri-ciri: ${list}.`,
    soldBy: "Dijual oleh",
    agentSuffix: " (ejen kereta)",
    moreFromSeller: (name) => `Lagi kereta dijual oleh ${name}`,
    moreModel: (brand, model) => `Lagi ${brand} ${model} terpakai dijual`,
    browseMore: "Layari lebih banyak kereta terpakai di drevo.my",
    facts: ({ car, label, dateStr, live, hub }) => {
      const out = [];
      if (dateStr) out.push(`Disenaraikan di Drevo sejak ${dateStr}.`);
      out.push({ available: "Status: tersedia.", reserved: "Status: ditempah.", sold: "Status: telah dijual." }[car.status] || null);
      if (hub && hub.count > 1 && hub.minPrice != null) {
        const years = hub.minYear && hub.maxYear && hub.minYear !== hub.maxYear ? `, model ${hub.minYear} hingga ${hub.maxYear}` : "";
        out.push(`${hub.count} unit ${label} disenaraikan di Drevo sekarang${live ? ", termasuk yang ini" : ""}, harga ${rm(hub.minPrice)} hingga ${rm(hub.maxPrice)}${years}.`);
      } else if (hub && hub.count === 1 && live) {
        out.push(`Ini satu-satunya ${label} yang disenaraikan di Drevo sekarang.`);
      }
      if (hub?.sold > 0) out.push(`${hub.sold} unit ${label} telah dijual di Drevo.`);
      return out.filter(Boolean);
    },
  },
};

export const carSeoLang = (lng) => (String(lng || "").toLowerCase().startsWith("ms") ? "ms" : "en");
export const carSeoCopy = (lang) => COPY[carSeoLang(lang)];
