import { isSeeThroughPhoto } from './img.js';

// LIVE-KEY (owner, 2026-12-24: "Transparent background doesn't work"): Drevo's stock new-car photos
// are opaque .webp on a plain white or light grey studio background. On the dark classic Live look
// they sat as a white box behind the car. A see-through cut-out (seeThrough.js) needs none of this.
// For a photo whose whole border is one plain light colour, the background is removed in the
// browser: a flood fill from the edges through pixels close to that colour, with a soft edge so the
// car's outline does not look cut with scissors. A photo with a real scene behind the car (a
// dealer's yard, a showroom) fails the border test and is left alone. Pure maths in keyOutPlainBg
// (tests/whiteKey.test.mjs covers it); the canvas work is in whiteKeyCutout.

// Is the border one plain light colour? Returns the background colour [r, g, b] or null.
export function plainLightBorder(data, w, h, { minLight = 200, maxTint = 24, share = 0.9 } = {}) {
  let n = 0, hit = 0, sr = 0, sg = 0, sb = 0;
  const look = (x, y) => {
    const i = (y * w + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    n++;
    if (a < 250) return;
    const lo = Math.min(r, g, b), hi = Math.max(r, g, b);
    if (lo >= minLight && hi - lo <= maxTint) { hit++; sr += r; sg += g; sb += b; }
  };
  for (let x = 0; x < w; x++) { look(x, 0); look(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { look(0, y); look(w - 1, y); }
  if (!n || hit / n < share) return null;
  return [sr / hit, sg / hit, sb / hit];
}

// Grows (max) or shrinks (min) a 0/1 mask by r pixels in every direction (a square), in two passes.
function spread(mask, w, h, r, grow) {
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  const pick = grow ? 1 : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 1 - pick;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) if (mask[y * w + k] === pick) { v = pick; break; }
      tmp[y * w + x] = v;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let v = 1 - pick;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) if (tmp[k * w + x] === pick) { v = pick; break; }
      out[y * w + x] = v;
    }
  }
  return out;
}

