// Shared canvas-poster image helpers: the quotation poster
// (FinancingCalculator.jsx) and the loan poster (components/poster) both draw
// remote photos onto a <canvas>, and both need the same service-worker-safe
// loader. One copy.
import { cdnImg } from './img.js';

// Remote images (car photo, seller avatar) live on the Supabase CDN. A <canvas>
// can only draw a fully-loaded, same-origin-safe HTMLImageElement, so we fetch →
// dataURL → decode into an Image first (this also normalises any format, incl.
// webp). Every step is wrapped so a failed or blocked image never breaks the
// poster — that element simply doesn't render and the layout falls back.

//
// Never fetch the raw storage URL first: the service worker caches car photos
// CacheFirst (vite.config.js `car-images-v1`) and keeps OPAQUE copies from
// plain <img> loads. A cors fetch of that URL gets the opaque copy back
// (status 0, unreadable), so any car already viewed on this device printed
// "No photo". The resizer URL is on another host the worker never caches,
// and also shrinks a multi-MB photo to what the poster draws. The raw URL,
// cache-busted so it misses the worker's cache, is the fallback.
const readDataUrl = (url) => fetch(url, { mode: 'cors' })
  .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('bad status'))))
  .then((blob) => new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  }));

export const fetchDataUrl = async (url) => {
  if (!url) return null;
  const sized = cdnImg(url, 1200, 85);
  const bust = `${url}${url.includes('?') ? '&' : '?'}poster=1`;
  for (const candidate of [...new Set([sized, bust])]) {
    try { return await readDataUrl(candidate); } catch { /* try the next */ }
  }
  return null;
};

export const loadImg = (dataUrl) => new Promise((resolve) => {
  if (!dataUrl) return resolve(null);
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = dataUrl;
});

export const roundRectPath = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

// Cover-crop a loaded image directly into a rounded box on the poster canvas
// (the box fills, centre-crops to the box's aspect, and clips to rounded corners).
export const drawCover = (ctx, img, x, y, w, h, r = 0) => {
  ctx.save();
  if (r > 0) { roundRectPath(ctx, x, y, w, h, r); ctx.clip(); }
  const ar = img.width / img.height, tar = w / h;
  let sw, sh, sx, sy;
  if (ar > tar) { sh = img.height; sw = sh * tar; sx = (img.width - sw) / 2; sy = 0; }
  else { sw = img.width; sh = sw / tar; sx = 0; sy = (img.height - sh) / 2; }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
};

// Show the WHOLE photo in a box, never cropped and never stretched (owner, 2026-11-29: the car
// looked zoomed and stretched in the template). The photo is scaled to fit inside the box
// (`contain`); the leftover space is filled with a soft, darkened copy of the same photo, so a
// 4:3 shot in a wide band does not leave bare bars. A photo whose shape is already close to the box
// (within 12%) just fills it, because a sliver of crop is better than two thin bars.
// The soft copy is made by shrinking and re-enlarging (not ctx.filter, which Safari ignores), in
// HALVING / DOUBLING steps: one 24x jump each way drew visible soft squares (2026-12-09, "pixelated
// but blurred"). A see-through photo (a cut-out car) gets a plain studio backdrop instead: blurring
// it blurs the car itself into blotches (same rule as BACKDROP-1), and it is never cover-cropped.
const alphaCache = new WeakMap();
export const hasTransparency = (img) => {
  if (alphaCache.has(img)) return alphaCache.get(img);
  let out = false;
  try {
    const c = document.createElement('canvas'); c.width = 24; c.height = 24;
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, 24, 24);
    const d = cx.getImageData(0, 0, 24, 24).data;
    for (let i = 3; i < d.length; i += 4) { if (d[i] < 250) { out = true; break; } }
  } catch { out = false; } // a tainted canvas cannot be read: treat it as a normal photo
  alphaCache.set(img, out);
  return out;
};

// Shrink the crop to ~1/24 of the box by halves, then grow it back by doubles: each step blends
// neighbours, so the result is a smooth blur with no squares.
const softCopy = (img, sx, sy, sw, sh, w, h) => {
  const tw = Math.max(8, Math.round(w / 24)), th = Math.max(8, Math.round(h / 24));
  let cur = img, cw = sw, ch = sh, ox = sx, oy = sy;
  const step = (nw, nh) => {
    const c = document.createElement('canvas'); c.width = nw; c.height = nh;
    const cx = c.getContext('2d'); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
    cx.drawImage(cur, ox, oy, cw, ch, 0, 0, nw, nh);
    cur = c; cw = nw; ch = nh; ox = 0; oy = 0;
  };
  while (cw / 2 > tw && ch / 2 > th) step(Math.round(cw / 2), Math.round(ch / 2));
  step(tw, th);
  while (cw * 2 < w && ch * 2 < h) step(cw * 2, ch * 2);
  return cur;
};

export const drawFit = (ctx, img, x, y, w, h, r = 0) => {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const ar = iw / ih, tar = w / h;
  const clear = hasTransparency(img);
  if (!clear && Math.abs(ar / tar - 1) < 0.12) { drawCover(ctx, img, x, y, w, h, r); return; }
  ctx.save();
  if (r > 0) { roundRectPath(ctx, x, y, w, h, r); ctx.clip(); }
  else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const sc = Math.min(w / iw, h / ih) * (clear ? 0.92 : 1), dw = iw * sc, dh = ih * sc;
  const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
  if (clear) {
    // studio backdrop: a soft light centre on a dark grey, and a floor shadow under the car
    const g = ctx.createRadialGradient(x + w / 2, y + h * 0.42, 0, x + w / 2, y + h * 0.42, Math.max(w, h) * 0.75);
    g.addColorStop(0, '#5a606b'); g.addColorStop(1, '#1c2029');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    const fy = dy + dh * 0.97, sh = Math.max(6, dh * 0.06);
    const s = ctx.createRadialGradient(x + w / 2, fy, 0, x + w / 2, fy, dw * 0.5);
    s.addColorStop(0, 'rgba(0,0,0,0.45)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(x + w / 2, fy); ctx.scale(1, sh / (dw * 0.5)); ctx.translate(-(x + w / 2), -fy);
    ctx.fillStyle = s; ctx.beginPath(); ctx.arc(x + w / 2, fy, dw * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else {
    let sw, sh, sx, sy;
    if (ar > tar) { sh = ih; sw = sh * tar; sx = (iw - sw) / 2; sy = 0; } else { sw = iw; sh = sw / tar; sx = 0; sy = (ih - sh) / 2; }
    ctx.drawImage(softCopy(img, sx, sy, sw, sh, w, h), x, y, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(x, y, w, h);
  }
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
};

// Centre-crop a loaded image into a circle on the poster canvas.
export const drawCircle = (ctx, img, cx, cy, r) => {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const s = Math.min(img.width, img.height);
  ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
};

