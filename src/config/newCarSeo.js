// NEWCAR-SEO: per-model content for the search-ready new-car page
// (/new-cars/:brand/:model in Malay, /en/new-cars/:brand/:model in English).
// A model gets that page only when it has an entry here; every other model keeps the normal page.
//
// What lives here is what the price table in the database cannot say: which variants are on sale
// today, checked spec lines, East Malaysia prices and dated promotions. Peninsular prices are NOT
// typed here: they come from new_car_models, so a price change in the console moves this page too.
// `east` is used only while the database has no Sabah/Sarawak price for that variant.
//
// Rules for adding a model: every figure from the maker's own page (or a named source in `sources`),
// set `checked` to the day you checked, and leave a line out rather than guess it.

const NA_COLOURS = ["Quartz Black", "Space Grey", "Snow White", "Marine Blue", "Armour Silver"];

// The S70 RS rows. Features are listed here because the database rows were typed before the launch.
const RS_SHARED = [
  "Rear air vents",
  "Automatic climate control",
  "Keyless entry and push start",
  "14.6-inch touchscreen with wireless Apple CarPlay",
  "540-degree camera",
  "ADAS driver assistance",
  "6-way power driver's seat",
  "Auto wipers",
  "Tyre pressure monitor",
  "Wireless phone charger",
];
const rsSpecs = (extra) => ({
  engine: "1.5L turbo", engine_cc: 1499, power_ps: 181, torque_nm: 290, airbags: 6, seats: 5,
  warranty: "5 years / unlimited km", wheels: "17-inch alloy", colours: NA_COLOURS,
  safety: ["ADAS driver assistance", "540-degree camera"], features: [...RS_SHARED, ...extra],
  boot_l: null, zero_100_s: null,
});

const S70 = {
  key: "proton/s70",
  brand: "Proton",
  model: "S70",
  bodyType: "Sedan",
  checked: "2026-12-29",
  variants: [
    { dbModel: "S70", dbVariant: "1.5 Lite", label: "1.5 Lite", east: 61800, from: "2026-09-22", specs: { colours: NA_COLOURS } },
    { dbModel: "S70", dbVariant: "1.5 Prime", label: "1.5 Prime", east: 64800, from: "2026-09-22", specs: { colours: NA_COLOURS } },
    {
      dbModel: "S70 RS", dbVariant: "1.5TD Premium", label: "RS Premium", east: 82800, from: "2026-12-01",
      specs: rsSpecs(["All-black cabin"]),
    },
    {
      dbModel: "S70 RS", dbVariant: "1.5TD Sportline", label: "RS Sportline", east: 86800, from: "2026-12-01",
      specs: rsSpecs(["256-colour ambient lighting", "Front dashcam", "Red brake calipers", "Gloss black roof and trim", "Red stitching and seatbelts"]),
    },
  ],
  // One column per variant, in the order above. "-" = not listed as standard for that variant.
  compare: [
    { ms: "Enjin", en: "Engine", v: ["1.5L", "1.5L", "1.5L turbo", "1.5L turbo"] },
    { ms: "Kuasa", en: "Power", v: ["120 PS", "120 PS", "181 PS", "181 PS"] },
    { ms: "Tork", en: "Torque", v: ["150 Nm", "150 Nm", "290 Nm", "290 Nm"] },
    { ms: "Kotak gear", en: "Gearbox", v: ["CVT", "CVT", "7-DCT", "7-DCT"] },
    { ms: "Saiz rim", en: "Wheels", v: ["16\"", "17\"", "17\"", "17\""] },
    { ms: "Skrin tengah", en: "Centre screen", v: ["8\"", "8\"", "14.6\"", "14.6\""] },
    { ms: "Beg udara", en: "Airbags", v: ["6", "6", "6", "6"] },
    { ms: "ADAS", en: "ADAS", ms_v: ["Tiada", "Tiada", "Ada", "Ada"], v: ["No", "No", "Yes", "Yes"] },
    { ms: "Kamera", en: "Camera", ms_v: ["Undur", "Undur", "540°", "540°"], v: ["Reverse", "Reverse", "540°", "540°"] },
    { ms: "Lampu ambien", en: "Ambient lighting", ms_v: ["-", "-", "-", "256 warna"], v: ["-", "-", "-", "256 colours"] },
    { ms: "Dashcam depan", en: "Front dashcam", ms_v: ["-", "-", "-", "Ada"], v: ["-", "-", "-", "Yes"] },
  ],
  // Published for the Lite and Prime; the maker has not published the RS figures on the pages we checked.
  size: [
    { ms: "Panjang", en: "Length", v: "4,602 mm" },
    { ms: "Lebar", en: "Width", v: "1,809 mm" },
    { ms: "Tinggi", en: "Height", v: "1,466 mm" },
    { ms: "Jarak roda", en: "Wheelbase", v: "2,627 mm" },
    { ms: "Ruang but", en: "Boot", v: "500 L" },
    { ms: "Tangki minyak", en: "Fuel tank", v: "50 L" },
  ],
  sizeNote: { ms: "Ukuran untuk Lite dan Prime.", en: "Figures for the Lite and Prime." },
  // Shown until the end of `until` (Malaysia time), then hidden by itself.
  promos: [
    {
      until: "2026-12-31",
      ms: "Lite dan Prime: rebat RM3,000 jika tempah dan daftar kereta selewat-lewatnya 31 Disember 2026. Tertakluk kepada terma Proton.",
      en: "Lite and Prime: RM3,000 rebate if you book and register the car by 31 December 2026. Proton's terms apply.",
    },
    {
      until: "2026-12-31",
      ms: "S70 RS: rebat RM5,000 jika tempah selewat-lewatnya 31 Disember 2026 dan daftar selewat-lewatnya 31 Mac 2027. Tertakluk kepada terma Proton.",
      en: "S70 RS: RM5,000 rebate if you book by 31 December 2026 and register by 31 March 2027. Proton's terms apply.",
    },
  ],
  colours: NA_COLOURS,
  sources: [
    { name: "Proton: S70 Lite & Prime (Sep 2026)", url: "https://www.proton.com/happenings/2026/september/2026-proton-s70-lite-and-prime-variants-launched-class-leading-sedan-now-more-accessible-from-rm56-800star" },
    { name: "Proton: 2027 S70 RS (Dec 2026)", url: "https://www.proton.com/happenings/2026/december/proton-officially-launches-the-2027-proton-s70-rs-at-sepang-international-circuit-priced-from-rm75-800" },
    { name: "paultan.org: S70 RS", url: "https://paultan.org/2026/12/01/2027-proton-s70-rs-launched-facelift-new-dash-for-1-5l-turbo-model-premium-sportline-from-rm76k/" },
  ],
  // Other pages worth reading next (internal links).
  related: ["Saga", "e.MAS 5", "X50", "X70"],
};

export const SEO_MODELS = { [S70.key]: S70 };
