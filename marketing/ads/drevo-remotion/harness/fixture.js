// premiummotors's real listings (public_car_listings, read 2026-11-02), with the
// seller's own photos (uploaded by the owner). Order = the #N on the presenter.
const car = (id, slug, year, brand, model, variant, price, cc, mileage, body, colour, tx, img) => ({
  id, slug, year, brand, model, variant, selling_price: price, condition: 'recon', engine_cc: cc, mileage,
  body_type: body, fuel_type: 'Petrol', transmission: tx, colour, is_model_card: false, stock_photos: false,
  status: 'available', state: 'Kuala Lumpur', city: 'Kuala Lumpur', images: [`/photos/${img}`],
});

export const LISTINGS = [
  car('8345a867-d88e-4e5f-953e-ac556d6ca03f', 'toyota-gr86-2025-8345', 2025, 'Toyota', 'GR86', '2.4L RZ', 175000, 2400, 8752, 'Coupe', 'Red', 'Manual', 'gr86-2025.jpg'),
  car('95d8034d-bb11-4ca7-bc52-537deda90339', 'honda-civic-2025-95d8', 2025, 'Honda', 'Civic', 'FL5 TYPE-R 2.0L HATCHBACK', 250000, 1498, 866, 'Hatchback', 'White', 'Auto', 'civic-fl5-2025.jpg'),
  car('0bb78749-53a0-4f66-a378-9e508dc5e828', 'toyota-yaris-2024-0bb7', 2024, 'Toyota', 'Yaris', 'GR RZ HIGH', 240000, 1496, 12000, 'Hatchback', 'White', 'Auto', 'gr-yaris-2024.png'),
  car('f0370c43-6804-4208-b165-27f6b4a48513', 'mazda-mx-5-2024-f037', 2024, 'Mazda', 'MX-5', 'ROADSTER (MX-5) S', 173000, 1998, 8500, 'Coupe', 'Red', 'Manual', 'mx5-2024.jpg'),
  car('4d7b9baa-07f2-4ed7-8419-2943b73b9c8b', 'mini-cooper-2022-4d7b', 2022, 'MINI', 'Cooper', 'WORKS 3-DOOR', 170000, null, 19000, 'Hatchback', 'Beige', 'Auto', 'mini-jcw-2022.jpg'),
  car('5676687b-0534-4953-bec3-08b8534d3354', 'land-rover-defender-2023-5676', 2023, 'Land Rover', 'Defender', '90', 270000, 2000, 10000, 'Pickup', 'Black', 'Auto', 'defender-90-2023.jpg'),
];

// Ad v4 Live chapter: white Proton S70 RS only (owner ask 2026-12). Demo stock, prices from the
// live S70 RS listings (RM 80,800 new). Photo = the repo's white S70 RS cut-out.
const s70 = (id, year, variant, price, mileage, cond) => ({
  ...car(id, `proton-s70-rs-${year}-${id.slice(0, 4)}`, year, 'Proton', 'S70 RS', variant, price, 1477, mileage, 'Sedan', 'White', 'Auto', 's70rs-white.webp'),
  condition: cond, state: 'Negeri Sembilan', city: 'Seremban',
});
// Kereta tab stays on #1 (white S70 RS); the Bajet tab ranks the whole Proton range.
// Prices = airymotors' live Proton listings (read 2026-12-12). Photos = repo cut-outs.
const pn = (id, model, variant, price, img) => ({
  ...car(id, `proton-${model.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-2026-${id.slice(0, 4)}`, 2026, 'Proton', model, variant, price, null, 0, 'Sedan', null, 'Auto', img),
  condition: 'new', state: 'Kuala Lumpur', city: 'Kuala Lumpur',
});
export const S70 = [
  s70('a1570e50-0000-4000-8000-000000000001', 2026, '1.5TD Premium', 80800, 0, 'new'),
  pn('b2000000-0000-4000-8000-000000000002', 'Saga', null, 38990, 'proton-saga.png'),
  pn('b3000000-0000-4000-8000-000000000003', 'S70', null, 59800, 'proton-s70.png'),
  pn('b4000000-0000-4000-8000-000000000004', 'X50', null, 89800, 'proton-x50.png'),
  pn('b5000000-0000-4000-8000-000000000005', 'e.MAS 7', null, 103800, 'proton-emas7.png'),
  pn('b6000000-0000-4000-8000-000000000006', 'X70', null, 106800, 'proton-x70.png'),
  pn('b7000000-0000-4000-8000-000000000007', 'X90', null, 106800, 'proton-x90.png'),
];

// No model cards here, so the new-car lookups find nothing.
export function infoFor() { return null; }
