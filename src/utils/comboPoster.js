// Combo poster (POSTER-7, owner 2026-12-18): one poster with 2 or 3 cars side by side,
// each with its cash price and its monthly. The answer to "S70 berapa rm?" that advisors
// already type on Threads as two blocks of text ("S70 Premium, bulanan RM856 / S70
// SportLine, bulanan RM895"), as one picture.
//
// Two ways to fill it:
//   variants: the opened car is a model card (car_listings.new_car_model_id) with 2+
//             priced variants. One photo, the chosen variants under it.
//   cars:     any 2 or 3 of the seller's own listings, each with its own photo.
//
// Pure: no React, no canvas, no network (tests/comboPoster.test.mjs).
//
// Rules (same as POSTER-1, loanPoster.js):
// - Every monthly comes from loanPosterNumbers(); nothing here does loan maths.
// - One deposit SHARE for every car (10% of a RM60k car and of a RM90k car are different
//   amounts), one rate, one tenure. Each car prints its own deposit in ringgit.
// - No "full loan" line, even though the Threads replies print one.
// - A car whose figures cannot be worked out stops the poster (error), never a guess.

import { loanPosterNumbers, POSTER_TENURES } from './loanPoster.js';

export const COMBO_SIZES = [2, 3];
export const COMBO_DEPOSITS = [10, 15, 20, 30];
export const COMBO_DEFAULT_DEPOSIT = 10;
export const COMBO_W = 1080;
export const COMBO_H = 1350;

const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// Deposit from a share of the price after the rebate, to the nearest RM100.
export function depositFromShare(pct, net) {
  const p = num(net), s = num(pct);
  return p > 0 && s > 0 ? Math.round((p * s) / 100 / 100) * 100 : 0;
}

const photosOf = (car) => (Array.isArray(car?.images) ? car.images : []).filter(Boolean);

// A model card: one listing standing for every variant of a model (NEWCAR-1).
export const isModelCard = (car) => !!(car?.new_car_model_id && !car?.new_car_unit);

// The variants a card can put on a combo: priced ones only, in the catalogue's order.
export function pricedVariants(variants) {
  return (Array.isArray(variants) ? variants : []).filter((v) => v && v.model_id && Number(v.price) > 0);
}

// Slot from a variant of a model card. key matches liveMaths.rebateKey(), so Live's saved
// rebate for that variant is found the same way.
export function slotFromVariant(card, v) {
  return {
    key: `${card.id}:${v.model_id}`,
    listingId: card.id,
    variantId: v.model_id,
    name: String(v.variant || '').trim() || String(card.model || '').trim() || 'Car',
    price: Number(v.price) || 0,
    photo: photosOf(card)[0] || null,
  };
}

// Slot from one of the seller's listings. The name leaves out what the header already
// says (sameBrand, sameModel), so "Proton S70 Premium" next to "Proton S70 Flagship"
// prints as "Premium" and "Flagship" under one "PROTON S70".
export function slotFromCar(car, { dropBrand = false, dropModel = false } = {}) {
  const parts = [];
  if (car?.year && !isModelCard(car)) parts.push(String(car.year));
  if (!dropBrand && car?.brand) parts.push(String(car.brand).trim());
  if (!dropModel && car?.model) parts.push(String(car.model).trim());
  if (car?.variant) parts.push(String(car.variant).trim());
  return {
    key: String(car?.id || ''),
    listingId: car?.id || null,
    variantId: null,
    name: parts.filter(Boolean).join(' ') || String(car?.model || car?.brand || 'Car'),
    price: num(car?.selling_price ?? car?.price),
    photo: photosOf(car)[0] || null,
  };
}

const norm = (s) => String(s || '').trim().toLowerCase();

