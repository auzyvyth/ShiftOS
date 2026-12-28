// The login page's artwork: a car built from small squares that drives in place
// and rearranges itself between three body types. Pure maths, no DOM: the caller
// passes a `rect(x, y, w, h, colour, alpha)` function and gets one frame drawn.
//
// Shapes are drawn on a 100 x 38 unit grid, nose to the right, ground at v = 36.

const SHAPES = [
  { // sedan
    body: [[3,29],[2.5,23],[4,19],[9,17.5],[19,16.5],[26,11],[33,7.5],[42,6],[52,6.2],[60,8],[68,13],[73,16],[84,17.5],[93,19.5],[97,22],[98,27],[96,30.5],[90,31.5],[10,31.5],[4,30.5]],
    glass: [
      [[28.5,15.5],[33.5,10],[41,8.2],[46,8.2],[46,15.8]],
      [[48.5,8.2],[55,8.6],[60,10],[67,15.6],[48.5,15.8]],
    ],
    wheels: [21, 79], wy: 28.5, r: 7.3,
    head: [91, 20, 99, 23], tail: [2, 19.5, 7, 23],
    crease: [[4,22.5],[45,20.5],[97,23.5]],
  },
  { // SUV
    body: [[3,29],[2.5,18],[4,13],[8,6],[12,3.8],[30,3],[52,3.2],[60,4.8],[67,10],[73,15],[86,16.5],[95,19],[98,22],[98.5,28],[96,31],[90,32],[10,32],[4,30.5]],
    glass: [
      [[9,13.8],[12.5,7],[16,5.8],[27,5.4],[27,14]],
      [[29.5,5.4],[46,5.4],[46,14.3],[29.5,14.1]],
      [[48.5,5.5],[56,5.9],[60,7],[68,14.5],[48.5,14.4]],
    ],
    wheels: [21, 80], wy: 28.2, r: 7.8,
    head: [91, 19.5, 99, 22.5], tail: [2, 15, 6, 21],
    crease: [[4,21],[50,19],[98,23]],
  },
  { // coupe
    body: [[3,28.5],[2.5,23],[4,20.5],[3,18],[10,18.4],[16,18],[26,13.5],[37,9.8],[47,9],[55,9.8],[63,13.5],[70,18],[82,19.5],[92,21.5],[97,24],[99,28.5],[96,31],[90,31.5],[10,31.5],[5,30.5]],
    glass: [
      [[25,16.8],[34,12.2],[40,11.1],[46,11.1],[45,17.6]],
      [[48,11.1],[54,11.6],[60,13.8],[66,18.2],[47,17.8]],
    ],
    wheels: [21, 80], wy: 28.6, r: 7.4,
    head: [91, 22.5, 99, 25], tail: [2, 20.5, 8, 23.5],
    crease: [[4,24.5],[40,22],[98,26.5]],
  },
];

const HOLD = 4.6;   // seconds a shape stays put
const MORPH = 1.7;  // seconds to rearrange into the next one
const CYCLE = HOLD + MORPH;
const ROWS_UNITS = 38;

const clamp = (n, a, b) => (n < a ? a : n > b ? b : n);
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
// Repeatable "random": the same seed always gives the same number in 0..1.
const rnd = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function inPoly(u, v, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > v) !== (yj > v) && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function lineY(line, u) {
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1];
    const [x1, y1] = line[i];
    if (u >= x0 && u <= x1) return y0 + ((u - x0) / (x1 - x0)) * (y1 - y0);
  }
  return null;
}

const inBox = (u, v, [x0, y0, x1, y1]) => u >= x0 && u <= x1 && v >= y0 && v <= y1;

// Body colour by height: white roof, pink shoulder, crimson sill (--xd-crimson).
const BODY = ["#fff5f5", "#ffd9dd", "#ffadb6", "#ff7785", "#ff4f63", "#e82a49", "#de1c3e", "#c5123a"];
const bodyColour = (v) => BODY[clamp(Math.floor(((v - 4) / 27) * BODY.length), 0, BODY.length - 1)];

// Turn one shape into a list of grid cells with a colour each.
function cellsFor(shape, cols, unit) {
  const rows = Math.ceil(ROWS_UNITS / unit);
  const solid = (i, j) => {
    if (i < 0 || j < 0 || i >= cols || j >= rows) return false;
    const u = (i + 0.5) * unit;
    const v = (j + 0.5) * unit;
    if (!inPoly(u, v, shape.body)) return false;
    return !shape.wheels.some((wx) => Math.hypot(u - wx, v - shape.wy) < shape.r + 1.3);
  };
  const out = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (!solid(i, j)) continue;
      const u = (i + 0.5) * unit;
      const v = (j + 0.5) * unit;
      let c = bodyColour(v);
      let kind = 0;
      const crease = lineY(shape.crease, u);
      if (shape.glass.some((g) => inPoly(u, v, g))) {
        kind = 1;
        c = ((u + v * 1.4) % 17) < 4 ? "#7d2a3a" : "#3c101b";
      } else if (inBox(u, v, shape.head)) { kind = 2; c = "#ffffff"; }
      else if (inBox(u, v, shape.tail)) { kind = 3; c = "#ff1f3d"; }
      else if (!solid(i, j - 1)) c = "#ffffff";
      else if (crease !== null && Math.abs(v - crease) <= unit * 0.55) c = "#8d0b28";
      else if (Math.abs(u - 47.2) <= unit * 0.55 && v > 17 && v < 29) c = "#a50d2e";
      out.push({ u, v, c, kind });
    }
  }
  return out;
}

