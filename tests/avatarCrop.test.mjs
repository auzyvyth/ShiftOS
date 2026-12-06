import { cropSource, clampPan, cropCss, avatarAdvice, AVATAR_ZOOM } from '../src/utils/avatarCrop.js';
let pass = 0, fail = 0;
const eq = (name, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : fail++; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : `- got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); };
const near = (name, a, b) => { const ok = Math.abs(a - b) < 1e-9; ok ? pass++ : fail++; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : `- got ${a} want ${b}`); };

// A wide 2000x1000 photo, untouched: the middle 1000x1000 square.
eq('wide photo, zoom 1, centred', cropSource({ w: 2000, h: 1000 }, 1, { x: 0, y: 0 }), { sx: 500, sy: 0, size: 1000 });
// A tall 1000x2000 photo: the middle square.
eq('tall photo, zoom 1, centred', cropSource({ w: 1000, h: 2000 }, 1, { x: 0, y: 0 }), { sx: 0, sy: 500, size: 1000 });
// Zoom 2 on a square photo keeps the middle half.
eq('zoom 2 keeps half', cropSource({ w: 1000, h: 1000 }, 2, { x: 0, y: 0 }), { sx: 250, sy: 250, size: 500 });
// Dragging the photo right (pan +) shows its left: the kept square moves left.
const moved = cropSource({ w: 2000, h: 1000 }, 1, { x: 0.2, y: 0 });
near('pan right moves the kept square left', moved.sx, 300);
// A square photo at zoom 1 has nothing to move: any pan is cut back to the centre.
eq('square at zoom 1 cannot move', clampPan({ w: 1000, h: 1000 }, 1, { x: 5, y: -5 }), { x: 0, y: 0 });
// Never off the photo, whatever the pan or zoom.
const wild = cropSource({ w: 1600, h: 900 }, 3.3, { x: 99, y: -99 });
eq('always inside the photo', wild.sx >= 0 && wild.sy >= 0 && wild.sx + wild.size <= 1600 && wild.sy + wild.size <= 900, true);
// Bad numbers fall back to the centre, zoom is held to its range.
eq('NaN pan is centred', cropSource({ w: 1000, h: 1000 }, 1, { x: NaN, y: undefined }), { sx: 0, sy: 0, size: 1000 });
eq('zoom above max is held', cropSource({ w: 1000, h: 1000 }, 99, { x: 0, y: 0 }).size, 1000 / AVATAR_ZOOM.max);
eq('zoom below min is held', cropSource({ w: 1000, h: 1000 }, 0.1, { x: 0, y: 0 }).size, 1000);
// The preview CSS: a wide photo at zoom 1 is 2 boxes wide and starts half a box in.
eq('css for a wide photo', cropCss({ w: 2000, h: 1000 }, 1, { x: 0, y: 0 }), { width: '200%', left: '-50%', top: '0%' });
eq('small photo advice', avatarAdvice({ w: 200, h: 400 }), 'small');
eq('fine photo, no advice', avatarAdvice({ w: 800, h: 1000 }), null);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
