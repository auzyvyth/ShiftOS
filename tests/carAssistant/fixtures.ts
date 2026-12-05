// A made-up stock for the car assistant tests (ASK-4). Shaped like public_car_listings index rows.
// Not real listings: brands and models are real names so the brand and model rules can be tested.
import { buildVocab, indexRow } from '../../src/utils/askCar.js';
import type { Row } from '../../src/utils/askCar.js';
import type { Context } from '../../src/lib/carAssistant/types.ts';

type R = Partial<Row> & { id: string };
const car = (id: string, brand: string, model: string, year: number, price: number, o: Partial<Row> = {}): R => ({
  id, brand, model, year, selling_price: price, mileage: 60000, transmission: 'Auto', fuel_type: 'Petrol',
  body_type: 'Sedan', state: 'Selangor', colour: 'White', engine_cc: 1500, seats: 5, horsepower: 120,
  condition: 'used', previous_owners: 1, is_hot_deal: false, created_at: `2026-11-${String((id.charCodeAt(1) % 28) + 1).padStart(2, '0')}`, ...o,
});

export const RAW: R[] = [
  // big people movers
  car('m1', 'Nissan', 'Serena', 2019, 88000, { body_type: 'MPV', seats: 8, engine_cc: 1997, horsepower: 147, colour: 'White', mileage: 70000, fuel_type: 'Hybrid' }),
  car('m2', 'Kia', 'Carnival', 2021, 168000, { body_type: 'MPV', seats: 8, engine_cc: 2199, horsepower: 199, fuel_type: 'Diesel', colour: 'Black', mileage: 40000 }),
  car('m3', 'Toyota', 'Alphard', 2018, 210000, { body_type: 'MPV', seats: 8, engine_cc: 2494, horsepower: 180, colour: 'Black', condition: 'recon', mileage: 45000 }),
  car('m4', 'Toyota', 'Innova', 2017, 72000, { body_type: 'MPV', seats: 8, engine_cc: 1998, horsepower: 137, colour: 'Silver', mileage: 110000 }),
  car('m5', 'Hyundai', 'Starex', 2016, 85000, { body_type: 'MPV', seats: 11, engine_cc: 2497, horsepower: 168, fuel_type: 'Diesel', colour: 'Grey', mileage: 130000 }),
  car('m6', 'Honda', 'Odyssey', 2015, 95000, { body_type: 'MPV', seats: 7, engine_cc: 2356, horsepower: 173, colour: 'Black', condition: 'recon', mileage: 90000 }),
  car('m7', 'Perodua', 'Alza', 2022, 68000, { body_type: 'MPV', seats: 7, engine_cc: 1496, horsepower: 105, colour: 'Grey', mileage: 30000 }),
  car('m8', 'Proton', 'Exora', 2018, 38000, { body_type: 'MPV', seats: 7, engine_cc: 1561, horsepower: 138, colour: 'White', mileage: 95000, transmission: 'Auto' }),
  car('m9', 'Toyota', 'Vellfire', 2020, 245000, { body_type: 'MPV', seats: 7, engine_cc: 2494, horsepower: 180, colour: 'White', condition: 'recon', mileage: 30000 }),
  car('m10', 'Nissan', 'Serena', 2014, 42000, { body_type: 'MPV', seats: 8, engine_cc: 1997, horsepower: 145, colour: 'Silver', mileage: 150000, transmission: 'Auto' }),
  car('m11', 'Mitsubishi', 'Xpander', 2021, 82000, { body_type: 'MPV', seats: 7, engine_cc: 1499, horsepower: 103, colour: 'Black', mileage: 35000 }),
  car('m12', 'Toyota', 'Avanza', 2016, 36000, { body_type: 'MPV', seats: 7, engine_cc: 1496, horsepower: 102, colour: 'Silver', mileage: 140000, transmission: 'Manual' }),
  // SUVs
  car('s1', 'Proton', 'X70', 2021, 92000, { body_type: 'SUV', seats: 5, engine_cc: 1477, horsepower: 177, colour: 'Red', mileage: 40000 }),
  car('s2', 'Proton', 'X90', 2023, 128000, { body_type: 'SUV', seats: 7, engine_cc: 1477, horsepower: 188, colour: 'Black', mileage: 15000, fuel_type: 'Mild Hybrid' }),
  car('s3', 'Honda', 'CR-V', 2019, 125000, { body_type: 'SUV', seats: 5, engine_cc: 1498, horsepower: 190, colour: 'White', mileage: 60000 }),
  car('s4', 'Mazda', 'CX-5', 2018, 99000, { body_type: 'SUV', seats: 5, engine_cc: 2488, horsepower: 192, colour: 'Red', mileage: 75000 }),
  car('s5', 'BMW', 'X5', 2020, 390000, { body_type: 'SUV', seats: 7, engine_cc: 2998, horsepower: 340, colour: 'Black', mileage: 30000 }),
  car('s6', 'Mitsubishi', 'Pajero Sport', 2019, 118000, { body_type: 'SUV', seats: 7, engine_cc: 2442, horsepower: 179, fuel_type: 'Diesel', colour: 'Grey', mileage: 80000 }),
  car('s7', 'Toyota', 'Fortuner', 2018, 135000, { body_type: 'SUV', seats: 7, engine_cc: 2393, horsepower: 147, fuel_type: 'Diesel', colour: 'White', mileage: 90000 }),
  car('s8', 'Perodua', 'Ativa', 2022, 62000, { body_type: 'SUV', seats: 5, engine_cc: 998, horsepower: 97, colour: 'Blue', mileage: 25000 }),
  car('s9', 'Honda', 'HR-V', 2020, 98000, { body_type: 'SUV', engine_cc: 1799, horsepower: 139, colour: 'Grey', mileage: 50000, seats: null }),
  // sedans
  car('c1', 'Honda', 'Civic', 2018, 90000, { engine_cc: 1498, horsepower: 173, colour: 'Silver', mileage: 80000 }),
  car('c2', 'Honda', 'City', 2020, 69000, { engine_cc: 1497, horsepower: 119, colour: 'White', mileage: 45000, fuel_type: 'Hybrid' }),
  car('c3', 'Toyota', 'Vios', 2019, 58000, { engine_cc: 1496, horsepower: 106, colour: 'Black', mileage: 60000 }),
  car('c4', 'Toyota', 'Camry', 2017, 98000, { engine_cc: 2494, horsepower: 181, colour: 'Black', mileage: 90000, fuel_type: 'Hybrid' }),
  car('c5', 'Proton', 'Saga', 2021, 32000, { engine_cc: 1332, horsepower: 94, colour: 'White', mileage: 30000, transmission: 'Manual' }),
  car('c6', 'Proton', 'Persona', 2020, 39000, { engine_cc: 1597, horsepower: 107, colour: 'Red', mileage: 45000 }),
  car('c7', 'Perodua', 'Bezza', 2021, 35000, { engine_cc: 1329, horsepower: 94, colour: 'Silver', mileage: 30000 }),
  car('c8', 'Mercedes-Benz', 'C200', 2019, 165000, { engine_cc: 1991, horsepower: 197, colour: 'Black', mileage: 50000 }),
  car('c9', 'BMW', '330e', 2020, 175000, { engine_cc: 1998, horsepower: 288, colour: 'Blue', mileage: 40000, fuel_type: 'Hybrid' }),
  car('c10', 'Mazda', '3', 2019, 85000, { engine_cc: 1998, horsepower: 162, colour: 'Red', mileage: 55000, transmission: null }),
  // hatchbacks
  car('h1', 'Perodua', 'Myvi', 2021, 45000, { body_type: 'Hatchback', engine_cc: 1496, horsepower: 102, colour: 'Red', mileage: 35000 }),
  car('h2', 'Perodua', 'Axia', 2020, 26000, { body_type: 'Hatchback', engine_cc: 998, horsepower: 67, colour: 'White', mileage: 40000 }),
  car('h3', 'Honda', 'Jazz', 2017, 52000, { body_type: 'Hatchback', engine_cc: 1497, horsepower: 118, colour: 'Blue', mileage: 85000 }),
  car('h4', 'Proton', 'Iriz', 2019, 33000, { body_type: 'Hatchback', engine_cc: 1597, horsepower: 107, colour: 'Grey', mileage: 60000, transmission: 'Manual' }),
  car('h5', 'Volkswagen', 'Golf', 2018, 105000, { body_type: 'Hatchback', engine_cc: 1984, horsepower: 228, colour: 'White', mileage: 50000 }),
  car('h6', 'Honda', 'Civic', 2021, 330000, { body_type: 'Hatchback', engine_cc: 1996, horsepower: 320, colour: 'White', mileage: 15000, transmission: 'Manual', variant: 'Type R', condition: 'recon' }),
  // others
  car('p1', 'Toyota', 'Hilux', 2019, 95000, { body_type: 'Pickup', engine_cc: 2393, horsepower: 148, fuel_type: 'Diesel', colour: 'Grey', mileage: 100000, transmission: 'Manual' }),
  car('e1', 'BYD', 'Atto 3', 2023, 125000, { body_type: 'SUV', engine_cc: null, horsepower: 201, fuel_type: 'Electric', colour: 'Blue', mileage: 12000 }),
  car('z1', 'Mazda', 'MX-5', 2017, 145000, { body_type: 'Coupe', seats: 2, engine_cc: 1998, horsepower: 181, colour: 'Red', mileage: 40000, transmission: 'Manual', condition: 'recon' }),
];

export const ROWS: Row[] = RAW.map(indexRow);
export const VOCAB = buildVocab(ROWS);
export const ctx = (o: Partial<Context> = {}): Context => ({ rows: ROWS, vocab: VOCAB, termIds: new Map(), uiLang: 'en', ...o });
export const byId = (id: string): Row => ROWS.find((r) => r.id === id) as Row;
