import React from "react";
import front34 from "../../assets/shots/front34.webp";
import front from "../../assets/shots/front.webp";
import side from "../../assets/shots/side.webp";
import rear from "../../assets/shots/rear.webp";
import rear34 from "../../assets/shots/rear34.webp";
import plate from "../../assets/shots/plate.webp";
import wheel from "../../assets/shots/wheel.webp";
import dash from "../../assets/shots/dash.webp";
import odo from "../../assets/shots/odo.webp";
import seats from "../../assets/shots/seats.webp";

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

const PLAIN = (d, details = []) => <Wire outline={d} details={details} />;
// REQUIRED shots only (owner, 2026-12-04): an optional shot shows the camera with no outline.
// Each picture is a real line drawing of one car (same sedan in every exterior view), baked to the 400x300
// frame as thin black lines with a soft white edge, so nothing is filtered while the camera runs underneath.
// The right side is the left side mirrored by `flip` (ext_side_r). The VIN plate has no picture yet.
const IMG = (src) => <image href={src} x="0" y="0" width="400" height="300" />;
const GUIDES = {
  front34: IMG(front34), front: IMG(front), side: IMG(side), rear: IMG(rear), rear34: IMG(rear34),
  plate: IMG(plate), wheel: IMG(wheel), dash: IMG(dash), odo: IMG(odo), seats: IMG(seats),
  vin: PLAIN("M 50 118 H 350 V 182 H 50 Z"),
};

export default function ShotGuide({ guide, flip = false }) {
  if (!GUIDES[guide]) return null;
  return (
    <svg viewBox="0 0 400 300" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      <g transform={flip ? "translate(400 0) scale(-1 1)" : undefined}>{GUIDES[guide]}</g>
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