// Makes the plain background see-through, in place. Returns false (data untouched) when the
// border is not one plain light colour. `tol` is how far (0-255, per channel) a pixel may be from
// the background colour and still count as background. The studio background is one flat colour
// (read from a lossless copy), so `tol` is small: a white car's bonnet shades through that same
// grey, and a wide tolerance flooded into it. The thin lines the fill still finds along such a
// bonnet are taken out again (`open` pixels: shrink the background, then grow it back).
export function keyOutPlainBg(data, w, h, { tol = 3, open = 2, soft = 48, minGone = 0.2 } = {}) {
  const bg = plainLightBorder(data, w, h);
  if (!bg) return false;
  const [br, bgc, bb] = bg;
  const N = w * h;
  const dist = new Uint8Array(N);
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    dist[p] = Math.min(255, Math.max(Math.abs(data[i] - br), Math.abs(data[i + 1] - bgc), Math.abs(data[i + 2] - bb)));
  }
  // 1 = background, reached from the edge through close pixels only, so a white grille or a
  // window reflection inside the car outline stays.
  let out = new Uint8Array(N);
  const stack = new Int32Array(N);
  let top = 0;
  const seed = (p) => { if (!out[p] && dist[p] <= tol) { out[p] = 1; stack[top++] = p; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (top) {
    const p = stack[--top];
    const x = p % w;
    if (x > 0) seed(p - 1);
    if (x < w - 1) seed(p + 1);
    if (p >= w) seed(p - w);
    if (p < N - w) seed(p + w);
  }
  if (open > 0) {
    const opened = spread(spread(out, w, h, open, false), w, h, open, true);
    for (let p = 0; p < N; p++) out[p] = out[p] & opened[p];
    // A gap in the outline (a thin line of studio grey) let the fill into a bonnet. The opening cut
    // that line; what it left on the far side is no longer joined to the edge, so it stays car.
    const keep = new Uint8Array(N);
    const take = (p) => { if (out[p] && !keep[p]) { keep[p] = 1; stack[top++] = p; } };
    for (let x = 0; x < w; x++) { take(x); take((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { take(y * w); take(y * w + w - 1); }
    while (top) {
      const p = stack[--top];
      const x = p % w;
      if (x > 0) take(p - 1);
      if (x < w - 1) take(p + 1);
      if (p >= w) take(p - w);
      if (p < N - w) take(p + w);
    }
    out = keep;
  }
  // A studio shot is mostly background. A real photo on a light wall (grain, light falloff) lets
  // the fill go almost nowhere: leave that photo as it is.
  let gone = 0;
  for (let p = 0; p < N; p++) gone += out[p];
  if (gone < N * minGone) return false;
  // Soft edge: a car pixel next to the background is a blend of car and background (anti-aliased
  // outline), so it gets part alpha by how far it is from the background colour, and the
  // background's share is taken out of its colour so no light fringe is left on a dark stage.
  // Two pixels deep: a resized or compressed photo spreads the blend over more than one pixel, and
  // one ring left a thin light rim around the car on the dark stage.
  const ring = new Uint8Array(N);
  const touches = (m, p) => {
    const x = p % w;
    return (x > 0 && m[p - 1]) || (x < w - 1 && m[p + 1]) || (p >= w && m[p - w]) || (p < N - w && m[p + w]);
  };
  for (let p = 0; p < N; p++) if (!out[p] && touches(out, p)) ring[p] = 1;
  for (let p = 0; p < N; p++) if (!out[p] && !ring[p] && touches(ring, p)) ring[p] = 2;
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    if (out[p]) { data[i + 3] = 0; continue; }
    if (!ring[p] || dist[p] >= soft) continue;
    const a = Math.max(ring[p] === 1 ? 0.12 : 0.35, (dist[p] - tol) / (soft - tol));
    data[i + 3] = Math.round(255 * a);
    data[i] = Math.max(0, Math.min(255, Math.round((data[i] - (1 - a) * br) / a)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round((data[i + 1] - (1 - a) * bgc) / a)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round((data[i + 2] - (1 - a) * bb) / a)));
  }
  return true;
}

// Where the car is after keying: { x, y, w, h } as fractions, or null.
function keyedBox(data, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= 40) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
}

// The copy the key reads: the original file, the same request seeThrough.js makes for its corner
// check (so the browser has it already). Only .png / .webp are read: Drevo's stock photos are .webp
// with the studio background still one flat colour, while a dealer's own photo is a .jpg (a real
// scene, and a raw upload can be megabytes) and is never keyed.
export function keySourceUrl(url) {
  return url + (url.includes('?') ? '&' : '?') + 'a=1';
}

// url (the original photo URL) -> Promise<{ canvas, box } | null>. canvas holds the keyed photo, box
// the car's outline in the same form as seeThroughBox gives, so PhotoFit draws both alike. Kept for
// the session; a failed load is not kept, so the next car change tries again.
const cache = new Map();
const CACHE_MAX = 40;
export function whiteKeyCutout(url) {
  if (!isSeeThroughPhoto(url) || typeof document === 'undefined') return Promise.resolve(null);
  if (cache.has(url)) return cache.get(url);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        const nw = img.naturalWidth, nh = img.naturalHeight;
        if (!nw || !nh) { resolve(null); return; }
        // 960 wide is what the stage draws (PHOTO_W in the presenter) and keeps the work small.
        const k = Math.min(1, 960 / nw);
        const w = Math.round(nw * k), h = Math.round(nh * k);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const im = ctx.getImageData(0, 0, w, h);
        if (!keyOutPlainBg(im.data, w, h)) { resolve(null); return; }
        const b = keyedBox(im.data, w, h);
        // Almost nothing left, or almost nothing removed: not a car on a studio background.
        if (!b || b.w < 0.2 || b.h < 0.1 || (b.w > 0.98 && b.h > 0.98)) { resolve(null); return; }
        ctx.putImageData(im, 0, 0);
        // The canvas itself is drawn (PhotoFit copies it), never turned back into an image file: on
        // staging a re-encoded file (toBlob) came back with the background painted solid white.
        resolve({ canvas: c, box: { ...b, ar: w / h } });
      } catch { resolve(null); }
    };
    img.onerror = () => { cache.delete(url); resolve(null); };
    img.src = keySourceUrl(url);
  });
  cache.set(url, p);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return p;
}
