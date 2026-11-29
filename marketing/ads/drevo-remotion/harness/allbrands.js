// Mixed-brand new-car model cards for the Live studio ad: real Peninsular prices from new_car_models
// (read 2026-11-29) and the platform's model photos (new_car_model_media). Sample stock, sample seller.
const M = [
  ['Perodua', 'Axia', 'Hatchback', 'axia.webp', [['1.0 G', 33900, 998], ['1.0 X', 38500, 998], ['1.0 AV', 49000, 998]]],
  ['Perodua', 'Myvi', 'Hatchback', 'myvi.webp', [['1.3 G', 48500, 1329], ['1.5 X', 50900, 1496], ['1.5 AV', 59900, 1496]]],
  ['Perodua', 'Ativa', 'SUV', 'ativa.webp', [['1.0 Turbo X', 62500, 996], ['1.0 Turbo AV', 73400, 996]]],
  ['Perodua', 'Alza', 'MPV', 'alza.webp', [['1.5 X', 62500, 1496], ['1.5 AV', 75500, 1496]]],
  ['Proton', 'Saga', 'Sedan', 'saga.jpg', [['1.5 Standard', 38990, 1499], ['1.5 Premium', 49990, 1499]]],
  ['Proton', 'S70', 'Sedan', 's70.webp', [['1.5 Lite', 59800, 1499], ['1.5 Prime', 62800, 1499], ['1.5TD Executive', 73800, 1499]]],
  ['Proton', 'X50', 'SUV', 'x50.jpg', [['1.5TD Executive', 89800, 1499], ['1.5TD Flagship', 113300, 1499]]],
  ['Proton', 'X70', 'SUV', 'x70.jpg', [['1.5TD Executive', 106800, 1499], ['1.5TD Premium', 119800, 1499]]],
  ['Proton', 'e.MAS 7', 'SUV', 'emas7.jpg', [['Prime', 103800, null], ['Premium', 119800, null]]],
  ['Honda', 'City', 'Sedan', 'city.webp', [['1.5L E', 89900, 1498], ['1.5L V', 94900, 1498], ['1.5L e:HEV RS', 111900, 1498]]],
  ['Honda', 'HR-V', 'SUV', 'hrv.webp', [['1.5L S', 115900, 1498], ['1.5L e:HEV RS', 143900, 1498]]],
  ['Honda', 'CR-V', 'SUV', 'crv.webp', [['2.0L e:HEV E', 178200, 1993], ['2.0L e:HEV RS', 195900, 1993]]],
  ['Toyota', 'Vios', 'Sedan', 'vios.webp', [['1.5E', 90600, 1496], ['1.5 HEV', 103900, 1496]]],
  ['Toyota', 'Yaris Cross', 'SUV', 'yariscross.webp', [['1.5S', 99900, 1496], ['1.5S HEV', 109900, 1496]]],
  ['Toyota', 'Corolla Cross', 'SUV', 'corollacross.webp', [['1.8V', 133800, 1798], ['1.8 HEV', 140800, 1798]]],
  ['Jaecoo', 'J5', 'SUV', 'j5.webp', [['1.5T CVT 2WD', 108000, 1498]]],
  ['Jaecoo', 'J7', 'SUV', 'j7.webp', [['1.6T 7DCT 2WD', 138800, 1598], ['1.6T 7DCT AWD', 148800, 1598]]],
];
const key = (b, m) => `nc-${b}-${m}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const ALLBRANDS = M.map(([brand, model, body, img, vs]) => ({
  id: key(brand, model), slug: key(brand, model), year: 2026, brand, model, variant: null, selling_price: vs[0][1],
  condition: 'new', engine_cc: vs[0][2], mileage: 0, body_type: body, fuel_type: vs[0][2] ? 'Petrol' : 'Electric',
  transmission: 'Auto', colour: null, is_model_card: true, stock_photos: true, status: 'available',
  state: 'Kuala Lumpur', city: 'Kuala Lumpur', images: [`/nc/${img}`],
}));
export const ALLBRANDS_INFO = Object.fromEntries(M.map(([brand, model, body, , vs]) => [key(brand, model), {
  brand, model, body_type: body, fuel_type: 'Petrol',
  variants: vs.map(([variant, price, cc], j) => ({ model_id: `${key(brand, model)}-v${j}`, variant, price, body_type: body, specs: { engine_cc: cc } })),
}]));
// One model per brand, in the order the "we got you" shot swaps them (?cars=brands).
const PICK = ['Perodua Myvi', 'Proton S70', 'Honda City', 'Toyota Vios', 'Jaecoo J7'];
export const BRAND_ROW = PICK.map((n) => ALLBRANDS.find((c) => `${c.brand} ${c.model}` === n));