/**
 * @param {object} o
 * @param {number} o.width  canvas width in CSS px
 * @param {number} o.height canvas height in CSS px
 * @param {number} o.cx     car centre, px
 * @param {number} o.cy     car centre, px
 * @param {number} o.carWidth  px
 */
export function createPixelCar({ width, height, cx, cy, carWidth }) {
  const cell = clamp(carWidth / 100, 3, 8);
  const cols = Math.round(carWidth / cell);
  const unit = 100 / cols;            // grid units per cell
  const px = carWidth / 100;          // px per grid unit
  const size = Math.max(2, px * unit - 1);
  const left = cx - carWidth / 2;
  const top = cy - 20 * px;
  const ground = top + 36 * px;
  const banner = height < 420;

  const sets = SHAPES.map((s) => cellsFor(s, cols, unit));
  const count = Math.max(...sets.map((s) => s.length));
  // Cells are listed column by column, so particle n sits in about the same
  // place along the car in every shape and the rearranging reads as one move.
  const targets = sets.map((s) => Array.from({ length: count }, (_, n) => s[Math.floor((n * s.length) / count)]));
  const offset = new Float32Array(count * 2); // pointer push, eased back to 0

  const stateAt = (t) => {
    const n = Math.floor(t / CYCLE);
    const into = t - n * CYCLE;
    const a = n % SHAPES.length;
    const b = (n + 1) % SHAPES.length;
    return { a, b, m: into <= HOLD ? 0 : (into - HOLD) / MORPH };
  };

  function backdrop(t, rect) {
    // Faint blocks on the horizon, sliding past slowly.
    const bw = 34;
    const span = width + bw * 4;
    for (let i = 0; i < Math.ceil(span / bw); i++) {
      const x = ((((i * bw - t * 14) % span) + span) % span) - bw * 2;
      const h = 24 + Math.floor(rnd(i) * 9) * 12;
      for (let y = ground - h; y < ground - 4; y += 9) {
        for (let k = 0; k < 3; k++) {
          const lit = rnd(i * 31 + k * 7 + y) > 0.9;
          rect(x + k * 9, y, 7, 7, lit ? "#ff8a96" : "#ff2d4d", lit ? 0.32 : 0.075);
        }
      }
    }
    // Speed streaks: short rows of squares rushing from nose to tail.
    for (let i = 0; i < 26; i++) {
      const sp = 60 + rnd(i + 5) * 190;
      const y = Math.round((rnd(i + 40) * height * 0.92) / 6) * 6;
      const len = 3 + Math.floor(rnd(i + 90) * 9);
      const run = width + 240;
      const head = run - ((t * sp + rnd(i + 2) * run) % run) - 120;
      for (let k = 0; k < len; k++) rect(head + k * 8, y, 4, 4, "#ffb3bb", 0.22 * (1 - k / len));
    }
    // Road: a soft edge line and lane dashes moving under the wheels.
    rect(0, ground + 2, width, 1, "#ff4f63", 0.3);
    // The phone banner has the headline right under the road, so it stays clear.
    const dash = 90;
    for (let x = -((t * 260) % dash); !banner && x < width; x += dash) {
      for (let k = 0; k < 4; k++) rect(x + k * 9, ground + px * 4.5, 7, 3, "#ffffff", 0.28);
    }
  }

  function wheels(t, A, B, m, rect) {
    const lerp = (x, y) => x + (y - x) * ease(m);
    const wy = lerp(A.wy, B.wy);
    const r = lerp(A.r, B.r);
    const spin = t * 5.2;
    for (let w = 0; w < 2; w++) {
      const wx = lerp(A.wheels[w], B.wheels[w]);
      const i0 = Math.floor((wx - r) / unit);
      const i1 = Math.ceil((wx + r) / unit);
      const j0 = Math.floor((wy - r) / unit);
      const j1 = Math.ceil((wy + r) / unit);
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const du = (i + 0.5) * unit - wx;
          const dv = (j + 0.5) * unit - wy;
          const d = Math.hypot(du, dv);
          if (d > r) continue;
          let c = null;
          if (d > r - 2.1) c = d > r - unit ? "#8a4450" : "#4a2029";
          else if (d < 1.5) c = "#ff4f63";
          else if (d > r - 3.3) c = "#f3dadd";
          else if (Math.cos(5 * (Math.atan2(dv, du) - spin)) > 0.55) c = "#f3dadd";
          if (c) rect(left + i * unit * px, top + j * unit * px, size, size, c, 1);
        }
      }
    }
  }

  function draw(t, rect, pointer) {
    const { a, b, m } = stateAt(t);
    const from = targets[a];
    const to = targets[b];
    const bob = Math.sin(t * 7.5) * 0.18 + Math.sin(t * 1.7) * 0.2;
    const sweep = ((t * 46) % 260) - 60;

    backdrop(t, rect);

    // Headlight beam.
    const head = SHAPES[m < 0.5 ? a : b].head;
    const hx = left + head[2] * px;
    const hy = top + ((head[1] + head[3]) / 2 + bob) * px;
    for (let k = 1; k < 22; k++) {
      const spread = Math.ceil(k / 4);
      for (let s = -spread; s <= spread; s++) {
        const flick = rnd(k * 13 + s * 5 + Math.floor(t * 6));
        rect(hx + k * cell * 1.5, hy + s * cell * 1.3, size * 0.8, size * 0.8, "#ffe9ea", (1 - k / 22) * 0.45 * (0.35 + flick * 0.65));
      }
    }

    // Squares breaking off the tail and drifting back.
    for (let s = 0; s < 70; s++) {
      const life = (t * (0.28 + rnd(s) * 0.4) + rnd(s + 300)) % 1;
      const u = 6 + rnd(s + 600) * 22 - life * (30 + rnd(s + 900) * 26);
      const v = 8 + rnd(s + 1200) * 22 - life * 5 * rnd(s + 1500);
      const sz = size * (1.15 - life * 0.7);
      rect(left + Math.round(u / unit) * unit * px, top + Math.round(v / unit) * unit * px, sz, sz,
        s % 3 === 0 ? "#ffffff" : "#ff5a6d", (1 - life) * 0.75);
    }

    for (let n = 0; n < count; n++) {
      const p = from[n];
      const q = to[n];
      let u = p.u;
      let v = p.v;
      let cur = p;
      if (m > 0) {
        // Front of the car leaves first, the tail follows.
        const delay = (1 - p.u / 100) * 0.34 + rnd(n) * 0.1;
        const k = clamp((m - delay) / 0.56, 0, 1);
        const e = ease(k);
        const arc = Math.sin(Math.PI * e);
        u = p.u + (q.u - p.u) * e - arc * rnd(n + 7) * 11;
        v = p.v + (q.v - p.v) * e + arc * (rnd(n + 11) - 0.5) * 12;
        if (k > 0.5) cur = q;
      }
      let x = left + u * px - size / 2;
      let y = top + (v + bob) * px - size / 2;

      let ox = offset[n * 2] * 0.86;
      let oy = offset[n * 2 + 1] * 0.86;
      if (pointer) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const d = Math.hypot(dx, dy);
        const reach = 70;
        if (d < reach && d > 0.01) {
          const f = (1 - d / reach) * 7;
          ox += (dx / d) * f;
          oy += (dy / d) * f;
        }
      }
      offset[n * 2] = ox;
      offset[n * 2 + 1] = oy;
      x += ox;
      y += oy;

      rect(x, y, size, size, cur.c, 1);
      // Light passing over the paint, plus the odd square that flashes.
      const band = Math.abs(cur.u + cur.v * 1.3 - sweep);
      if (band < 7 && cur.kind !== 3) rect(x, y, size, size, "#ffffff", (1 - band / 7) * (cur.kind === 1 ? 0.18 : 0.6));
      else if (rnd(n * 3 + Math.floor(t * 4)) > 0.996) rect(x, y, size, size, "#ffffff", 0.9);
      // Reflection on the road.
      if (!banner && n % 2 === 0) {
        const ry = ground + 4 + (ground - y) * 0.28;
        rect(x, ry, size, size * 0.5, cur.c, 0.1);
      }
    }

    wheels(t, SHAPES[a], SHAPES[b], m, rect);
  }

  return { draw };
}

// Where the car sits for a given canvas. `inset` = px on the right covered by
// the form card. A short, wide canvas is the phone banner.
export function carLayout(width, height, inset = 0) {
  const free = Math.max(240, width - inset);
  if (height < 420) {
    const carWidth = Math.min(free * 0.76, 360);
    return { cx: free * 0.52, cy: height * 0.39, carWidth };
  }
  const carWidth = Math.min(free * 0.76, height * 1.1, 800);
  return { cx: free * 0.5, cy: height * 0.42, carWidth };
}
