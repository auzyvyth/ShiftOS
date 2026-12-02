// PRICE-HIDE (owner, 2026-12-02): a seller can hide a car's price from the public
// (`car_listings.hide_price`, migration 20261203a). The DATABASE does the hiding:
// public_car_listings returns selling_price / original_price / previous_price NULL for
// a hidden car, so a public page never even receives the number.
//
// That makes "no price on a public page" mean "the seller hid it" (every live car has
// a price; checked 2026-12-02), so every public surface shows ONE line for it:
// HIDDEN_PRICE_TEXT. Never "RM 0", "P.O.R" or a monthly worked out from nothing.

export const HIDDEN_PRICE_TEXT = 'Contact seller for price';
export const HIDDEN_PRICE_TEXT_MS = 'Hubungi penjual untuk harga';
export const HIDDEN_PRICE_SHORT = 'Contact for price';
// On a car CARD the word sits where the price is, in the price's red (owner, 2026-12-02).
export const HIDDEN_PRICE_CARD = 'Contact';

export const hiddenPriceText = (lang) => (lang === 'ms' ? HIDDEN_PRICE_TEXT_MS : HIDDEN_PRICE_TEXT);

// The price a PUBLIC surface may show, or null. Also honours the flag itself, so a
// public surface that happens to read car_listings directly still never shows it.
export function publicPrice(car) {
  if (!car || car.hide_price === true) return null;
  const n = Number(car.selling_price);
  return n > 0 ? n : null;
}

export const isPriceHidden = (car) => publicPrice(car) == null;

// The switch in CarForm stays OFF until migration 20261203a (the hide_price column)
// is applied: before it, saving the key fails. Flip to true in the SAME release that
// applies the migration. The public side needs no switch: it only reacts to a missing price.
export const HIDE_PRICE_LIVE = false;
