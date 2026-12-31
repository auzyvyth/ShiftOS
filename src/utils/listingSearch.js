// Search and filters for the seller's Listings tab (Spark, Drive, Apex). Pure functions, so
// `npm run test:listingsearch` can check them.
//
// WHERE THIS CONNECTS
//   components/listing/ListingSearch.jsx        draws the field and the filter panel
//   pages/salesmanLite/ListingsTab.jsx          Spark
//   pages/salesmanPremium/ListingsTab.jsx       Drive + Apex (adds "Dealer cars only")
// Everything is filtered on the phone from the cars the tab already holds: no new query.

export const EMPTY_FILTERS = { q: '', brand: '', yearFrom: '', priceMin: '', priceMax: '', transmission: '', dealerOnly: false };

// "CR-V", "cr v" and "crv" must all find the same car.
const compact = (v) => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const same = (a, b) => compact(a) === compact(b);
// "RM 80,000" -> 80000. Empty or no digits -> null (that side of the range is open).
const amount = (v) => {
  const digits = String(v ?? '').replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
};

// Every word typed must be found in one of the car's own fields.
export function matchesQuery(car, q) {
  const words = String(q || '').split(/\s+/).map(compact).filter(Boolean);
  if (!words.length) return true;
  const fields = [car.year, car.brand, car.model, car.variant, car.colour, car.plate_number, car.title, car.dealerName].map(compact);
  return words.every((w) => fields.some((f) => f.includes(w)));
}

export function filterListings(cars, f) {
  const min = amount(f.priceMin);
  const max = amount(f.priceMax);
  return cars.filter((car) => {
    if (f.dealerOnly && !car.isDealerStock) return false;
    if (f.brand && !same(car.brand, f.brand)) return false;
    if (f.yearFrom && !(Number(car.year) >= Number(f.yearFrom))) return false;
    if (f.transmission && !same(car.transmission, f.transmission)) return false;
    if (min != null || max != null) {
      const price = Number(car.selling_price) || 0;
      if (!price) return false;
      if (min != null && price < min) return false;
      if (max != null && price > max) return false;
    }
    return matchesQuery(car, f.q);
  });
}

// How many filters are set in the panel (the typed search is visible in the field, so not counted).
export const activeFilterCount = (f) => ['brand', 'yearFrom', 'priceMin', 'priceMax', 'transmission', 'dealerOnly']
  .filter((k) => (k.startsWith('price') ? amount(f[k]) != null : !!f[k])).length;

export const isFiltering = (f) => !!String(f.q || '').trim() || activeFilterCount(f) > 0;

// Only offer what the seller actually has: each value once, however it was capitalised.
function unique(cars, key) {
  const seen = new Map();
  cars.forEach((c) => {
    const v = String(c[key] ?? '').trim();
    if (v && !seen.has(compact(v))) seen.set(compact(v), v);
  });
  return [...seen.values()];
}

export function filterOptions(cars) {
  return {
    brands: unique(cars, 'brand').sort((a, b) => a.localeCompare(b)),
    years: unique(cars, 'year').sort((a, b) => Number(b) - Number(a)),
    transmissions: unique(cars, 'transmission').sort((a, b) => a.localeCompare(b)),
  };
}
