// CAR-SIZE (owner, 2026-12-08: "why is the S70 RS image smaller than other models"): every place that
// shows a new-car cut-out used to give every car the SAME WIDTH. A long, low car (S70 RS, e.MAS 7, a
// sedan shot side-on) then came out much shorter than an SUV and read as a smaller car.
// The rule now: every car gets the same AREA on screen (width x height), so a long car is wider and a
// tall car narrower. The longest common shape (REF_AR) keeps the full width; any car squarer than that
// is drawn at `carSizeK(ar)` of the full width. Never wider than the full width, so no layout grows.
// One rule for the saved frame (cutoutFrame.js), Live (LiveStudio, LivePresenter), the business-card
// ring (CarRing) and the configurator (ModelPicker). `npm run test:carsize`.
// Width / height of the longest car shape we expect (e.MAS 7 PHEV side view is ~2.67, S70 RS ~2.5).
export const REF_AR = 2.6;
// Share of the full width a car of this shape (width / height) is drawn at. 1 for REF_AR and longer.
export function carSizeK(ar) {
    if (!(ar > 0))
        return 1;
    return Math.min(1, Math.sqrt(ar / REF_AR));
}
