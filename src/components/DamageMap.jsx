import React, { useState, useRef } from 'react';

/* ── Damage type config (Japanese auction-sheet codes) ───── */
const DAMAGE_TYPES = [
  { code: 'A',  label: 'Scratch',        color: '#fbbf24' },
  { code: 'U',  label: 'Dent',           color: '#f87171' },
  { code: 'Y',  label: 'Rust',           color: '#fb923c' },
  { code: 'XX', label: 'Replaced panel', color: '#a78bfa' },
];
const SEVERITY = { 1: 'Small', 2: 'Medium', 3: 'Large' };

const typeCfg = (code) => DAMAGE_TYPES.find(t => t.code === code) || DAMAGE_TYPES[0];
const markerR = (sev) => 5 + (sev || 1) * 2;

/* ── Surface palettes. The map sits on light AND dark surfaces
      (CarForm + dealer dashboard + Drevo car page are light, dealer
      storefront car page + platform review are dark), so the caller says
      which one via `theme`. ─────────────────────────────────────────── */
const PALETTES = {
  light: {
    line: '#4b5563', label: '#6b7280', muted: '#9ca3af',
    text: '#111827', panelBg: '#f9fafb', panelLine: '#e5e7eb', markerRing: '#111827',
  },
  dark: {
    line: '#9ca3af', label: '#9ca3af', muted: '#6b7280',
    text: '#f9fafb', panelBg: '#0d1117', panelLine: '#1f2937', markerRing: '#030712',
  },
};

/* ── Geometry ────────────────────────────────────────────────
   One drawing (car-views.webp, 1774x887: side, front, top, rear). Each view
   is a crop of it in its own <svg>, so a phone gets big tap targets instead
   of one small sheet. The drawing has the car's LEFT side only; the right
   side is the same crop mirrored. Marks are { view, x, y } in % of THAT
   view's box, plus the panel name, with v: 3. Crop boxes are in drawing units. */
const SHEET_W = 1774;
const SHEET_H = 887;
const FONT = 'var(--xd-font-body, system-ui, sans-serif)';
const VIEWS = {
  left:  { bx: 4,    by: 20,  w: 1196, h: 378, label: 'Left side · passenger' },
  right: { bx: 4,    by: 20,  w: 1196, h: 378, label: 'Right side · driver', mirror: true },
  top:   { bx: 4,    by: 424, w: 1200, h: 418, label: 'Top · front on the left' },
  front: { bx: 1260, by: 20,  w: 510,  h: 376, label: 'Front' },
  rear:  { bx: 1260, by: 474, w: 510,  h: 372, label: 'Rear' },
};
const VIEW_IDS = Object.keys(VIEWS);

// Name the panel a point (view units) falls on. Rules are written in drawing
// units (X, Y) so they can be read straight off the picture.
function panelAt(view, x, y) {
  const v = VIEWS[view];
  if (v.mirror) x = v.w - x;
  const X = x + v.bx;
  const Y = y + v.by;
  const near = (cx, cy, r) => (X - cx) ** 2 + (Y - cy) ** 2 <= r * r;
  if (view === 'left' || view === 'right') {
    const side = view === 'left' ? 'Left side' : 'Right side';
    let p;
    if (near(230, 300, 95)) p = 'front tyre / rim';
    else if (near(930, 305, 90)) p = 'rear tyre / rim';
    else if (Y > 300 && X > 330 && X < 850) p = 'sill';
    else if (Y < 150 && X > 355 && X < 940) p = 'roof / windows';
    else if (X < 355) p = X < 190 && Y >= 250 ? 'front bumper' : 'front fender';
    else if (X < 650) p = 'front door';
    else if (X < 935) p = 'rear door';
    else if (X > 1100 && Y > 240) p = 'rear bumper';
    else if (X > 1040 && Y < 235) p = 'boot lid';
    else p = 'rear quarter panel';
    return `${side}, ${p}`;
  }
  if (view === 'top') {
    const lr = Y < 634 ? 'Right' : 'Left';
    if (near(420, 455, 45) || near(415, 812, 45)) return `${lr} mirror`;
    if (X < 190 && (Y < 520 || Y > 750)) return `${lr} headlight`;
    if (X < 150) return 'Front bumper';
    if (X < 340) return 'Bonnet';
    if (X < 495) return 'Windscreen';
    if (X < 890) return 'Roof';
    if (X < 1035) return 'Rear windscreen';
    if (X < 1165) return 'Boot lid';
    return 'Rear bumper';
  }
  if (view === 'front') {
    const side = X < 1515 ? 'Right' : 'Left'; // the car's right is the viewer's left
    if (Y > 105 && Y < 150 && (X < 1330 || X > 1700)) return `${side} mirror`;
    if (Y < 135) return 'Windscreen';
    if (Y < 205) return 'Bonnet';
    if (Y < 252 && (X < 1405 || X > 1625)) return `${side} headlight`;
    if (Y < 252) return 'Grille';
    if (Y < 340) return 'Front bumper';
    return `${side} front tyre / rim`;
  }
  const side = X < 1515 ? 'Left' : 'Right'; // rear: the car's left is the viewer's left
  if (Y > 555 && Y < 625 && (X < 1325 || X > 1710)) return `${side} mirror`;
  if (Y < 595) return 'Rear windscreen';
  if (Y < 650 && ((X > 1300 && X < 1440) || (X > 1590 && X < 1730))) return `${side} tail light`;
  if (Y < 700) return 'Boot lid';
  if (Y < 770) return 'Rear bumper';
  return `${side} rear tyre / rim`;
}

