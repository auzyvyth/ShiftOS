// AVATAR-SQUARE (owner, 2026-12-06): the profile photo is always a SQUARE file; the page, chat and cards
// draw it inside a circle. The seller picks which square of their photo is kept (move + zoom) while a
// circle outline shows what the round version will look like. Pure maths, no DOM: `npm run test:avatarcrop`.
//
// The photo is covered over a square frame. zoom 1 = the shorter side fills the frame, zoom 4 = a quarter of it.
// pan is how far the photo has been moved, in FRAME widths (frame-size independent), so a phone and a desktop
// preview describe the same crop.

export const AVATAR_ZOOM = { min: 1, max: 4, def: 1 };
export const AVATAR_OUT = 800; // px, the saved square

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

// The square of the ORIGINAL photo that is kept: { sx, sy, size } in the photo's own pixels.
export function cropSource(nat, zoom, pan) {
  const w = Math.max(1, num(nat?.w, 1));
  const h = Math.max(1, num(nat?.h, 1));
  const z = clamp(num(zoom, 1), AVATAR_ZOOM.min, AVATAR_ZOOM.max);
  const size = Math.min(w, h) / z;
  // Moving the photo right shows more of its left side, so the kept square moves left.
  const sx = clamp(w / 2 - num(pan?.x) * size - size / 2, 0, w - size);
  const sy = clamp(h / 2 - num(pan?.y) * size - size / 2, 0, h - size);
  return { sx, sy, size };
}

// A pan that keeps the square inside the photo (the photo can never be dragged off the frame).
export function clampPan(nat, zoom, pan) {
  const { sx, sy, size } = cropSource(nat, zoom, pan);
  const w = Math.max(1, num(nat?.w, 1));
  const h = Math.max(1, num(nat?.h, 1));
  return { x: (w / 2 - size / 2 - sx) / size, y: (h / 2 - size / 2 - sy) / size };
}

// CSS for the photo inside a square box, all in % of the box so no measuring is needed:
// width = how many boxes wide the photo is, left/top = where the kept square starts.
export function cropCss(nat, zoom, pan) {
  const { sx, sy, size } = cropSource(nat, zoom, pan);
  const w = Math.max(1, num(nat?.w, 1));
  return { width: `${(w / size) * 100}%`, left: `${-(sx / size) * 100}%`, top: `${-(sy / size) * 100}%` };
}

// What the seller should know about a photo before accepting it.
export function avatarAdvice(nat) {
  const w = num(nat?.w);
  const h = num(nat?.h);
  if (!w || !h) return null;
  if (Math.min(w, h) < 300) return 'small';
  return null;
}
