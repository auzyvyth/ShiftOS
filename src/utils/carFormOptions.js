// Option lists for the listing form. Shared by CarForm's classic layout and
// the quick one-question-per-screen flow (QuickCarFlow) so the two can never
// offer different choices for the same field.
export const CONDITIONS = ["used", "recon", "new"];
export const BODY_TYPES = ["Sedan", "SUV", "MPV", "Hatchback", "Wagon", "Coupe", "Pickup"];
// "Plug-in hybrid" added 2026-12-14: 12 new-car cards already carried it and the form could not show it.
export const FUEL_TYPES = ["Petrol", "Diesel", "Hybrid", "Plug-in hybrid", "Electric"];
export const TRANSMISSIONS = ["Auto", "Manual"];
// Driven wheels, stored in car_listings.drivetrain (migration 20270118a). See utils/driveColumn.js.
export const DRIVETRAINS = ["FWD", "RWD", "AWD", "4WD"];
export const CC_PRESETS = [660, 1000, 1300, 1500, 1600, 1800, 2000, 2500, 3000, 3500];

// Brands shown as tiles before the full A-Z list — roughly what Malaysian
// sellers list most. Any brand not in CAR_DATA is skipped at render.
export const POPULAR_BRANDS = [
  "Perodua", "Proton", "Honda", "Toyota", "Nissan", "Mazda",
  "BMW", "Mercedes-Benz", "Mitsubishi", "Hyundai", "Kia", "Volkswagen",
];

// Colour swatches. The stored value is the label, same as a typed colour, so
// nothing downstream changes; "Other" still lets a seller type "Pearl White".
export const COLOURS = [
  { label: "White",  hex: "#ffffff" },
  { label: "Black",  hex: "#111827" },
  { label: "Silver", hex: "#c0c4c9" },
  { label: "Grey",   hex: "#6b7280" },
  { label: "Red",    hex: "#b91c1c" },
  { label: "Blue",   hex: "#1d4ed8" },
  { label: "Brown",  hex: "#78350f" },
  { label: "Beige",  hex: "#d6c7a1" },
  { label: "Gold",   hex: "#b8963e" },
  { label: "Green",  hex: "#166534" },
  { label: "Orange", hex: "#ea580c" },
  { label: "Yellow", hex: "#facc15" },
  { label: "Maroon", hex: "#7f1d1d" },
];
// ONE colour list (2026-11-22): this is what the form offers AND what the showroom's colour filter and the
// colour pages use (marketplaceConfig imports it). Keep it to plain words buyers search ("white Alphard"):
// "Pearl White" is White, "Gun Metal" is Grey. A new colour is added here, nowhere else.

export const CONDITION_COPY = {
  used:  { label: "Used",  hint: "Registered and driven in Malaysia" },
  recon: { label: "Recon", hint: "Imported used, first registration here" },
  new:   { label: "New",   hint: "Never registered" },
};

// A dealer's own word for how good the car is (AddCarForm). Kept APART from `condition`
// (used / recon / new), which is what buyers filter on: "Good" in `condition` made the car
// vanish from the Used and Recon filters (LISTING-RULES, 2026-12-14). Column `condition_grade`.
export const CONDITION_GRADES = ["Excellent", "Good", "Fair", "Needs work"];

// The `condition_grade` column arrived with migration 20261214a (APPLIED 2026-12-14 11:3x MYT, owner's
// "apply it now"). With it on, the dealer form shows and sends the grade; false only hides the field.
export const DB_LISTING_RULES = true;

// ── One cleaner per fixed field (LISTING-RULES, 2026-12-14) ───────────────────────────
// The database holds only the words above (check constraints + `normalize_listing_values`
// trigger, migration 20261214a). These are the SAME rules in JS, so every way in (the car
// form, the dealer form, the stock import, the spec lookup, an old row opened for edit)
// hands the database a word it accepts. Something we cannot read becomes null, so the
// seller picks it: guessing "Auto" would mislabel a manual car. Tests: npm run test:listingvalues
const low = (v) => (v == null ? "" : String(v).trim().toLowerCase());

export function normTransmission(v) {
  const s = low(v);
  if (!s) return null;
  if (/manual|^m$|^mt$|\d\s*-?\s*mt\b|^\d-?speed\s+m/.test(s)) return "Manual";
  if (/auto|cvt|dct|dsg|^a$|^at$|\d\s*-?\s*at\b|amt|tiptronic|steptronic|e-?cvt|speed|single|1-speed|direct drive|reduction/.test(s)) return "Auto";
  return null;
}

export function normCondition(v, isRecon = false) {
  const s = low(v);
  if (s === "new") return "new";
  if (s.startsWith("recon")) return "recon";
  if (s === "used") return "used";
  // A grade ("Good"), a typo or nothing: the recon flag is the only fact we have.
  return isRecon ? "recon" : (s ? "used" : null);
}

export function normConditionGrade(v) {
  const s = low(v);
  return CONDITION_GRADES.find((g) => g.toLowerCase() === s) || null;
}

export function normFuel(v) {
  const s = low(v);
  if (!s) return null;
  if (/plug|phev/.test(s)) return "Plug-in hybrid";
  if (/hybrid|hev/.test(s)) return "Hybrid";
  if (/electric|^ev$|^bev$|electricity/.test(s)) return "Electric";
  if (/diesel/.test(s)) return "Diesel";
  if (/petrol|gasoline|^gas$|benzin/.test(s)) return "Petrol";
  return null;
}

export function normBodyType(v) {
  const s = low(v);
  if (!s) return null;
  const hit = BODY_TYPES.find((b) => b.toLowerCase() === s);
  if (hit) return hit;
  if (/wagon|estate/.test(s)) return "Wagon";
  if (/convertible|cabrio|roadster|sports/.test(s)) return "Coupe";
  if (/pick-?up|truck/.test(s)) return "Pickup";
  if (/minivan|van|people/.test(s)) return "MPV";
  if (/hatch/.test(s)) return "Hatchback";
  if (/suv|crossover/.test(s)) return "SUV";
  return null; // anything else: the seller picks
}