// Older marks sat on two earlier drawings. They are moved onto the matching
// view of this one so they stay on the same part of the car. Converted marks
// are stamped v: 3 and a panel name, so they are never converted twice.
const clamp = (n) => Math.min(1, Math.max(0, n));
function fromSheet(m) {
  // v1: one top-down drawing, 200x420 -> the v2 sheet's top view (320x432).
  if (m.v !== 2) {
    const ox = (m.x / 100) * 200;
    const oy = (m.y / 100) * 420;
    m = { ...m, x: (116 + clamp((ox - 42) / 116) * 88) / 320 * 100, y: (18 + clamp((oy - 28) / 367) * 386) / 432 * 100 };
  }
  // v2: unfolded car, 320x432: left flap | top (front up) | right flap.
  const sx = (m.x / 100) * 320;
  const sy = (m.y / 100) * 432;
  const pct = (view, X, Y) => {
    const v = VIEWS[view];
    return { view, x: +(((X - v.bx) / v.w) * 100).toFixed(1), y: +(((Y - v.by) / v.h) * 100).toFixed(1) };
  };
  if (sx < 116 || sx > 204) {
    const right = sx > 204;
    const flapX = right ? 320 - sx : sx;
    const along = clamp((sy - 40) / 338);     // 0 = front, 1 = rear
    const up = clamp((flapX - 40) / 76);      // 0 = ground, 1 = roof
    const pos = pct(right ? 'right' : 'left', 11 + (right ? 1 - along : along) * 1181, 28 + (1 - up) * 363);
    return { ...m, ...pos, v: 3 };
  }
  const along = clamp((sy - 18) / 386);
  const across = clamp((sx - 116) / 88);      // 0 = car's left, 1 = car's right
  return { ...m, ...pct('top', 11 + along * 1186, 432 + (1 - across) * 403), v: 3 };
}
function toCurrent(m) {
  const cur = m.v === 3 && VIEWS[m.view] ? m : fromSheet(m);
  return cur.panel ? cur : { ...cur, panel: panelAt(cur.view, (cur.x / 100) * VIEWS[cur.view].w, (cur.y / 100) * VIEWS[cur.view].h) };
}
const panelOf = (m) => m.panel;

/**
 * DamageMap — auction-sheet style car diagram with tappable damage markers.
 *
 * Props:
 *   value     array   [{ x, y, type, severity, panel, v }] (x/y as % of the viewBox)
 *   onChange  fn      Called with the new array (edit mode)
 *   readOnly  bool    Hides editing controls
 *   theme     'light' | 'dark'   The surface the map sits on
 */