// The poster's title. Variants: the card's brand + model. Cars: the shared brand and
// model when every car has them, else the plain "choose your car" heading.
export function comboHeader(mode, cars) {
  const list = (cars || []).filter(Boolean);
  if (!list.length) return { brand: '', title: '', shared: 'none' };
  const first = list[0];
  if (mode === 'variants') return { brand: String(first.brand || '').trim(), title: String(first.model || first.brand || '').trim(), shared: 'model' };
  const sameBrand = !!first.brand && list.every((c) => norm(c.brand) === norm(first.brand));
  const sameModel = sameBrand && !!first.model && list.every((c) => norm(c.model) === norm(first.model));
  if (sameModel) return { brand: String(first.brand).trim(), title: String(first.model).trim(), shared: 'model' };
  if (sameBrand) return { brand: String(first.brand).trim(), title: '', shared: 'brand' };
  return { brand: '', title: '', shared: 'none' };
}

// Slots for the "cars" way, names shortened by what the header already prints.
export function slotsFromCars(cars) {
  const head = comboHeader('cars', cars);
  return (cars || []).filter(Boolean).map((c) => slotFromCar(c, { dropBrand: head.shared !== 'none', dropModel: head.shared === 'model' }));
}

// Toggle one pick in a list capped at `max`. A new pick past the cap replaces the
// oldest one that is not locked (the opened car stays first in the "cars" way).
export function togglePick(list, id, max, locked = null) {
  const cur = (list || []).filter(Boolean);
  if (cur.includes(id)) return id === locked ? cur : cur.filter((x) => x !== id);
  const next = [...cur, id];
  while (next.length > max) {
    const drop = next.findIndex((x) => x !== locked);
    if (drop < 0) break;
    next.splice(drop, 1);
  }
  return next;
}

// The figures. slots: [{ key, name, price }], prices/rebates: overrides by slot key
// (the seller can change a price or add a rebate before making the poster).
// Returns { ok, error?, errorAt?, years, rate, basis, depPct, highValue, items[] }
// items: [{ key, name, price, rebate, deposit, monthly }].
export function comboNumbers({ slots, prices = {}, rebates = {}, depPct = COMBO_DEFAULT_DEPOSIT, rate, basis = 'eir', years = POSTER_TENURES[0] }) {
  const list = (slots || []).filter(Boolean);
  const y = POSTER_TENURES.includes(Number(years)) ? Number(years) : POSTER_TENURES[0];
  const b = basis === 'flat' ? 'flat' : 'eir';
  const base = { years: y, rate: num(rate), basis: b, depPct: num(depPct), items: [] };
  if (list.length < 2) return { ...base, ok: false, error: 'count' };
  if (!(num(depPct) > 0)) return { ...base, ok: false, error: 'deposit' };
  const items = [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    const price = prices[s.key] !== undefined && prices[s.key] !== '' ? num(prices[s.key]) : num(s.price);
    const rebate = num(rebates[s.key]);
    const deposit = depositFromShare(depPct, price - rebate);
    const n = loanPosterNumbers({ price, deposit, rate, basis: b, rebate });
    if (!n.ok) return { ...base, ok: false, error: n.error, errorAt: i };
    const row = n.rows.find((r) => r.years === y) || n.rows[0];
    items.push({ key: s.key, name: s.name, price, rebate, deposit, monthly: row.monthly, highValue: n.highValue });
  }
  return { ...base, ok: true, items, highValue: items.some((x) => x.highValue) };
}

// What the sheet says when a combo cannot be made. {name} = the car that stopped it.
export const COMBO_ERRORS = {
  count: 'Pick the cars for the poster.',
  deposit: 'Pick a deposit.',
  price: 'Enter a price for {name}.',
  rebate: 'The rebate on {name} must be less than its price.',
  insurance: 'Check the figures for {name}.',
  rate: 'Enter an interest rate (EIR up to 20%, flat up to 10%).',
};
export function comboErrorText(numbers, slots) {
  if (!numbers || numbers.ok) return '';
  const name = numbers.errorAt != null ? slots?.[numbers.errorAt]?.name || 'this car' : 'this car';
  return (COMBO_ERRORS[numbers.error] || COMBO_ERRORS.price).replace('{name}', name);
}
