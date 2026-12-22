// Draws the poster styles (POSTER-6) onto a canvas. One entry point,
// renderPoster(), picks the style; "kiraan" is the original loan poster.
//
// The preview and the downloaded file go through this SAME function with the
// same inputs, so the file is exactly what the seller saw. Only two things
// differ, and both are deliberate: the preview carries a faint diagonal
// "PREVIEW" word, and the download is drawn at twice the pixel density.
//
// Every number comes from loanPosterNumbers(); every fact from the listing row
// through src/utils/posterStyles.js. Nothing here does maths or invents words.
// Layout is Drevo's own (see docs/POSTER_TEMPLATES_PLAN.md).

import { roundRectPath, drawFit, drawCircle } from '../../utils/posterImage.js';
import { POSTER_COPY, fmtRM, fmtPct } from '../../utils/loanPoster.js';
import { COMBO_W, COMBO_H } from '../../utils/comboPoster.js';
import {
  mixHex, fitInside, styleOf, paletteOf, RIBBON_TEXT, photosOf, featureStrip, specParts, photoPlan, tintFromRgb, CARD_FALLBACK_TINT, styleAvailable,
} from '../../utils/posterStyles.js';
import { renderLoanPoster, cachedImage, ensureFonts } from './renderLoanPoster.js';
import { cutoutBounds, placeCar, drawCarShadow } from '../studio/backdrops.js';
import { carSizeK } from '../../utils/carSize.js';

const FAMILY = "'Outfit', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const DISPLAY = "'Bebas Neue', 'Outfit', Impact, sans-serif";
const SLANT = 0.16;
// The 2 in 1 / 3 in 1 poster is set in Inter, title included (owner, 2026-12-19: "follow the
// ad", the v4 ad's app-combo frames). Loaded only when a combo poster is drawn.
const COMBO_FAMILY = "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