export default function DamageMap({ value = [], onChange, readOnly = false, theme = 'light' }) {
  const p = PALETTES[theme] || PALETTES.light;
  const [pending, setPending] = useState(null); // { x, y, panel }
  const [selType, setSelType] = useState('U');
  const [selSev, setSelSev] = useState(1);
  const svgRef = useRef(null);

  const marks = (Array.isArray(value) ? value : []).map(toCurrent);

  const handleSvgClick = (e) => {
    if (readOnly) return;
    const marker = e.target.closest('[data-mark]');
    if (marker) { removeMarker(Number(marker.dataset.mark)); return; }
    const view = e.target.closest('[data-view]');
    if (!view) return; // tapped off the car
    const svg = svgRef.current;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    setPending({
      x: +((pt.x / VW) * 100).toFixed(1),
      y: +((pt.y / VH) * 100).toFixed(1),
      panel: panelAt(view.dataset.view, pt.x, pt.y),
    });
  };

  const confirmMarker = () => {
    if (!pending) return;
    onChange([...marks, { ...pending, type: selType, severity: selSev, v: 2 }]);
    setPending(null);
  };

  const removeMarker = (idx) => onChange(marks.filter((_, i) => i !== idx));

  const chip = (active) => ({
    padding: '7px 10px',
    borderRadius: 8,
    border: `1px solid ${active ? '#dc2626' : p.panelLine}`,
    background: active ? 'rgba(220,38,38,0.08)' : 'transparent',
    color: active ? '#dc2626' : p.label,
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
  });

  return (
    <div style={{ fontFamily: FONT, userSelect: 'none', minWidth: 0 }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VW} ${VH}`}
        onClick={handleSvgClick}
        role="img"
        aria-label="Car condition diagram"
        style={{ width: '100%', maxWidth: 320, height: 'auto', display: 'block', margin: '0 auto', cursor: readOnly ? 'default' : 'crosshair', touchAction: 'manipulation' }}
      >
        <CarOutline p={p} />

        {marks.map((m, i) => {
          const c = typeCfg(m.type);
          const r = markerR(m.severity);
          const cx = (m.x / 100) * VW;
          const cy = (m.y / 100) * VH;
          return (
            <g key={i} data-mark={i} style={{ cursor: readOnly ? 'default' : 'pointer' }}>
              <circle cx={cx} cy={cy} r={r + 3} fill={c.color} opacity="0.25" />
              <circle cx={cx} cy={cy} r={r} fill={c.color} stroke={p.markerRing} strokeWidth="1" />
              <text x={cx} y={cy + 3.5} textAnchor="middle" fontSize="10" fontWeight="800" fill="#111827"
                fontFamily={FONT} style={{ pointerEvents: 'none' }}>
                {i + 1}
              </text>
            </g>
          );
        })}

        {pending && (
          <circle cx={(pending.x / 100) * VW} cy={(pending.y / 100) * VH} r={markerR(selSev)}
            fill={typeCfg(selType).color} opacity="0.5" stroke={typeCfg(selType).color}
            strokeWidth="1.5" strokeDasharray="3 2" style={{ pointerEvents: 'none' }} />
        )}
      </svg>

      {!readOnly && !pending && (
        <p style={{ fontSize: 12, color: p.muted, margin: '10px 0 0', textAlign: 'center' }}>
          {marks.length === 0 ? 'Tap the car where the damage is' : 'Tap the car to add more, tap a mark to remove it'}
        </p>
      )}

      {/* ── New marker picker ── */}
      {pending && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: p.panelBg, border: `1px solid ${p.panelLine}` }}>
          <p style={{ fontSize: 13, fontWeight: 600, color: p.text, margin: '0 0 10px' }}>{pending.panel}</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {DAMAGE_TYPES.map(t => (
              <button key={t.code} type="button" onClick={() => setSelType(t.code)} style={chip(selType === t.code)}>
                {t.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {[1, 2, 3].map(s => (
              <button key={s} type="button" onClick={() => setSelSev(s)} style={chip(selSev === s)}>
                {SEVERITY[s]}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={confirmMarker}
              style={{ flex: 1, padding: 9, background: '#dc2626', border: 'none', borderRadius: 8, color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              Add mark
            </button>
            <button type="button" onClick={() => setPending(null)}
              style={{ padding: '9px 12px', background: 'transparent', border: `1px solid ${p.panelLine}`, borderRadius: 8, color: p.label, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ── Marked areas, numbered to match the diagram ── */}
      {marks.length > 0 && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {marks.map((m, i) => {
            const c = typeCfg(m.type);
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, background: p.panelBg, border: `1px solid ${p.panelLine}`, minWidth: 0 }}>
                <span style={{ width: 20, height: 20, borderRadius: '50%', background: c.color, color: '#111827', fontSize: 11, fontWeight: 800, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  {i + 1}
                </span>
                <span style={{ fontSize: 13, color: p.text, minWidth: 0 }}>
                  <b style={{ fontWeight: 700 }}>{c.label}</b>
                  <span style={{ color: p.label }}> · {panelOf(m)} · {(SEVERITY[m.severity] || 'Small').toLowerCase()}</span>
                </span>
                {!readOnly && (
                  <button type="button" onClick={() => removeMarker(i)} aria-label="Remove mark"
                    style={{ marginLeft: 'auto', background: 'none', border: 'none', color: p.muted, cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: 0 }}>
                    ×
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Legend. Suppressed on a read-only map with no markers: a key listing
          scratch, dent, rust and replaced panel under a clean car reads as a
          defect list. */}
      {(!readOnly || marks.length > 0) && (
        <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
          {DAMAGE_TYPES.map(t => (
            <span key={t.code} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: p.label }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: t.color }} />
              {t.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
