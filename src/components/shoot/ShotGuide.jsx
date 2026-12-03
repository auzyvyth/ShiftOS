import React from "react";

// Dashed outlines drawn over the viewfinder so the seller stands in the right place. 400x300 box
// (4:3, the shape of the saved photo). `flip` mirrors an angle for the other side of the car.
// These are guides, not templates: nothing here is saved or shown to buyers.
const D = { fill: "none", stroke: "rgba(255,255,255,0.7)", strokeWidth: 3, strokeDasharray: "9 7", strokeLinecap: "round", strokeLinejoin: "round" };

const CAR = {
  side: <><path {...D} d="M40 190 L90 120 Q100 106 122 104 L250 104 Q276 106 290 124 L350 168 Q364 178 360 194 L354 214 L46 214 Z" /><circle {...D} cx="112" cy="214" r="30" /><circle {...D} cx="296" cy="214" r="30" /><path {...D} d="M130 106 L120 150 L286 150 L270 108" /></>,
  front34: <><path {...D} d="M60 200 L110 120 Q122 104 146 102 L270 102 Q298 106 312 128 L340 190 L336 224 L68 224 Z" /><circle {...D} cx="110" cy="224" r="26" /><circle {...D} cx="296" cy="224" r="26" /><path {...D} d="M120 150 L286 150" /></>,
  rear34: <><path {...D} d="M60 200 L110 120 Q122 104 146 102 L270 102 Q298 106 312 128 L340 190 L336 224 L68 224 Z" /><circle {...D} cx="110" cy="224" r="26" /><circle {...D} cx="296" cy="224" r="26" /><rect {...D} x="262" y="160" width="62" height="22" rx="4" /></>,
  front: <><path {...D} d="M92 210 L102 130 Q110 100 146 98 L254 98 Q290 100 298 130 L308 210 Z" /><rect {...D} x="118" y="128" width="164" height="40" rx="6" /><circle {...D} cx="112" cy="228" r="22" /><circle {...D} cx="288" cy="228" r="22" /></>,
  rear: <><path {...D} d="M92 210 L102 130 Q110 100 146 98 L254 98 Q290 100 298 130 L308 210 Z" /><rect {...D} x="130" y="124" width="140" height="36" rx="6" /><circle {...D} cx="112" cy="228" r="22" /><circle {...D} cx="288" cy="228" r="22" /></>,
};

const GUIDES = {
  front34: CAR.front34, rear34: CAR.rear34, side: CAR.side, front: CAR.front, rear: CAR.rear,
  roof: <rect {...D} x="120" y="40" width="160" height="220" rx="40" />,
  wheel: <><circle {...D} cx="200" cy="150" r="92" /><circle {...D} cx="200" cy="150" r="40" /></>,
  plate: <rect {...D} x="80" y="104" width="240" height="84" rx="8" />,
  vin: <rect {...D} x="70" y="118" width="260" height="56" rx="6" />,
  dash: <><path {...D} d="M30 190 Q200 90 370 190" /><circle {...D} cx="132" cy="170" r="42" /><circle {...D} cx="268" cy="170" r="42" /></>,
  odo: <><circle {...D} cx="110" cy="150" r="64" /><circle {...D} cx="290" cy="150" r="64" /><rect {...D} x="164" y="130" width="72" height="30" rx="5" /></>,
  seats: <><rect {...D} x="70" y="90" width="110" height="150" rx="22" /><rect {...D} x="220" y="90" width="110" height="150" rx="22" /></>,
  boot: <path {...D} d="M50 230 L80 110 L320 110 L350 230 Z" />,
  screen: <rect {...D} x="100" y="70" width="200" height="150" rx="10" />,
  gear: <><circle {...D} cx="200" cy="150" r="46" /><rect {...D} x="150" y="200" width="100" height="60" rx="8" /></>,
  tyre: <rect {...D} x="40" y="108" width="320" height="84" rx="10" />,
  engine: <><rect {...D} x="40" y="60" width="320" height="190" rx="14" /><rect {...D} x="80" y="100" width="120" height="80" rx="8" /><circle {...D} cx="290" cy="150" r="34" /></>,
  underbody: <><rect {...D} x="80" y="40" width="240" height="220" rx="24" /><path {...D} d="M200 40 V260" /></>,
  flaw: <circle {...D} cx="200" cy="150" r="80" />,
};

export default function ShotGuide({ guide, flip = false }) {
  return (
    <svg viewBox="0 0 400 300" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      <g transform={flip ? "translate(400 0) scale(-1 1)" : undefined}>{GUIDES[guide] || GUIDES.side}</g>
    </svg>
  );
}