function kit(ctx, base = FAMILY) {
  const setFont = (size, weight, family) => { ctx.font = `${weight} ${size}px ${family || base}`; };
  const spacingOn = (px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`; };
  const measure = (str, size, weight = 400, family, spacing = 0) => {
    setFont(size, weight, family); spacingOn(spacing);
    const w = ctx.measureText(str).width; spacingOn(0); return w;
  };
  // align left | center | right. A letter-spaced string carries one trailing
  // space of tracking, so centred text is nudged back by half of it.
  const text = (str, x, y, { size = 24, weight = 400, color = '#fff', align = 'left', spacing = 0, family, slant = 0 } = {}) => {
    ctx.save();
    setFont(size, weight, family); spacingOn(spacing);
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    const dx = align === 'center' ? spacing / 2 : align === 'right' ? spacing : 0;
    ctx.translate(x + dx, y);
    if (slant) ctx.transform(1, 0, -slant, 1, 0, 0);
    ctx.fillText(str, 0, 0);
    ctx.restore();
  };
  const fit = (str, max, size, weight, min, family, spacing = 0) => {
    let s = size;
    while (s > min && measure(str, s, weight, family, spacing) > max) s -= 2;
    let out = str;
    while (out.length > 1 && measure(out, s, weight, family, spacing) > max) out = `${out.slice(0, -2)}…`;
    return { str: out, size: s };
  };
  const poly = (pts, fill, stroke, lw = 2) => {
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
  };
  const box = (x, y, w, h, r, fill) => { roundRectPath(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); };
  const vfade = (x, y, w, h, from, to) => {
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, from); g.addColorStop(1, to);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  };
  return { text, measure, fit, poly, box, vfade };
}

const initialOf = (seller) => String(seller?.full_name || '?').trim().charAt(0).toUpperCase();

// Seller bar: photo, name, role + page link on the left, WhatsApp on the right.
function sellerBar(ctx, k, { y, h, W, P, seller, copy, pageUrl, accent, scale = 1, avatarImg }) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, y, W, h);
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(0, y, W, 2);
  const r = Math.round(28 * scale), cx = P + r, cy = y + h / 2;
  if (avatarImg) drawCircle(ctx, avatarImg, cx, cy, r);
  else {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = accent; ctx.fill();
    k.text(initialOf(seller), cx, cy + 9 * scale, { size: 26 * scale, weight: 800, align: 'center' });
  }
  const phone = seller?.whatsapp_number || seller?.phone || '';
  const rightW = phone ? Math.max(k.measure(phone, 31 * scale, 800), 140) : 0;
  const nameX = cx + r + 18 * scale, maxW = W - P - nameX - (rightW ? rightW + 24 : 0);
  const name = k.fit(String(seller?.full_name || '').trim() || ' ', maxW, 25 * scale, 800, 16);
  k.text(name.str, nameX, cy - 2 * scale, { size: name.size, weight: 800 });
  const link = pageUrl ? pageUrl.replace(/^https?:\/\//, '') : '';
  const sub = k.fit([String(seller?.job_title || '').trim() || copy.advisor, link].filter(Boolean).join(' · '), maxW, 18 * scale, 500, 13);
  k.text(sub.str, nameX, cy + 24 * scale, { size: sub.size, weight: 500, color: 'rgba(255,255,255,0.62)' });
  if (phone) {
    k.text(copy.contact, W - P, cy - 14 * scale, { size: 14 * scale, weight: 700, color: 'rgba(255,255,255,0.55)', align: 'right', spacing: 3 });
    k.text(phone, W - P, cy + 24 * scale, { size: 31 * scale, weight: 800, align: 'right' });
  }
}

const previewMark = (ctx, k, W, H, word) => {
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 6);
  k.text(word, 0, 0, { size: 150, weight: 800, color: 'rgba(255,255,255,0.09)', align: 'center', spacing: 12 });
  ctx.restore();
};

const money = (n) => `RM ${fmtRM(n)}`;
const termsLine = (c, numbers) => {
  const main = numbers.rows[0];
  // optional rebate + insurance first, each its own words (loanPoster.js rules)
  const extras = [];
  if (numbers.rebate > 0) extras.push(`- RM ${fmtRM(numbers.rebate)} ${c.rebate}`);
  if (numbers.insurance > 0) extras.push(c.insurance(fmtRM(numbers.insurance)));
  return [...extras, c.terms(fmtRM(numbers.deposit), main.years, fmtPct(numbers.rate), numbers.basis)].join(' · ');
};

// ───────────────────────── Showroom 1080x1350 ─────────────────────────
function drawShowroom(ctx, k, o) {
  const { car, seller, numbers, c, lang, pageUrl, palette, ribbon, photos, avatarImg } = o;
  const W = 1080, H = 1350, pal = paletteOf(palette);
  const plan = photoPlan('showroom', photos.length);
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 540, 0, W / 2, 540, 540);
  glow.addColorStop(0, pal.glow); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 150, W, 700);

  // right-hand wedge sits BEHIND the photo, like the glow
  ctx.save(); ctx.globalAlpha = 0.4; k.poly([[W, 300], [W, 660], [W - 150, 660]], pal.accent); ctx.restore();
  // Hero. A cut-out car stands on the glow with its shadow; otherwise the photo
  // fills the band (and fades into the page top and bottom).
  const HY = 300, HH = 480;
  if (o.cutout) {
    const place = placeCar({ bounds: cutoutBounds(o.cutout), W, H, zone: { x: 4, y: (HY / H) * 100, w: 92, h: (HH / H) * 100 }, fit: { size: 1, lift: 0 } });
    drawCarShadow(ctx, place);
    ctx.save(); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(o.cutout, place.sx, place.sy, place.sw, place.sh, place.dx, place.dy, place.dw, place.dh);
    ctx.restore();
  } else {
    if (photos[0]) drawFit(ctx, photos[0], 0, HY, W, HH, 0);
    else { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, HY, W, HH); k.text(c.noPhoto, W / 2, HY + HH / 2, { size: 30, weight: 600, color: 'rgba(255,255,255,0.5)', align: 'center' }); }
    k.vfade(0, HY, W, 150, pal.bg, 'rgba(0,0,0,0)');
    const bottomFade = ctx.createLinearGradient(0, HY + HH - 200, 0, HY + HH);
    bottomFade.addColorStop(0, 'rgba(0,0,0,0)'); bottomFade.addColorStop(1, pal.bg);
    ctx.fillStyle = bottomFade; ctx.fillRect(0, HY + HH - 200, W, 200);
  }

  // corner wedge, top left (over the photo's fade)
  ctx.save(); ctx.globalAlpha = 0.9; k.poly([[0, 0], [210, 0], [0, 150]], pal.accent); ctx.restore();

  // header: brand small, model + variant big and slanted, spec line
  const brand = String(car?.brand || '').toUpperCase();
  if (brand) k.text(brand, W / 2, 64, { size: 24, weight: 700, color: 'rgba(255,255,255,0.75)', align: 'center', spacing: 10 });
  const model = String(car?.model || car?.brand || 'CAR').toUpperCase();
  const variant = String(car?.variant || '').toUpperCase();
  const full = variant ? `${model} ${variant}` : model;
  const t = k.fit(full, 960, 140, 400, 60, DISPLAY);
  const modelW = k.measure(model, t.size, 400, DISPLAY), spaceW = k.measure(' ', t.size, 400, DISPLAY);
  const totalW = k.measure(full, t.size, 400, DISPLAY);
  const tx = (W - totalW) / 2;
  k.text(model, tx, 180, { size: t.size, weight: 400, family: DISPLAY, slant: SLANT });
  if (variant) k.text(variant, tx + modelW + spaceW, 180, { size: t.size, weight: 400, family: DISPLAY, color: pal.accent, slant: SLANT });
  const parts = specParts(car);
  if (parts.length) {
    const size = 26, sp = 7, gap = 22, dot = 9;
    const widths = parts.map((p) => k.measure(p, size, 600, FAMILY, sp));
    const total = widths.reduce((a, b) => a + b, 0) + (parts.length - 1) * (gap * 2 + dot);
    let x = (W - total) / 2;
    parts.forEach((p, i) => {
      k.text(p, x, 238, { size, weight: 600, spacing: sp });
      x += widths[i];
      if (i < parts.length - 1) { ctx.beginPath(); ctx.arc(x + gap + dot / 2, 229, dot / 2, 0, Math.PI * 2); ctx.fillStyle = pal.accent; ctx.fill(); x += gap * 2 + dot; }
    });
  }

  // feature strip
  const feats = featureStrip(car, lang);
  const SY = 778;
  if (feats.length) {
    ctx.fillStyle = pal.accent; ctx.fillRect(36, SY, W - 72, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(36, SY + 70, W - 72, 2);
    const cw = (W - 72) / feats.length;
    feats.forEach((f, i) => {
      const fx = k.fit(f.toUpperCase(), cw - 30, 20, 700, 13, FAMILY, 2);
      k.text(fx.str, 36 + cw * i + cw / 2, SY + 45, { size: fx.size, weight: 700, align: 'center', spacing: 2 });
      if (i) { ctx.fillStyle = pal.accent; ctx.fillRect(36 + cw * i, SY + 16, 2, 40); }
    });
  }

  // thumbs (parallelograms with an accent edge)
  const TH = ribbon && ribbon !== 'none' ? 176 : 226, TY = 866;
  const slots = plan.thumbs;
  if (slots.length) {
    const gap = 18, totalW = W - 48, w = (totalW - gap * (slots.length - 1)) / slots.length, s = 34;
    slots.forEach((idx, i) => {
      const x = 24 + i * (w + gap);
      k.poly([[x + s, TY], [x + w, TY], [x + w - s, TY + TH], [x, TY + TH]], pal.accent);
      ctx.save();
      ctx.beginPath(); [[x + s - 1 + 4, TY + 4], [x + w - 4, TY + 4], [x + w - s + 1 - 4, TY + TH - 4], [x + 4, TY + TH - 4]].forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.clip();
      drawFit(ctx, photos[idx], x, TY, w, TH, 0);
      ctx.restore();
    });
  }

  // ribbon
  if (ribbon && ribbon !== 'none' && RIBBON_TEXT[lang]?.[ribbon]) {
    const rx = 120, rw = W - 240, ry = 1054, rh = 54;
    const g = ctx.createLinearGradient(rx, 0, rx + rw, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.12, pal.accent); g.addColorStop(0.88, pal.accent); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.fillStyle = g; k.poly([[rx + 14, ry], [rx + rw + 14, ry], [rx + rw - 14, ry + rh], [rx - 14, ry + rh]], g); ctx.restore();
    k.text(RIBBON_TEXT[lang][ribbon].toUpperCase(), W / 2, ry + 37, { size: 28, weight: 800, align: 'center', spacing: 2, slant: SLANT });
  }

  // price plates: cash, and from / month on the longest tenure
  const PY = 1150, PH = 90, pw = (W - 72 - 30) / 2, sk = 19;
  const plate = (x, label, drawValue) => {
    k.poly([[x + sk, PY], [x + pw + sk, PY], [x + pw, PY + PH], [x, PY + PH]], pal.plate, pal.accent, 2);
    const lw = k.measure(label.toUpperCase(), 19, 800, FAMILY, 2) + 40;
    k.poly([[x + sk + 6 + 8, PY - 24], [x + sk + 6 + lw + 8, PY - 24], [x + sk + 6 + lw, PY], [x + 6, PY]], pal.accent);
    k.text(label.toUpperCase(), x + sk + 6 + 24, PY - 5, { size: 19, weight: 800, spacing: 2 });
    drawValue(x + 26 + sk / 2);
  };
  plate(36, c.cash, (x) => {
    const f = k.fit(money(numbers.price), pw - 50, 56, 800, 30);
    k.text(f.str, x, PY + 66, { size: f.size, weight: 800, color: pal.plateText });
  });
  // optional rebate: a tag on the right of the cash plate's label row (never a crossed-out price)
  if (numbers.rebate > 0) {
    const tag = `- RM ${fmtRM(numbers.rebate)} ${c.rebate}`.toUpperCase();
    const tw = k.measure(tag, 19, 800, FAMILY, 2) + 40, tx = 36 + pw + sk - tw;
    k.poly([[tx + 8, PY - 24], [tx + tw + 8, PY - 24], [tx + tw, PY], [tx, PY]], '#ffffff');
    k.text(tag, tx + 22, PY - 5, { size: 19, weight: 800, spacing: 2, color: pal.bg });
  }
  plate(36 + pw + 30, c.fromMonth, (x) => {
    const mo = fmtRM(numbers.rows[0].monthly);
    k.text('RM', x, PY + 66, { size: 40, weight: 800, color: pal.plateText });
    const rmW = k.measure('RM', 40, 800) + 8;
    k.text(mo, x + rmW, PY + 66, { size: 56, weight: 800, color: pal.plateText });
    k.text(c.perMonth, x + rmW + k.measure(mo, 56, 800) + 6, PY + 66, { size: 24, weight: 700, color: 'rgba(255,255,255,0.8)' });
  });

  const fine = k.fit(`${termsLine(c, numbers)}. ${numbers.highValue ? c.highValue : c.disclaimer}`, W - 72, 16, 500, 11);
  k.text(fine.str, W / 2, 1256, { size: fine.size, weight: 500, color: 'rgba(255,255,255,0.5)', align: 'center' });
  sellerBar(ctx, k, { y: H - 86, h: 86, W, P: 36, seller, copy: c, pageUrl, accent: pal.accent, avatarImg });
}

// ───────────────────────── Story collage 1080x1920 ─────────────────────────
function drawStory(ctx, k, o) {
  const { car, seller, numbers, c, lang, pageUrl, ribbon, photos, avatarImg } = o;
  const W = 1080, H = 1920, FOOT = 146, GAP = 4, GH = H - FOOT;
  const plan = photoPlan('story', photos.length);
  ctx.fillStyle = '#0d0d0f'; ctx.fillRect(0, 0, W, H);
  const rows = [['top', 360], ['hero', 470], ['split', 450], ...(plan.bottom != null ? [['bottom', 478]] : [])];
  const sum = rows.reduce((a, r) => a + r[1], 0), scale = (GH - GAP * (rows.length - 1)) / sum;
  let y = 0;
  const half = (W - GAP) / 2;
  rows.forEach(([kind, base]) => {
    const h = Math.round(base * scale);
    if (kind === 'top') { drawFit(ctx, photos[plan.top[0]], 0, y, half, h); drawFit(ctx, photos[plan.top[1]], half + GAP, y, half, h); }
    if (kind === 'hero') drawFit(ctx, photos[plan.hero], 0, y, W, h);
    if (kind === 'bottom') drawFit(ctx, photos[plan.bottom], 0, y, W, h);
    if (kind === 'split') {
      let px = 0, pw = W;
      if (plan.split != null) { drawFit(ctx, photos[plan.split], 0, y, half, h); px = half + GAP; pw = half; }
      ctx.fillStyle = '#0d0d0f'; ctx.fillRect(px, y, pw, h);
      textPanel(ctx, k, { x: px, y, w: pw, h, car, numbers, c, lang, ribbon });
    }
    y += h + GAP;
  });
  const fine = k.fit(`${termsLine(c, numbers)}. ${numbers.highValue ? c.highValue : c.disclaimer}`, W - 40, 17, 500, 11);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, GH - 34, W, 34);
  k.text(fine.str, W / 2, GH - 11, { size: fine.size, weight: 500, color: 'rgba(255,255,255,0.6)', align: 'center' });
  ctx.fillStyle = '#000'; ctx.fillRect(0, GH, W, FOOT);
  sellerBar(ctx, k, { y: GH, h: FOOT, W, P: 44, seller, copy: c, pageUrl, accent: '#e11d2a', scale: 1.35, avatarImg });
}

function textPanel(ctx, k, { x, y, w, h, car, numbers, c, lang, ribbon }) {
  const inner = w - 68, cx = x + w / 2;
  const tag = ribbon && ribbon !== 'none' && RIBBON_TEXT[lang]?.[ribbon] ? RIBBON_TEXT[lang][ribbon] : c.forSale;
  const name = [car?.year, car?.brand, car?.model].filter(Boolean).join(' ') || 'Car';
  const sub = [car?.variant, specParts(car).filter((p) => /KM$/i.test(p))[0]?.toLowerCase()].filter(Boolean).join(' · ');
  const feats = featureStrip(car, lang, 2).join(' · ');
  const lines = [];
  lines.push({ h: 26, draw: (yy) => k.text(tag.toUpperCase(), cx, yy + 22, { size: 24, weight: 700, color: '#e11d2a', align: 'center', spacing: 6 }) });
  const nm = k.fit(name, inner, 38, 700, 22);
  lines.push({ h: 48, draw: (yy) => k.text(nm.str, cx, yy + 38, { size: nm.size, weight: 700, align: 'center' }) });
  [sub, feats].filter(Boolean).forEach((t) => {
    const f = k.fit(t, inner, 22, 500, 14);
    lines.push({ h: 32, draw: (yy) => k.text(f.str, cx, yy + 24, { size: f.size, weight: 500, color: 'rgba(255,255,255,0.7)', align: 'center' }) });
  });
  const pr = k.fit(money(numbers.price), inner - 40, 50, 800, 28);
  lines.push({ h: 78, gap: 12, draw: (yy) => { ctx.fillStyle = '#fff'; ctx.fillRect(x + 34, yy, inner, 66); k.text(pr.str, cx, yy + 50, { size: pr.size, weight: 800, color: '#0d0d0f', align: 'center' }); } });
  const mo = `${c.fromMonth.split(' / ')[0]} ${money(numbers.rows[0].monthly)}${c.perMonth}`;
  lines.push({ h: 34, gap: 4, draw: (yy) => k.text(mo, cx, yy + 26, { size: 26, weight: 600, color: 'rgba(255,255,255,0.75)', align: 'center' }) });
  const total = lines.reduce((a, l) => a + l.h + (l.gap || 6), 0);
  let yy = y + Math.max(8, (h - total) / 2);
  lines.forEach((l) => { l.draw(yy); yy += l.h + (l.gap || 6); });
}

// ───────────────────────── Card 1080x1920 ─────────────────────────
function averageTint(img) {
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 8;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, 8, 8);
    const d = cx.getImageData(0, 0, 8, 8).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4;
    return tintFromRgb(r / n, g / n, b / n);
  } catch { return CARD_FALLBACK_TINT; }
}

function drawCard(ctx, k, o) {
  const { car, seller, numbers, c, lang, photos } = o;
  const W = 1080, H = 1920, PX = 119, PW = 842;
  const tint = photos[0] ? averageTint(photos[0]) : CARD_FALLBACK_TINT;
  // The card's own gradient, built from its colour so the hue stays rich: a lift
  // at the top, the colour itself in the middle, a deeper tone at the foot.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, mixHex(tint, '#ffffff', 0.10)); bg.addColorStop(0.42, tint); bg.addColorStop(1, mixHex(tint, '#000000', 0.35));
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // seller name with a red dot on top
  const who = String(seller?.full_name || '').trim().toUpperCase();
  if (who) {
    const f = k.fit(who, 700, 30, 700, 18, FAMILY, 2);
    const tw = k.measure(f.str, f.size, 700, FAMILY, 2), x0 = (W - (tw + 52)) / 2;
    ctx.beginPath(); ctx.arc(x0 + 22, 62, 22, 0, Math.PI * 2); ctx.fillStyle = '#dc2626'; ctx.fill();
    k.text(f.str, x0 + 52, 73, { size: f.size, weight: 700, spacing: 2 });
  }

  // The car. Never cropped: a cut-out stands on the colour with a shadow, a
  // plain photo is shown whole (contain) on a soft card. The photo + the name
  // and facts under it are one block, centred between the top bar and the price.
  const REGION_Y = 130, REGION_H = 1440, GAPN = 56, TEXTH = 96;
  const src = o.cutout || photos[0];
  const cb = o.cutout ? cutoutBounds(o.cutout) : null;
  const iw = cb ? cb.w : (src?.naturalWidth || src?.width || 0), ih = cb ? cb.h : (src?.naturalHeight || src?.height || 0);
  const maxH = REGION_H - GAPN - TEXTH;
  const fitSz = o.cutout ? fitInside(iw, ih, 960, Math.min(maxH, 760)) : fitInside(iw, ih, PW, maxH);
  const blockH = fitSz.h + GAPN + TEXTH;
  const by = REGION_Y + Math.max(0, (REGION_H - blockH) / 2);
  const bx = (W - fitSz.w) / 2;
  if (src && fitSz.w) {
    if (o.cutout) {
      const spot = ctx.createRadialGradient(W / 2, by + fitSz.h * 0.55, 0, W / 2, by + fitSz.h * 0.55, 620);
      const glowHex = mixHex(tint, '#ffffff', 0.32);
      spot.addColorStop(0, `${glowHex}99`); spot.addColorStop(1, `${glowHex}00`);
      ctx.fillStyle = spot; ctx.fillRect(0, by - 200, W, fitSz.h + 500);
      drawCarShadow(ctx, { dx: bx, dw: fitSz.w, dh: fitSz.h, floorY: by + fitSz.h });
      ctx.save(); ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(o.cutout, cb.x, cb.y, cb.w, cb.h, bx, by, fitSz.w, fitSz.h);
      ctx.restore();
    } else {
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
      k.box(bx, by, fitSz.w, fitSz.h, 8, tint); ctx.restore();
      ctx.save(); roundRectPath(ctx, bx, by, fitSz.w, fitSz.h, 8); ctx.clip();
      ctx.drawImage(src, bx, by, fitSz.w, fitSz.h);
      // the photo melts into the card at its foot (and is a touch darker at the top)
      const sheen = ctx.createLinearGradient(0, by, 0, by + fitSz.h);
      sheen.addColorStop(0, 'rgba(0,0,0,0.12)'); sheen.addColorStop(0.3, 'rgba(0,0,0,0)'); sheen.addColorStop(0.6, 'rgba(0,0,0,0)'); sheen.addColorStop(1, tint);
      ctx.fillStyle = sheen; ctx.fillRect(bx, by, fitSz.w, fitSz.h);
      ctx.restore();
    }
  }

  // grade: only a recon car with a grade the seller typed, worded as theirs
  const recon = car?.is_recon === true || String(car?.condition || '').toLowerCase() === 'recon';
  if (recon && car?.auction_grade) {
    const gxx = Math.max(PX, Math.min(PX + PW, bx + fitSz.w) - 170 - 24), gy = by + 24;
    k.box(gxx, gy, 170, 112, 20, 'rgba(8,10,14,0.72)');
    ctx.save(); roundRectPath(ctx, gxx, gy, 170, 112, 20); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke(); ctx.restore();
    k.text(c.auctionGrade, gxx + 85, gy + 34, { size: 17, weight: 700, color: 'rgba(255,255,255,0.7)', align: 'center', spacing: 3 });
    const gv = k.fit(String(car.auction_grade).trim(), 140, 64, 800, 28);
    k.text(gv.str, gxx + 85, gy + 92, { size: gv.size, weight: 800, align: 'center' });
  }

  // name + facts
  const nm = k.fit([car?.year, car?.brand, car?.model].filter(Boolean).join(' ') || 'Car', W - 80, 50, 700, 28);
  k.text(nm.str, W / 2, by + fitSz.h + GAPN, { size: nm.size, weight: 700, align: 'center' });
  const facts = [car?.variant, ...specParts(car).filter((p) => /KM$/i.test(p)).map((p) => p.toLowerCase())].filter(Boolean).join(' · ');
  if (facts) { const f = k.fit(facts, W - 120, 30, 500, 18); k.text(f.str, W / 2, by + fitSz.h + GAPN + 52, { size: f.size, weight: 500, color: 'rgba(255,255,255,0.7)', align: 'center' }); }

  // red wash at the foot, then the monthly
  k.vfade(0, H - 576, W, 576, 'rgba(140,20,30,0)', 'rgba(140,20,30,0.55)');
  k.text(c.fromMonth.split(' / ')[0], PX, 1640, { size: 28, weight: 600, color: 'rgba(255,255,255,0.65)' });
  const mo = fmtRM(numbers.rows[0].monthly);
  const mf = k.fit(`RM ${mo}`, PW - 120, 124, 800, 64);
  k.text(mf.str, PX, 1640 + 20 + mf.size * 0.82, { size: mf.size, weight: 800 });
  k.text(c.perMonth, PX + k.measure(mf.str, mf.size, 800) + 8, 1640 + 20 + mf.size * 0.82, { size: 44, weight: 600, color: 'rgba(255,255,255,0.85)' });
  const l1 = k.fit(`${money(numbers.price)} · ${termsLine(c, numbers)}`, PW, 24, 500, 15);
  k.text(l1.str, PX, 1806, { size: l1.size, weight: 500, color: 'rgba(255,255,255,0.62)' });
  const l2 = k.fit(numbers.highValue ? c.highValue : c.disclaimer, PW, 22, 500, 14);
  k.text(l2.str, PX, 1836, { size: l2.size, weight: 500, color: 'rgba(255,255,255,0.55)' });
  if (Number(car?.warranty_months) > 0) k.text(c.warranty(Number(car.warranty_months)), PX, 1884, { size: 28, weight: 700, color: '#f5d68a' });
  const phone = seller?.whatsapp_number || seller?.phone || '';
  if (phone) k.text(phone, PX + PW, 1884, { size: 28, weight: 700, align: 'right' });
}

// ───────────────────────── Combo 1080x1350 (POSTER-7) ─────────────────────────
// 2 or 3 cars side by side in the Showroom look (same palettes). "variants": one photo
// on top, the chosen variants of that model under it. "cars": each car its own photo.
// Every figure comes from comboNumbers() (utils/comboPoster.js), which uses
// loanPosterNumbers(); nothing here does maths.
// CAR-SIZE in the combo poster (owner, 2026-12-19: "size inconsistency"). A see-through catalogue
// photo carries whatever empty margin its file has (framed "-fit2", the older "-fit", or never
// framed), so drawing the file as it is made one car big and the next small. Every see-through
// car is now cropped to its own outline and drawn by the shared rule (utils/carSize.js: same area,
// a long car wider, a tall car narrower), tyres on the zone's floor. A photo with a background
// still fills its box, as before.
const SEE_THROUGH = new WeakMap();
export function seeThrough(img) {
  if (!img) return false;
  if (SEE_THROUGH.has(img)) return SEE_THROUGH.get(img);
  let clear = false;
  try {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const c = document.createElement('canvas');
    c.width = 64; c.height = Math.max(1, Math.round((64 * ih) / iw));
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, c.width, c.height);
    const d = cx.getImageData(0, 0, c.width, c.height).data;
    const at = (x, y) => d[(y * c.width + x) * 4 + 3];
    const W1 = c.width - 1, H1 = c.height - 1;
    const pts = [[0, 0], [W1, 0], [0, H1], [W1, H1], [Math.floor(W1 / 2), 0]];
    clear = pts.filter(([x, y]) => at(x, y) <= 16).length >= 3;
  } catch {
    clear = false; // a canvas that cannot be read: treat as a photo
  }
  SEE_THROUGH.set(img, clear);
  return clear;
}
export function comboPlace(bounds, zx, zy, zw, zh) {
  const s = Math.min((zw * carSizeK(bounds.w / bounds.h)) / bounds.w, zh / bounds.h);
  const dw = bounds.w * s, dh = bounds.h * s, floorY = zy + zh;
  return { sx: bounds.x, sy: bounds.y, sw: bounds.w, sh: bounds.h, dx: zx + (zw - dw) / 2, dy: floorY - dh, dw, dh, floorY };
}

function comboHero(ctx, k, { img, cut, x, y, w, h, bg, noPhoto, contain = false }) {
  if (cut) {
    const zw = w * 0.92, zh = Math.min(h - 24, zw * 0.5);
    const place = comboPlace(cutoutBounds(cut), x + (w - zw) / 2, y + (h - zh) / 2, zw, zh);
    drawCarShadow(ctx, place);
    ctx.save(); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cut, place.sx, place.sy, place.sw, place.sh, place.dx, place.dy, place.dw, place.dh);
    ctx.restore();
    return;
  }
  if (!img) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x, y, w, h);
    k.text(noPhoto, x + w / 2, y + h / 2, { size: 24, weight: 600, color: 'rgba(255,255,255,0.5)', align: 'center' });
    return;
  }
  if (contain) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const f = fitInside(iw, ih, w, h);
    ctx.drawImage(img, x + (w - f.w) / 2, y + (h - f.h) / 2, f.w, f.h);
  } else drawFit(ctx, img, x, y, w, h, 0);
  k.vfade(x, y, w, Math.min(130, h / 3), bg, 'rgba(0,0,0,0)');
  const fade = ctx.createLinearGradient(0, y + h - Math.min(190, h / 2), 0, y + h);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, bg);
  ctx.fillStyle = fade; ctx.fillRect(x, y + h - Math.min(190, h / 2), w, Math.min(190, h / 2));
}

// One car's plate: name, cash price (and its rebate), then the monthly, big.
const COMBO_TEXT_H = (withRebate) => 344 + (withRebate ? 34 : 0);
function comboPlate(ctx, k, { x, y, w, h, item, pal, c, n, withRebate }) {
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.fillStyle = pal.plate; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
  ctx.save(); roundRectPath(ctx, x, y, w, h, 18); ctx.clip(); ctx.fillStyle = pal.accent; ctx.fillRect(x, y, w, 6); ctx.restore();

  const P = n === 3 ? 22 : 30, inner = w - P * 2, tx = x + P;
  const textH = COMBO_TEXT_H(withRebate);
  let ty = y + Math.max(24, (h - textH) / 2);

  const nm = k.fit(item.name.toUpperCase(), inner, n === 3 ? 38 : 46, 400, 24, COMBO_FAMILY);
  k.text(nm.str, tx, ty + 40, { size: nm.size, weight: 400, family: COMBO_FAMILY, slant: SLANT });
  ty += 64;
  k.text(c.cash.toUpperCase(), tx, ty + 18, { size: 17, weight: 700, color: 'rgba(255,255,255,0.55)', spacing: 3 });
  const cash = k.fit(money(item.price), inner, n === 3 ? 32 : 38, 800, 22);
  k.text(cash.str, tx, ty + 18 + 8 + cash.size * 0.82, { size: cash.size, weight: 800, color: pal.plateText });
  ty += 18 + 8 + 40;
  if (withRebate) {
    if (item.rebate > 0) {
      const tag = `- RM ${fmtRM(item.rebate)} ${c.rebate}`.toUpperCase();
      const tf = k.fit(tag, inner, 17, 800, 12, COMBO_FAMILY, 2);
      const tw = Math.min(inner, k.measure(tf.str, tf.size, 800, COMBO_FAMILY, 2) + 24);
      k.box(tx, ty + 6, tw, 26, 6, '#ffffff');
      k.text(tf.str, tx + 12, ty + 25, { size: tf.size, weight: 800, spacing: 2, color: pal.bg });
    }
    ty += 34;
  }
  ty += 18;
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(tx, ty, inner, 2);
  ctx.fillStyle = pal.accent; ctx.fillRect(tx, ty, 48, 2);
  ty += 22;
  k.text(c.monthly.toUpperCase(), tx, ty + 20, { size: 20, weight: 800, color: pal.accent, spacing: 4 });
  ty += 34;
  // "RM" small, the figure big, "/bln" after it: shrink all three together to fit
  const mo = fmtRM(item.monthly);
  let big = n === 3 ? 74 : 96;
  const widthAt = (s) => k.measure('RM', s * 0.5, 800) + 6 + k.measure(mo, s, 800) + 4 + k.measure(c.perMonth, s * 0.36, 700);
  while (big > 40 && widthAt(big) > inner) big -= 2;
  const base = ty + big * 0.84;
  k.text('RM', tx, base, { size: big * 0.5, weight: 800, color: pal.plateText });
  const rmW = k.measure('RM', big * 0.5, 800) + 6;
  k.text(mo, tx + rmW, base, { size: big, weight: 800, color: pal.plateText });
  k.text(c.perMonth, tx + rmW + k.measure(mo, big, 800) + 4, base, { size: big * 0.36, weight: 700, color: 'rgba(255,255,255,0.8)' });
  ty = base + 16;
  const dep = k.fit(c.depositAmt(fmtRM(item.deposit)), inner, 21, 600, 14);
  k.text(dep.str, tx, ty + 22, { size: dep.size, weight: 600, color: 'rgba(255,255,255,0.62)' });
}

// One of the seller's cars as a row: its photo on the left, its figures on the right.
// Rows (not columns) so each photo keeps a car's wide shape at 2 and at 3 cars.
function comboRow(ctx, k, { x, y, w, h, item, pal, c, n, withRebate, photo }) {
  const plateBg = pal.plate.startsWith('rgba') ? pal.bg : pal.plate;
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.fillStyle = pal.plate; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
  const pw = Math.round(w * (n === 2 ? 0.56 : 0.52));
  ctx.save(); roundRectPath(ctx, x, y, w, h, 18); ctx.clip();
  if (photo?.cut) {
    // a zone about the car's own shape, centred in the row, so the car fills it
    const pad = 18, zw = pw - pad * 2, zh = Math.min(h - pad * 2, zw * 0.6), zy = y + (h - zh) / 2;
    const place = comboPlace(cutoutBounds(photo.cut), x + pad, zy, zw, zh);
    drawCarShadow(ctx, place);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo.cut, place.sx, place.sy, place.sw, place.sh, place.dx, place.dy, place.dw, place.dh);
  } else if (photo?.img) {
    drawFit(ctx, photo.img, x, y, pw, h, 0);
    const fade = ctx.createLinearGradient(x + pw - 120, 0, x + pw, 0);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, plateBg);
    ctx.fillStyle = fade; ctx.fillRect(x + pw - 120, y, 121, h);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x, y, pw, h);
    k.text(c.noPhoto, x + pw / 2, y + h / 2, { size: 22, weight: 600, color: 'rgba(255,255,255,0.5)', align: 'center' });
  }
  ctx.fillStyle = pal.accent; ctx.fillRect(x, y, 6, h);
  ctx.restore();

  const tx = x + pw + 26, inner = x + w - 28 - tx;
  const roomy = n === 2;
  const sz = { name: roomy ? 50 : 40, cash: roomy ? 34 : 28, big: roomy ? 104 : 76 };
  const blockH = (roomy ? 56 : 46) + 22 + sz.cash + 18 + (withRebate ? 34 : 0) + 30 + Math.round(sz.big * 0.86) + 34;
  let ty = y + Math.max(14, (h - blockH) / 2);
  const nm = k.fit(item.name.toUpperCase(), inner, sz.name, 400, 22, COMBO_FAMILY);
  k.text(nm.str, tx, ty + nm.size * 0.86, { size: nm.size, weight: 400, family: COMBO_FAMILY, slant: SLANT });
  ty += roomy ? 56 : 46;
  k.text(c.cash.toUpperCase(), tx, ty + 16, { size: 15, weight: 700, color: 'rgba(255,255,255,0.55)', spacing: 3 });
  ty += 22;
  const cash = k.fit(money(item.price), inner, sz.cash, 800, 18);
  k.text(cash.str, tx, ty + cash.size * 0.84, { size: cash.size, weight: 800, color: pal.plateText });
  ty += sz.cash + 18;
  if (withRebate) {
    if (item.rebate > 0) {
      const tag = `- RM ${fmtRM(item.rebate)} ${c.rebate}`.toUpperCase();
      const tf = k.fit(tag, inner, 16, 800, 11, COMBO_FAMILY, 2);
      const tw = Math.min(inner, k.measure(tf.str, tf.size, 800, COMBO_FAMILY, 2) + 22);
      k.box(tx, ty - 6, tw, 26, 6, '#ffffff');
      k.text(tf.str, tx + 11, ty + 13, { size: tf.size, weight: 800, spacing: 2, color: pal.bg });
    }
    ty += 34;
  }
  k.text(c.monthly.toUpperCase(), tx, ty + 18, { size: 18, weight: 800, color: pal.accent, spacing: 4 });
  ty += 30;
  const mo = fmtRM(item.monthly);
  let big = sz.big;
  const widthAt = (s) => k.measure('RM', s * 0.5, 800) + 6 + k.measure(mo, s, 800) + 4 + k.measure(c.perMonth, s * 0.36, 700);
  while (big > 36 && widthAt(big) > inner) big -= 2;
  const base = ty + big * 0.84;
  k.text('RM', tx, base, { size: big * 0.5, weight: 800, color: pal.plateText });
  const rmW = k.measure('RM', big * 0.5, 800) + 6;
  k.text(mo, tx + rmW, base, { size: big, weight: 800, color: pal.plateText });
  k.text(c.perMonth, tx + rmW + k.measure(mo, big, 800) + 4, base, { size: big * 0.36, weight: 700, color: 'rgba(255,255,255,0.8)' });
  const dep = k.fit(c.depositAmt(fmtRM(item.deposit)), inner, 20, 600, 13);
  k.text(dep.str, tx, base + (roomy ? 44 : 34), { size: dep.size, weight: 600, color: 'rgba(255,255,255,0.62)' });
}

function drawCombo(ctx, k, o) {
  const { mode, head, numbers, c, seller, pageUrl, palette, avatarImg, heroImg, heroCut, slotPhotos } = o;
  const W = COMBO_W, H = COMBO_H, pal = paletteOf(palette);
  const items = numbers.items, n = items.length;
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, mode === 'variants' ? 470 : 600, 0, W / 2, mode === 'variants' ? 470 : 600, 560);
  glow.addColorStop(0, pal.glow); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 120, W, 900);
  ctx.save(); ctx.globalAlpha = 0.4; k.poly([[W, 280], [W, 640], [W - 150, 640]], pal.accent); ctx.restore();

  // the shared photo (variants), behind the corner wedge
  const withRebate = items.some((x) => x.rebate > 0);
  const bottom = 1214;
  // variants: plates only as tall as their text, the photo gets the rest
  const plateTop = mode === 'variants' ? bottom - COMBO_TEXT_H(withRebate) - 64 : 262;
  if (mode === 'variants') comboHero(ctx, k, { img: heroImg, cut: heroCut, x: 40, y: 252, w: W - 80, h: plateTop - 252 - 14, bg: pal.bg, noPhoto: c.noPhoto });
  ctx.save(); ctx.globalAlpha = 0.9; k.poly([[0, 0], [210, 0], [0, 150]], pal.accent); ctx.restore();

  // header: brand small, model big and slanted (or "pick your car"), then the count
  if (head.brand) k.text(head.brand.toUpperCase(), W / 2, 64, { size: 24, weight: 700, color: 'rgba(255,255,255,0.75)', align: 'center', spacing: 10 });
  const title = (head.title || (head.brand ? '' : c.comboTitle)).toUpperCase() || c.comboTitle;
  const t = k.fit(title, 940, 136, 400, 60, COMBO_FAMILY);
  k.text(t.str, W / 2, 178, { size: t.size, weight: 400, family: COMBO_FAMILY, align: 'center', slant: SLANT });
  const kick = [mode === 'variants' ? c.comboVariants(n) : c.comboCars(n), c.kicker];
  {
    const size = 22, sp = 6, gap = 20, dot = 9;
    const ws = kick.map((p) => k.measure(p, size, 700, COMBO_FAMILY, sp));
    let x = (W - (ws[0] + ws[1] + gap * 2 + dot)) / 2;
    k.text(kick[0], x, 230, { size, weight: 800, spacing: sp, color: pal.accent });
    x += ws[0];
    ctx.beginPath(); ctx.arc(x + gap + dot / 2, 222, dot / 2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    k.text(kick[1], x + gap * 2 + dot, 230, { size, weight: 700, spacing: sp, color: 'rgba(255,255,255,0.75)' });
  }

  // the plates: side by side under the shared photo (variants), one row per car (cars)
  const M = 30;
  if (mode === 'variants') {
    const GAP = n === 3 ? 16 : 22, pw = (W - M * 2 - GAP * (n - 1)) / n;
    items.forEach((item, i) => comboPlate(ctx, k, { x: M + i * (pw + GAP), y: plateTop, w: pw, h: bottom - plateTop, item, pal, c, n, withRebate }));
  } else {
    const GAP = 16, rh = (bottom - plateTop - GAP * (n - 1)) / n;
    items.forEach((item, i) => comboRow(ctx, k, { x: M, y: plateTop + i * (rh + GAP), w: W - M * 2, h: rh, item, pal, c, n, withRebate, photo: slotPhotos?.[i] || null }));
  }

  const terms = c.comboTerms(numbers.depPct, numbers.years, fmtPct(numbers.rate), numbers.basis);
  const fine = k.fit(`${terms}. ${numbers.highValue ? c.highValue : c.disclaimer}`, W - 72, 16, 500, 11);
  k.text(fine.str, W / 2, 1248, { size: fine.size, weight: 500, color: 'rgba(255,255,255,0.5)', align: 'center' });
  sellerBar(ctx, k, { y: H - 86, h: 86, W, P: 36, seller, copy: c, pageUrl, accent: pal.accent, avatarImg });
}

// Inter for the combo poster: its Google Fonts sheet is added once (fonts.googleapis.com is
// already allowed by the CSP for Outfit), then each weight is waited for, never longer than 3s.
let comboFontsReady = null;
function ensureComboFonts() {
  if (!comboFontsReady) {
    if (typeof document === 'undefined' || !document.fonts) return (comboFontsReady = Promise.resolve());
    // fonts.load() before the sheet's @font-face rules exist finds nothing, so wait for the sheet
    const sheet = new Promise((resolve) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.dataset.comboFont = '1';
      l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap';
      l.onload = resolve; l.onerror = resolve;
      document.head.appendChild(l);
    });
    const loads = sheet.then(() => Promise.all(['400', '500', '600', '700', '800'].map((w) => document.fonts.load(`${w} 40px Inter`))));
    comboFontsReady = Promise.race([loads, new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
  }
  return comboFontsReady;
}

// opts: { mode: 'variants'|'cars', slots, head, numbers, palette, seller, lang, pageUrl,
//         cutout (variants: the card photo's cut-out), cutouts ({ url: Image }, cars), preview, dpr }
export async function renderComboPoster(canvas, opts) {
  const c = POSTER_COPY[opts.lang] || POSTER_COPY.ms;
  if (!opts.numbers?.ok) throw new Error('combo_numbers');
  const urls = opts.mode === 'variants' ? [opts.slots?.[0]?.photo || null] : (opts.slots || []).map((s) => s.photo || null);
  const [, avatarImg, ...imgs] = await Promise.all([ensureComboFonts(), cachedImage(opts.seller?.avatar_url || null), ...urls.map((u) => cachedImage(u))]);
  const { dpr = 1 } = opts;
  canvas.width = COMBO_W * dpr; canvas.height = COMBO_H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = kit(ctx, COMBO_FAMILY);
  const o = {
    ...opts, c, avatarImg,
    heroImg: opts.mode === 'variants' ? imgs[0] : null,
    heroCut: opts.mode === 'variants' ? opts.cutout || (seeThrough(imgs[0]) ? imgs[0] : null) : null,
    slotPhotos: opts.mode === 'cars' ? urls.map((u, i) => ({ img: imgs[i], cut: (u && opts.cutouts?.[u]) || (seeThrough(imgs[i]) ? imgs[i] : null) })) : null,
  };
  drawCombo(ctx, k, o);
  if (opts.preview) previewMark(ctx, k, COMBO_W, COMBO_H, c.preview);
  return canvas;
}

// Cut-outs made this session, by photo URL, so reopening the sheet (or changing
// style) never runs the 30 to 80 second job twice. Memory only, never uploaded.
const cutCache = new Map();
export const cachedCutout = (url) => cutCache.get(url) || null;
export const rememberCutout = (url, img) => { if (url && img) cutCache.set(url, img); };

// ───────────────────────── entry point ─────────────────────────
// opts: { cutout (an Image with a clear background, Showroom + Card only), style, palette, ribbon, car, seller, numbers, lang, pageUrl, preview, dpr }
export async function renderPoster(canvas, opts) {
  const style = styleOf(opts.style);
  if (style.id === 'kiraan') return renderLoanPoster(canvas, opts);
  const urls = photosOf(opts.car).slice(0, 5);
  if (!styleAvailable(style.id, urls.length)) throw new Error('not_enough_photos');
  const c = POSTER_COPY[opts.lang] || POSTER_COPY.ms;
  const [, ...loaded] = await Promise.all([ensureFonts(), ...urls.map(cachedImage), cachedImage(opts.seller?.avatar_url || null)]);
  const avatarImg = loaded.pop();
  const photos = loaded.filter(Boolean);
  // a photo that would not load must not shift the layout: drop it, keep going
  if (!styleAvailable(style.id, photos.length)) throw new Error('not_enough_photos');

  const { w: W, h: H } = style, dpr = opts.dpr || 1;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = kit(ctx);
  const o = { ...opts, c, photos, avatarImg };
  if (style.id === 'showroom') drawShowroom(ctx, k, o);
  else if (style.id === 'story') drawStory(ctx, k, o);
  else drawCard(ctx, k, o);
  if (opts.preview) previewMark(ctx, k, W, H, c.preview);
  return canvas;
}

