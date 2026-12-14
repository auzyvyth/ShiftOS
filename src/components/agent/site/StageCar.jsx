import React, { useEffect, useState } from 'react';
import { cdnImg } from '../../../utils/img';
import { seeThroughBox } from '../../../utils/seeThrough';
import { carSizeK } from '../../../utils/carSize';

// ONE car-on-the-floor drawing for the Premium page: the Models stage (ModelPicker) and the Promos card
// (PromoBoard) both use it, so a car stands the same way in both (owner, 2026-12-14: "make the shadow and
// the car meet, use the same design as the models section"). The CSS (.cfg-fit, .cfg-crop, .cfg-refl,
// .cfg-floor, .cfg-car) lives with each host: ModelPicker's style block and SiteStyle's `.ps-pcar` rules.

// PHOTO-SPEED (owner, 2026-11-27): the console's new-car photos are already framed + compressed WebP
// (about 75 KB, never over 150 KB), so the free wsrv.nl resizer only added a cold third-party hop for
// no saving. Big views load them straight from storage (cached for a year).
export const isModelPhoto = (u) => typeof u === 'string' && u.includes('/new-car-models/');
// seeThroughBox reads `url + ?a=1` with CORS; the same string on the <img> lets one download serve both.
export const measured = (u) => u + (u.includes('?') ? '&' : '?') + 'a=1';

const plainImg = (src, alt) => <img src={isModelPhoto(src) ? src : cdnImg(src, 1280, 80)} alt={alt} decoding="async" />;

// STAGE-FIT (owner, 2026-11-26: "why's the HR-V so large"): a cut-out is cropped to the car's own
// outline (seeThroughBox) and stood on the floor shadow at one size (CSS .cfg-fit), so how much empty
// space the photo file has never changes the car's size or makes it float. A photo with a background
// keeps the old centred look (`plain` draws it). CAR-SIZE (2026-12-08): same area, not same width (src/utils/carSize.js).
export default function StageCar({ src, alt, plain = plainImg, instant = false }) {
  const [box, setBox] = useState(undefined); // undefined = checking, null = not a cut-out
  useEffect(() => {
    let off = false;
    setBox(undefined);
    seeThroughBox(src).then((b) => { if (!off) setBox(b || null); }, () => { if (!off) setBox(null); });
    // A slow or stuck outline check must never leave the stage empty (a phone showed the floor and no car):
    // after 4 s the car is drawn plainly, and a late answer still upgrades it to the standing fit.
    const t = setTimeout(() => { if (!off) setBox((b) => (b === undefined ? null : b)); }, 4000);
    return () => { off = true; clearTimeout(t); };
  }, [src]);
  const direct = isModelPhoto(src);
  // While the outline is being read, the same file is already downloading (one fetch, not two in a row).
  // `instant` (the Promos card): draw the plain car at once instead of an empty stage while the outline is read.
  if (box === undefined && instant) return <div className="cfg-car">{plain(src, alt)}</div>;
  if (box === undefined) return <div className="cfg-car cfg-car--wait">{direct && <img src={measured(src)} alt="" crossOrigin="anonymous" decoding="async" style={{ display: 'none' }} />}</div>;
  if (!box) return <div className="cfg-car">{plain(src, alt)}</div>;
  const crop = { width: `${(100 / box.w).toFixed(3)}%`, height: `${(100 / box.h).toFixed(3)}%`, left: `${(-box.x / box.w * 100).toFixed(3)}%`, top: `${(-box.y / box.h * 100).toFixed(3)}%` };
  return (
    <div className="cfg-fit" style={{ '--car-ar': ((box.w * box.ar) / box.h).toFixed(4), '--car-k': carSizeK((box.w * box.ar) / box.h).toFixed(4) }}>
      <span className="cfg-crop">
        <img src={direct ? measured(src) : cdnImg(src, 1280, 80)} alt={alt} crossOrigin={direct ? 'anonymous' : undefined} decoding="async" style={crop} />
      </span>
      {/* GLOSS: the same picture mirrored under the tyres, fading out, like a showroom floor (same file, no extra download) */}
      <span className="cfg-crop cfg-refl" aria-hidden="true">
        <img src={direct ? measured(src) : cdnImg(src, 1280, 80)} alt="" crossOrigin={direct ? 'anonymous' : undefined} decoding="async" style={crop} />
      </span>
    </div>
  );
}
