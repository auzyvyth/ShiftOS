// STOCK-VS-CATALOGUE (owner, 2026-12-26): a new-car model card is the brand's catalogue, used by its sales
// advisors to show buyers. Nobody holds it as stock. Never add cards into "cars for sale" or any car count.
// Public view rows carry `is_model_card`; car_listings table rows don't, so test the two columns it is made from.
export const isCatalogueCard = (c) =>
  !!c && (c.is_model_card === true || (c.is_model_card == null && !!c.new_car_model_id && !c.new_car_unit));

/** A list split into { cars: real stock, models: catalogue cards }. */
export function splitStock(list) {
  const cars = [];
  const models = [];
  for (const c of list || []) (isCatalogueCard(c) ? models : cars).push(c);
  return { cars, models };
}
