import React from "react";

// SHOOT-1 viewfinder guides. Two pieces, both drawn, nothing saved or shown to buyers:
//  - ShotGuide: a sedan wireframe for the angle, sized to fill most of the 4:3 frame (400x300 box), drawn
//    white on a dark halo so it reads on a bright car park AND a dark showroom (the first version was a thin
//    dashed line that vanished, owner 2026-12-03).
//  - StandMap: the car seen from above with a red dot where the seller should stand, so the angle is told,
//    not guessed. Car front is UP; the car's left is the map's left.
// `flip` mirrors an angle for the other side of the car.

const HALO = { fill: "none", stroke: "rgba(0,0,0,0.55)", strokeWidth: 8, strokeLinecap: "round", strokeLinejoin: "round" };
const MAIN = { fill: "none", stroke: "#fff", strokeWidth: 3.2, strokeLinecap: "round", strokeLinejoin: "round" };
const FINE = { fill: "none", stroke: "rgba(255,255,255,0.8)", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
const GROUND = { fill: "none", stroke: "rgba(255,255,255,0.55)", strokeWidth: 2, strokeDasharray: "6 8", strokeLinecap: "round" };

// One outline + its detail lines, drawn twice: dark halo underneath, white on top.
function Wire({ outline, details = [], ground }) {
  const all = [outline, ...details];
  return (
    <>
      {ground && <path {...GROUND} d={ground} />}
      {all.map((d, i) => <path key={`h${i}`} {...HALO} strokeWidth={i === 0 ? 8 : 6} d={d} />)}
      <path {...MAIN} d={outline} />
      {details.map((d, i) => <path key={`d${i}`} {...FINE} d={d} />)}
    </>
  );
}

const ell = (cx, cy, rx, ry) => `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0`;
const circ = (cx, cy, r) => ell(cx, cy, r, r);

// Side profile, front on the LEFT (the car's left side).
const SIDE = (
  <Wire
    ground="M 8 247 H 392"
    outline="M 22 214 C 17 200 18 188 27 182 L 54 174 C 92 166 128 162 150 160 L 196 122 C 212 113 252 111 274 116 C 297 124 318 142 331 154 L 370 160 C 381 164 385 177 383 196 L 380 214 L 336 214 A 36 36 0 0 0 264 214 L 132 214 A 36 36 0 0 0 60 214 Z"
    details={[
      "M 162 158 L 201 128 C 215 122 248 120 266 124 L 300 155 Z",
      "M 232 122 L 232 156",
      "M 152 162 L 150 212", "M 232 158 L 233 212", "M 300 157 C 304 170 302 182 296 188",
      "M 30 184 L 54 178 L 58 187 L 32 191 Z",
      "M 371 164 L 382 170 L 382 182 L 368 178 Z",
      "M 160 158 L 146 150 L 142 159 Z",
      "M 172 178 H 186", "M 250 178 H 264",
      circ(96, 214, 30), circ(96, 214, 17),
      circ(300, 214, 30), circ(300, 214, 17),
    ]}
  />
);

// Front 3/4, front face on the LEFT, the side running away to the right.
const F34_OUT = "M 30 226 L 26 196 C 26 186 32 180 42 178 L 120 150 L 156 114 C 190 104 260 102 292 108 C 318 120 338 134 348 142 L 374 148 C 382 152 385 166 383 196 L 379 214 L 352 216 A 23 28 0 0 0 306 220 L 196 236 A 28 34 0 0 0 140 244 Z";
const F34_BODY = [
  "M 42 178 L 140 190 L 140 243",
  "M 140 190 L 214 156",
  "M 120 150 L 214 156 L 236 110",
  "M 214 156 L 346 146",
  "M 226 152 L 246 116 C 262 112 278 111 290 112 L 330 144 Z",
  "M 280 113 L 280 149",
  "M 236 160 L 236 230",
  ell(168, 240, 25, 31), ell(168, 240, 14, 18),
  ell(329, 218, 19, 25), ell(329, 218, 11, 15),
];
const FRONT34 = (
  <Wire
    ground="M 8 298 L 392 232"
    outline={F34_OUT}
    details={[
      ...F34_BODY,
      "M 102 192 L 138 197 L 136 209 L 104 203 Z",
      "M 36 185 L 64 189 L 62 199 L 38 195 Z",
      "M 70 198 L 98 202 L 98 218 L 70 214 Z",
      "M 218 156 L 206 147 L 202 156 Z",
    ]}
  />
);
// Rear 3/4: the same body seen from the back corner, rear face on the RIGHT (so a plain rear34 is the
// car's left rear; flip gives the right rear).
const REAR34 = (
  <g transform="translate(400 0) scale(-1 1)">
    <Wire
      ground="M 8 298 L 392 232"
      outline={F34_OUT}
      details={[
        ...F34_BODY,
        "M 100 190 L 138 195 L 138 206 L 102 201 Z",
        "M 34 184 L 70 188 L 70 198 L 36 194 Z",
        "M 72 206 L 100 209 L 100 220 L 72 217 Z",
      ]}
    />
  </g>
);

const FRONT_OUT = "M 64 238 L 56 200 C 56 186 64 178 80 174 L 118 118 C 122 110 130 106 140 106 L 260 106 C 270 106 278 110 282 118 L 320 174 C 336 178 344 186 344 200 L 336 238 Z";
const FRONT = (
  <Wire
    ground="M 24 256 H 376"
    outline={FRONT_OUT}
    details={[
      "M 128 164 L 146 118 L 254 118 L 272 164 Z",
      "M 80 176 H 320",
      "M 80 160 L 52 152 L 50 166 L 74 170", "M 320 160 L 348 152 L 350 166 L 326 170",
      "M 66 186 L 128 190 L 124 204 L 70 200 Z", "M 334 186 L 272 190 L 276 204 L 330 200 Z",
      "M 150 192 H 250 V 216 H 150 Z",
      "M 174 222 H 226 V 234 H 174 Z",
      "M 72 238 V 254 H 106 V 238", "M 294 238 V 254 H 328 V 238",
    ]}
  />
);
const REAR = (
  <Wire
    ground="M 24 256 H 376"
    outline={FRONT_OUT}
    details={[
      "M 132 160 L 148 120 L 252 120 L 268 160 Z",
      "M 80 176 H 320",
      "M 80 160 L 52 152 L 50 166 L 74 170", "M 320 160 L 348 152 L 350 166 L 326 170",
      "M 62 184 L 140 186 L 138 200 L 66 198 Z", "M 338 184 L 260 186 L 262 200 L 334 198 Z",
      "M 172 192 H 228 V 206 H 172 Z",
      "M 62 220 H 338",
      "M 72 238 V 254 H 106 V 238", "M 294 238 V 254 H 328 V 238",
    ]}
  />
);

const PLAIN = (d, details = []) => <Wire outline={d} details={details} />;
const GUIDES = {
  side: SIDE, front34: FRONT34, rear34: REAR34, front: FRONT, rear: REAR,
  roof: PLAIN("M 140 40 C 120 40 110 60 110 90 V 220 C 110 250 124 262 150 262 H 250 C 276 262 290 250 290 220 V 90 C 290 60 280 40 260 40 Z", ["M 122 92 H 278", "M 122 220 H 278"]),
  wheel: PLAIN(circ(200, 150, 118), [circ(200, 150, 76), circ(200, 150, 16)]),
  plate: PLAIN("M 70 110 H 330 V 190 H 70 Z", ["M 70 110 Q 200 96 330 110"]),
  vin: PLAIN("M 50 118 H 350 V 182 H 50 Z"),
  dash: PLAIN("M 20 210 C 90 120 310 120 380 210", [circ(140, 178, 46), circ(260, 178, 46), "M 182 230 H 218"]),
  odo: PLAIN(circ(200, 150, 112), ["M 150 188 H 250 V 220 H 150 Z", circ(200, 150, 8)]),
  seats: PLAIN("M 60 260 V 120 C 60 84 76 70 110 70 H 150 C 176 70 186 86 186 120 V 260", ["M 214 260 V 120 C 214 86 224 70 250 70 H 290 C 324 70 340 84 340 120 V 260"]),
  boot: PLAIN("M 40 246 L 78 96 H 322 L 360 246 Z"),
  screen: PLAIN("M 90 66 H 310 V 226 H 90 Z"),
  gear: PLAIN(circ(160, 130, 86), [circ(160, 130, 26), "M 280 160 V 250 H 340 V 160 Z"]),
  tyre: PLAIN("M 30 100 H 370 V 200 H 30 Z", ["M 70 150 H 200", "M 260 150 H 330"]),
  engine: PLAIN("M 30 50 H 370 V 260 H 30 Z", ["M 80 100 H 220 V 190 H 80 Z", circ(296, 146, 38)]),
  underbody: PLAIN("M 80 30 H 320 V 270 H 80 Z", ["M 200 30 V 270"]),
  flaw: PLAIN(circ(200, 150, 92), [circ(200, 150, 6)]),
};

export default function ShotGuide({ guide, flip = false }) {
  return (
    <svg viewBox="0 0 400 300" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      <g transform={flip ? "translate(400 0) scale(-1 1)" : undefined}>{GUIDES[guide] || GUIDES.side}</g>
    </svg>
  );
}

// ---- Where to stand -------------------------------------------------------------
// Map box 80x96, car centred at (40,48), 28 wide x 54 long, front up.
const CX = 40, CY = 48;
const AROUND = { // degrees clockwise from the car's nose
  ext_front: 0, ext_front_r34: 45, ext_side_r: 90, ext_rear_r34: 135,
  ext_rear: 180, ext_rear_l34: 225, ext_side_l: 270, ext_front_l34: 315, plate: 0,
};
const WHEEL = { fl: [-14, -17], fr: [14, -17], rl: [-14, 17], rr: [14, 17] };
// Inside the car (Malaysia drives on the left: the driver sits on the RIGHT).
const INSIDE = { int_dash: [5, -6], int_odo: [5, -6], int_screen: [5, -6], int_gear: [5, -6], int_front_seats: [0, -18], int_rear_seats: [0, 4] };
const AT = { int_boot: [0, 40], spare: [0, 40], engine: [0, -42] };

export function standPoint(id) {
  if (id in AROUND) {
    const a = (AROUND[id] * Math.PI) / 180;
    return { x: CX + Math.sin(a) * 38, y: CY - Math.cos(a) * 42, look: true };
  }
  const w = id.match(/^(?:wheel|tyre)_(fl|fr|rl|rr)$/);
  if (w) { const [dx, dy] = WHEEL[w[1]]; return { x: CX + dx * 2.1, y: CY + dy, look: true, wheel: [CX + dx, CY + dy] }; }
  if (INSIDE[id]) return { x: CX + INSIDE[id][0], y: CY + INSIDE[id][1], look: false };
  if (AT[id]) return { x: CX + AT[id][0], y: CY + AT[id][1], look: true };
  return null;
}

export function StandMap({ shotId }) {
  const p = standPoint(shotId);
  if (!p) return null;
  const [tx, ty] = p.wheel || [CX, CY];
  const ang = Math.atan2(ty - p.y, tx - p.x);
  const tip = (d, s) => [p.x + Math.cos(ang + s) * d, p.y + Math.sin(ang + s) * d];
  const cone = p.look ? (() => { const a = tip(26, -0.32), b = tip(26, 0.32); return `M ${p.x} ${p.y} L ${a[0]} ${a[1]} L ${b[0]} ${b[1]} Z`; })() : null;
  return (
    <svg viewBox="0 0 80 96" className="h-full w-full" aria-hidden="true">
      <rect x={CX - 14} y={CY - 27} width="28" height="54" rx="9" fill="rgba(255,255,255,0.14)" stroke="#fff" strokeWidth="1.6" />
      <path d={`M ${CX - 10} ${CY - 12} Q ${CX} ${CY - 17} ${CX + 10} ${CY - 12}`} fill="none" stroke="#fff" strokeWidth="1.4" />
      <path d={`M ${CX - 10} ${CY + 14} Q ${CX} ${CY + 18} ${CX + 10} ${CY + 14}`} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
      <path d={`M ${CX - 5} ${CY - 31} L ${CX} ${CY - 37} L ${CX + 5} ${CY - 31}`} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" strokeLinecap="round" />
      {Object.values(WHEEL).map(([dx, dy], i) => <rect key={i} x={CX + dx - 3} y={CY + dy - 6} width="6" height="12" rx="2" fill="rgba(255,255,255,0.55)" />)}
      {p.wheel && <rect x={p.wheel[0] - 4} y={p.wheel[1] - 7.5} width="8" height="15" rx="2.5" fill="#ef4444" />}
      {cone && <path d={cone} fill="rgba(239,68,68,0.45)" />}
      <circle cx={p.x} cy={p.y} r="6" fill="#ef4444" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
