// PRICE-HIDE (owner, 2026-12-02): a seller can hide a car's price from the public
// (`car_listings.hide_price`, migration 20261203a). The DATABASE does the hiding:
// public_car_listings returns selling_price / original_price / previous_price NULL for
// a hidden car, so a public page never even receives the number.
//
// That makes "no price on a public page" mean "the seller hid it" (every live car has
// a price; checked 2026-12-02), so every public surface shows ONE line for it:
// HIDDEN_PRICE_TEXT. Never "RM 0", "P.O.R" or a monthly worked out from nothing.

export const HIDDEN_PRICE_TEXT = 'Contact for enquiries'; // car page button (owner, 2026-12-02)
export const HIDDEN_PRICE_TEXT_MS = 'Hubungi untuk pertanyaan';
export const HIDDEN_PRICE_SHORT = 'Enquire'; // compact spots: car page top bar, gallery, compare, crawler lists
// On a car CARD the word sits where the price is, in the price's red (owner, 2026-12-02).
export const HIDDEN_PRICE_CARD = 'Enquire';
export const HIDDEN_PRICE_SHORT_MS = 'Tanya';
export const HIDDEN_PRICE_CARD_MS = 'Tanya';

// Malay first (owner, 2026-12-02): lang is 'ms' or 'en'; anything else reads as English.
const isMs = (lang) => String(lang || '').startsWith('ms');
export const hiddenPriceText = (lang) => (isMs(lang) ? HIDDEN_PRICE_TEXT_MS : HIDDEN_PRICE_TEXT);
export const hiddenPriceShort = (lang) => (isMs(lang) ? HIDDEN_PRICE_SHORT_MS : HIDDEN_PRICE_SHORT);
export const hiddenPriceCard = (lang) => (isMs(lang) ? HIDDEN_PRICE_CARD_MS : HIDDEN_PRICE_CARD);

// The price a PUBLIC surface may show, or null. Also honours the flag itself, so a
// public surface that happens to read car_listings directly still never shows it.
export function publicPrice(car) {
  if (!car || car.hide_price === true) return null;
  const n = Number(car.selling_price);
  return n > 0 ? n : null;
}

export const isPriceHidden = (car) => publicPrice(car) == null;

// The CarForm switch (dealer side only) sends hide_price only when ticked or already on the car,
// so it is safe before migration 20261203a; ticking it before then says "switches on tonight".
