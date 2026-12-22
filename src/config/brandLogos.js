// Brand logo files in /public/brands, the ONE map (the marketplace's New-car picker and brand row,
// and the dealer site's brand strip read it). A brand is listed here only once its CURRENT logo
// is in that folder; every other brand renders as a wordmark. (The old proton.svg was the
// ProtonMail logo; proton.png + byd.png + perodua.png came from the owner, 2026-10-22.)
// hyundai.png + jetour.png came from the owner, 2026-12-20. His Jetour file was white on
// see-through, which vanishes on the white plates every logo sits on, so jetour.png is the
// same shape recoloured to near black (#1a1a1a). Swap in an official dark file if he sends one.
// The other files in /public/brands are not listed on purpose: nobody has checked them
// (hyundai.svg included: hyundai.png replaces it).
//
// Where this map shows up (one change here reaches all of them):
//   marketplace  NewCarPicker, NewBrandRow, BrandFeature, FiltersPanel, Deals page banner
//   dealer site  storefront/sections/Brands (brand strip)
//   Premium page agent/site/ModelPicker brand strip: shown when a seller has model cards
//                in 2+ brands; it draws the logo as a black / white silhouette (CSS filter).
// The keys must match new_car_models.brand exactly (see NEW_CAR_BRANDS in utils/newCars.js).
export const LOGOS = {
  Proton: '/brands/proton.png', Perodua: '/brands/perodua.png', Toyota: '/brands/toyota.svg',
  BYD: '/brands/byd.png', Honda: '/brands/honda.svg', Jaecoo: '/brands/jaecoo.png',
  Hyundai: '/brands/hyundai.png', Jetour: '/brands/jetour.png',
};
