import React from 'react';

/* One solid side view per body type, drawn in code (owner, 2026-12-29). All share
   the ground line and face right, so a row of them compares roofline to roofline.
   `currentColor` paints the car; the windows and hubs take the tile's white.
   [body, windows, extra strokes] */
const ARCHES = 'L103 40A11 11 0 0 0 81 40L39 40A11 11 0 0 0 17 40Z';
const SHAPES = {
  Sedan: [`M6 40V29Q6 25 11 24.5L24 23L37 13.5Q40 11.5 45 11.5H66Q71 11.5 75 14.5L86 23L107 26Q114 27.5 114 33V38Q114 40 112 40${ARCHES}`,
    'M30 23L40 15.5Q41.5 14.5 44 14.5H54V23ZM58 14.5H66Q69 14.5 72 16.5L80 23H58Z'],
  SUV: [`M6 40V19Q6 12 13 10.5L16 10H66Q71 10 75 13L87 21L107 24Q114 25.5 114 31V38Q114 40 112 40${ARCHES}`,
    'M12 21V15.5Q12 14 14 14H34V21ZM38 14H56V21H38ZM60 14H66Q69 14 72 16L79 21H60Z',
    'M20 6.5H62M26 6.5V10M56 6.5V10'],
  MPV: [`M6 40V13Q6 7 13 7H64Q70 7 75 11L96 23L109 26Q114 28 114 33V38Q114 40 112 40${ARCHES}`,
    'M12 11.5H32V22H12ZM36 11.5H56V22H36ZM60 11.5H65Q68 11.5 71 13.5L86 22H60Z'],
  Hatchback: ['M16 40V27Q16 22 19 19L27 12Q30 10 35 10H62Q67 10 71 13L83 23L100 26Q106 27.5 106 33V38Q106 40 104 40L101 40A11 11 0 0 0 79 40L43 40A11 11 0 0 0 21 40Z',
    'M24 22L31 14.5Q32 13.5 35 13.5H46V22ZM50 13.5H62Q65 13.5 68 15.5L76 22H50Z'],
  Wagon: [`M6 40V22L12 13.5Q13 12 16 12H66Q71 12 75 15L86 23L107 26Q114 27.5 114 33V38Q114 40 112 40${ARCHES}`,
    'M12 23L17 15.5H32V23ZM36 15.5H53V23H36ZM57 15.5H66Q69 15.5 72 17.5L79 23H57Z'],
  Coupe: [`M6 40V30Q6 27 10 26L26 23Q40 13 54 13H62Q68 13 73 16L85 24L108 28Q114 29.5 114 34V38Q114 40 112 40${ARCHES}`,
    'M35 23Q43 16.5 54 16.5H62Q66 16.5 69 18.5L76 23.5Z'],
  Pickup: [`M6 40V23H49V14Q49 10 54 10H72Q76 10 79 13L88 22L108 25Q114 26.5 114 32V38Q114 40 112 40${ARCHES}`,
    'M54 22V15Q54 14 56 14H64V22ZM68 14H72Q74 14 76 16L82 22H68Z'],
};

// Windows and hubs: white, unless the surface says otherwise (the showroom's red rail).
const CUT = { fill: 'var(--bi-cut, #fff)' };

export default function BodyIcon({ type }) {
  const [body, glass, rails] = SHAPES[type] || SHAPES.Sedan;
  return (
    <svg viewBox="0 0 120 50" fill="currentColor" aria-hidden="true">
      <path d={body} />
      <path d={glass} style={CUT} />
      {rails && <path d={rails} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />}
      {[28, 92].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="40" r="9" />
          <circle cx={cx} cy="40" r="3.6" style={CUT} />
        </g>
      ))}
    </svg>
  );
}
