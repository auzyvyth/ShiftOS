// Listing-page SEO copy, BM + EN: the marketplace home `/`, `/marketplace`,
// `/showroom` (`/cars`), and a dealer storefront's home + `/cars`. Read by the
// crawler render (api/og.js buildListingHtml). Malay first (owner rule,
// 2026-12-02): crawlers get a Malay page with the English text kept in a block
// under it, the same shape as the car page (carSeoCopy.js) and /for-salesmen.
// Set LISTING_SEO_DEFAULT_LANG to "en" to put English back in one line.
//
// Words match what the visitor sees (`mkt.*`, `lst.*` in the locale files), so
// the crawled page and the page a buyer opens say the same thing.

export const LISTING_SEO_DEFAULT_LANG = "ms";

const COPY = {
  ms: {
    htmlLang: "ms",
    ogLocale: "ms_MY",
    latest: "Senarai terkini",
    soon: "Senarai baharu akan datang.",
    browseHubs: "Layari kereta terpakai ikut jenama dan model",
    allHubs: "Semua jenama dan model",
    english: "English",
    pages: {
      "/": {
        title: "Drevo — Kereta Terpakai & Recon Dijual di Malaysia",
        h1: "Kereta terpakai & recon dijual di Malaysia",
        desc: "Kereta terpakai dan recon dijual di Malaysia, serta model kereta baharu daripada sales advisor jenama, lengkap dengan harga, gambar dan butiran penjual di Drevo.",
      },
      "/marketplace": {
        title: "Pasaran Kereta Terpakai Malaysia — Layari & Banding | Drevo",
        h1: "Pasaran kereta terpakai Malaysia",
        desc: "Pasaran kereta terpakai Malaysia. Layari, tapis dan banding kereta terpakai daripada dealer dan ejen di Drevo.",
      },
      "/showroom": {
        title: "Showroom — Semua Kereta Terpakai Dijual di Malaysia | Drevo",
        h1: "Showroom kereta terpakai",
        desc: "Layari semua kereta terpakai dijual di Drevo. Tapis ikut jenama, harga, tahun, jarak perjalanan dan lokasi di seluruh Malaysia.",
      },
    },
    // A dealer's own site (<sub>.drevo.my): its home and /cars.
    dealer: {
      title: (name) => `${name} — Kereta Terpakai Dijual | drevo.my`,
      desc: (name) => `Layari kereta terpakai dijual oleh ${name} di drevo.my. Gambar, harga dan butiran penjual untuk setiap kereta.`,
      h1: (name) => `Kereta terpakai daripada ${name}`,
      intro: (name) => `Layari kereta terpakai terkini dijual oleh ${name}.`,
    },
  },
  en: {
    htmlLang: "en",
    ogLocale: "en_MY",
    latest: "Latest listings",
    soon: "New listings coming soon.",
    browseHubs: "Browse used cars by brand and model",
    allHubs: "All brands and models",
    english: "English",
    pages: {
      "/": {
        title: "Drevo — Used & Recon Cars for Sale in Malaysia",
        h1: "Used & recon cars for sale in Malaysia",
        desc: "Used and recon cars for sale in Malaysia, plus new car models from brand sales advisors, with asking prices, photos and seller details on Drevo.",
      },
      "/marketplace": {
        title: "Used Car Marketplace Malaysia — Browse & Compare | Drevo",
        h1: "Used car marketplace Malaysia",
        desc: "Malaysia's used car marketplace. Browse, filter and compare used cars from dealers and agents on Drevo.",
      },
      "/showroom": {
        title: "Showroom — All Used Cars for Sale in Malaysia | Drevo",
        h1: "Used car showroom",
        desc: "Browse every used car for sale on Drevo. Filter by brand, price, year, mileage and location across Malaysia.",
      },
    },
    dealer: {
      title: (name) => `${name} — Used Cars for Sale | drevo.my`,
      desc: (name) => `Browse used cars for sale from ${name} on drevo.my. Photos, prices and seller details for every car.`,
      h1: (name) => `Used cars from ${name}`,
      intro: (name) => `Browse the latest used cars for sale from ${name}.`,
    },
  },
};
// /cars on the marketplace is the same page as /showroom.
COPY.ms.pages["/cars"] = COPY.ms.pages["/showroom"];
COPY.en.pages["/cars"] = COPY.en.pages["/showroom"];

export const listingSeoLang = (lng) => (String(lng || "").toLowerCase().startsWith("en") ? "en" : "ms");
export const listingSeoCopy = (lang) => COPY[listingSeoLang(lang)];
