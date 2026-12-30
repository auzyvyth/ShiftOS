// The moving parts of the Apex sections (owner, 2026-12-28: "too static", take the moving
// drawings from the Drive sections). Two kinds, as Reels.jsx does it, never an
// endless loop (DESIGN.md Motion):
//   ApexTrace  an orange circuit line between the blocks that draws as the visitor scrolls
//   Seq        plays its `.apx-rv` / drawn parts when scrolled into view, again on the next visit
// FanOut is the car going out to Facebook, Instagram and TikTok. TikTok is never automatic: the
// list under the drawing (NetList in ApexSections.jsx) says it takes one tap.
// Used only by ApexSections.jsx. Reduced motion shows everything still. No data.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "framer-motion";
import NetworkLogo from "../../chat/social/NetworkLogo";

// Orthogonal polyline -> path with rounded corners (a PCB trace, not a zig-zag).
function tracePath(pts, r = 14) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const inX = Math.sign(b.x - a.x), inY = Math.sign(b.y - a.y);
    const outX = Math.sign(c.x - b.x), outY = Math.sign(c.y - b.y);
    if (inX === outX && inY === outY) { d += ` L ${b.x} ${b.y}`; continue; }
    const rr = Math.min(r, Math.hypot(b.x - a.x, b.y - a.y) / 2, Math.hypot(c.x - b.x, c.y - b.y) / 2);
    d += ` L ${b.x - inX * rr} ${b.y - inY * rr} Q ${b.x} ${b.y} ${b.x + outX * rr} ${b.y + outY * rr}`;
  }
  const z = pts[pts.length - 1];
  return `${d} L ${z.x} ${z.y}`;
}

// "pre" = waiting (hidden start state), "run" = playing, "still" = end state, no motion.
export function usePhase() {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const [phase, setPhase] = useState("pre");
  useEffect(() => {
    const el = ref.current;
    if (reduce || !el || typeof IntersectionObserver === "undefined") { setPhase("still"); return undefined; }
    const enter = new IntersectionObserver(([e]) => { if (e.isIntersecting) setPhase("run"); }, { rootMargin: "0px 0px -22% 0px" });
    const leave = new IntersectionObserver(([e]) => { if (!e.isIntersecting) setPhase("pre"); });
    enter.observe(el);
    leave.observe(el);
    return () => { enter.disconnect(); leave.disconnect(); };
  }, [reduce]);
  return [ref, phase];
}

export function Seq({ as: Tag = "div", className = "", children, ...rest }) {
  const [ref, phase] = usePhase();
  return (
    <Tag ref={ref} className={`apx-seq ${className}`} data-phase={phase} {...rest}>
      {typeof children === "function" ? children(phase) : children}
    </Tag>
  );
}

// 0 while waiting, 0 -> 1 once playing (for numbers that count up).
export function useRamp(phase, ms = 1300) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (phase !== "run") { setK(phase === "still" ? 1 : 0); return undefined; }
    let raf = 0;
    let start = null;
    const step = (now) => {
      if (start === null) start = now;
      const t = Math.min(1, (now - start) / ms);
      setK(1 - (1 - t) ** 3);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, ms]);
  return k;
}

// Three lines from the car above to the three networks, a dot running down each.
const WIRES = ["M200 0 V26 Q200 38 188 38 H78 Q66 38 66 50 V84", "M200 0 V84", "M200 0 V26 Q200 38 212 38 H322 Q334 38 334 50 V84"];
const NETS = [
  { key: "facebook", label: "Facebook", x: 66 },
  { key: "instagram", label: "Instagram", x: 200 },
  { key: "tiktok", label: "TikTok", x: 334 },
];
const NOTE = "M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .52.04.77.11V9.77a5.76 5.76 0 0 0-.77-.05 5.7 5.7 0 1 0 5.68 5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48Z";

export function FanOut() {
  return (
    <svg className="apx-fan" viewBox="0 0 400 140" aria-hidden="true">
      {WIRES.map((d, i) => (
        <g key={d} style={{ "--d": `${0.25 + i * 0.12}s` }}>
          <path className="apx-wire" d={d} />
          <path className="apx-wire-lit" pathLength="1" d={d} />
          <path className="apx-pulse" pathLength="1" d={d} />
        </g>
      ))}
      {NETS.map((n, i) => (
        <g key={n.key} className="apx-node" style={{ "--d": `${0.95 + i * 0.12}s` }}>
          <circle cx={n.x} cy="104" r="20" />
          <svg x={n.x - 12} y="92" width="24" height="24" viewBox="0 0 24 24">
            {n.key === "tiktok" ? <path d={NOTE} fill="#fff" /> : <NetworkLogo platform={n.key} size={24} />}
          </svg>
          <text x={n.x} y="138" textAnchor="middle">{n.label}</text>
        </g>
      ))}
    </svg>
  );
}

// The line that joins the blocks marked data-chip. It runs behind them (they are solid), so only
// the stretches between blocks show; a square lights where it enters and leaves each one.
// `box` is the wrapper element itself (not a ref: a child's effects run before its parent's ref
// is set, so a ref would still be empty here and nothing would draw).
export function ApexTrace({ box }) {
  const flowRef = useRef(box);
  const reduce = useReducedMotion();
  const [geo, setGeo] = useState({ w: 0, h: 0, d: "", pads: [], stops: [] });
  const litRef = useRef(null);
  const tipRef = useRef(null);
  const [lit, setLit] = useState(0);

  useLayoutEffect(() => {
    const measure = () => {
      const B = box.getBoundingClientRect();
      const chips = [...box.querySelectorAll("[data-chip]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top - B.top, bottom: r.bottom - B.top };
      });
      if (chips.length < 2) return;
      const W = B.width;
      const x = (i) => (i % 2 ? W * 0.72 : W * 0.28);
      const pts = [{ x: W / 2, y: chips[0].bottom }];
      const pads = [{ x: W / 2, y: chips[0].bottom }];
      for (let i = 1; i < chips.length; i += 1) {
        const from = pts[pts.length - 1];
        const gap = (chips[i - 1].bottom + chips[i].top) / 2;
        pts.push({ x: from.x, y: gap }, { x: x(i), y: gap }, { x: x(i), y: chips[i].top });
        pads.push({ x: x(i), y: chips[i].top });
        if (i < chips.length - 1) {
          pts.push({ x: x(i), y: chips[i].bottom });
          pads.push({ x: x(i), y: chips[i].bottom });
        }
      }
      // (height on the page -> length along the line), so the drawing keeps pace with the scroll.
      const stops = [];
      let len = 0;
      pts.forEach((p, i) => {
        if (i) len += Math.abs(p.x - pts[i - 1].x) + Math.abs(p.y - pts[i - 1].y);
        stops.push({ y: p.y, len });
      });
      setGeo({ w: W, h: box.offsetHeight, d: tracePath(pts), pads, stops });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [box]);

  const { scrollYProgress } = useScroll({ target: flowRef, offset: ["start 68%", "end 68%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 24, restDelta: 0.0005 });

  const paint = (v) => {
    const path = litRef.current;
    if (!path || !geo.stops.length) return;
    const y = v * geo.h;
    const last = geo.stops[geo.stops.length - 1];
    let len = y >= last.y ? last.len : 0;
    for (let i = 1; i < geo.stops.length; i += 1) {
      const a = geo.stops[i - 1];
      const b = geo.stops[i];
      if (y >= a.y && y < b.y) len = a.len + ((y - a.y) / (b.y - a.y)) * (b.len - a.len);
    }
    const share = last.len ? len / last.len : 0;
    path.style.strokeDashoffset = String(1 - share);
    if (tipRef.current) {
      const pt = path.getPointAtLength(share * path.getTotalLength());
      tipRef.current.setAttribute("cx", pt.x);
      tipRef.current.setAttribute("cy", pt.y);
    }
    const n = geo.pads.filter((p) => p.y <= y).length;
    setLit((prev) => (prev === n ? prev : n));
  };
  useMotionValueEvent(progress, "change", (v) => { if (!reduce) paint(v); });
  useEffect(() => { paint(reduce ? 1 : progress.get()); }, [geo, reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!geo.d) return null;
  return (
    <svg className="apx-trace" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden="true">
      <path d={geo.d} className="apx-trace-base" />
      <path ref={litRef} d={geo.d} className="apx-trace-lit" pathLength="1" />
      {geo.pads.map((p, i) => (
        <rect key={i} x={p.x - 5} y={p.y - 5} width="10" height="10" rx="2" className={`apx-pad${i < lit ? " is-lit" : ""}`} />
      ))}
      {!reduce && <circle ref={tipRef} r="4.5" className="apx-tip" />}
    </svg>
  );
}

export const MOTION_CSS = `
.apx-flow { position: relative; }
.apx-flow > [data-chip] { position: relative; z-index: 1; }
.apx-trace { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; z-index: 0; }
.apx-trace-base { fill: none; stroke: rgba(255,255,255,.12); stroke-width: 2; }
.apx-trace-lit { fill: none; stroke: #ea792d; stroke-width: 2; stroke-dasharray: 1 1; stroke-dashoffset: 1; }
.apx-pad { fill: #0c0807; stroke: rgba(255,255,255,.25); stroke-width: 1.5; transition: fill .2s, stroke .2s; }
.apx-pad.is-lit { fill: #ea792d; stroke: #ea792d; }
.apx-tip { fill: #fff; stroke: #ea792d; stroke-width: 2.5; }

.apx-seq[data-phase="pre"] .apx-rv { opacity: 0; }
.apx-seq[data-phase="run"] .apx-rv { animation: apx-in .5s cubic-bezier(.2,.8,.2,1) var(--d, 0s) both; }
@keyframes apx-in { from { opacity: 0; transform: translateY(14px) scale(.97); } to { opacity: 1; transform: none; } }

.apx-link path { fill: none; stroke: #ea792d; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1 1; }
.apx-seq[data-phase="pre"] .apx-link path { stroke-dashoffset: 1; opacity: 0; }
.apx-seq[data-phase="run"] .apx-link path { animation: apx-draw .45s ease var(--d, 0s) both; }
@keyframes apx-draw { from { stroke-dashoffset: 1; opacity: 0; } 1% { opacity: 1; } to { stroke-dashoffset: 0; opacity: 1; } }

.apx-fan { display: block; width: 100%; height: auto; overflow: visible; margin-top: 0; }
.apx-wire { fill: none; stroke: rgba(255,255,255,.14); stroke-width: 2; }
.apx-wire-lit { fill: none; stroke: #ea792d; stroke-width: 2; stroke-dasharray: 1 1; }
.apx-pulse { fill: none; stroke: #fff; stroke-width: 4; stroke-linecap: round; stroke-dasharray: .07 1; stroke-dashoffset: .07; opacity: 0; }
.apx-seq[data-phase="pre"] .apx-wire-lit { stroke-dashoffset: 1; }
.apx-seq[data-phase="run"] .apx-wire-lit { animation: apx-draw .7s ease var(--d) both; }
.apx-seq[data-phase="run"] .apx-pulse { animation: apx-pulse 1.1s cubic-bezier(.5,0,.5,1) calc(var(--d) + .7s) 4; }
@keyframes apx-pulse { 0% { stroke-dashoffset: .07; opacity: 1; } 100% { stroke-dashoffset: -1; opacity: 1; } }
.apx-node circle { fill: var(--sp-raised); stroke: #ea792d; stroke-width: 1.5; }
.apx-node text { fill: var(--sp-sec); font-size: 11px; }
.apx-node { transform-box: fill-box; transform-origin: center; }
.apx-seq[data-phase="pre"] .apx-node { opacity: 0; }
.apx-seq[data-phase="run"] .apx-node { animation: apx-pop .45s cubic-bezier(.3,1.6,.5,1) var(--d) both; }
@keyframes apx-pop { from { opacity: 0; transform: scale(.4); } to { opacity: 1; transform: none; } }

.apx-link { display: block; margin: -4px auto -4px; }

.apx-seq[data-phase="pre"] .ps-bar { transform: scaleX(0); }
.apx-seq .ps-bar { transform-origin: left; }
.apx-seq[data-phase="run"] .ps-bar { animation: apx-growx 1.1s cubic-bezier(.2,.8,.2,1) .25s both; }
@keyframes apx-growx { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.apx-seq .pp-bar { transform-origin: bottom; }
.apx-seq[data-phase="pre"] .pp-bar { transform: scaleY(0); }
.apx-seq[data-phase="run"] .pp-bar { animation: apx-growy .9s cubic-bezier(.2,1.2,.3,1) .2s both; }
@keyframes apx-growy { from { transform: scaleY(0); } to { transform: scaleY(1); } }
.apx-seq[data-phase="pre"] .recharts-wrapper { clip-path: inset(0 100% 0 0); }
.apx-seq[data-phase="run"] .recharts-wrapper { animation: apx-wipe 1.7s cubic-bezier(.4,0,.2,1) .2s both; }
@keyframes apx-wipe { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }

.apx-typing { display: flex; gap: 4px; align-self: flex-end; padding: 10px 14px; border-radius: 14px; background: var(--sp-raised); }
.apx-typing i { width: 6px; height: 6px; border-radius: 50%; background: var(--sp-sec); }
.apx-typing { position: absolute; right: 0; opacity: 0; }
.apx-seq[data-phase="run"] .apx-typing { animation: apx-blinkbox .9s ease var(--d) both; }
.apx-seq[data-phase="run"] .apx-typing i { animation: apx-dot .45s ease 4 alternate; }
.apx-seq[data-phase="run"] .apx-typing i:nth-child(2) { animation-delay: .12s; }
.apx-seq[data-phase="run"] .apx-typing i:nth-child(3) { animation-delay: .24s; }
@keyframes apx-blinkbox { 0% { opacity: 0; } 15%, 80% { opacity: 1; } 100% { opacity: 0; } }
@keyframes apx-dot { to { transform: translateY(-4px); } }
.apx-seq[data-phase="run"] .apx-ring { animation: apx-in .5s cubic-bezier(.2,.8,.2,1) var(--d) both, apx-ring .9s ease calc(var(--d) + .5s) 2; }
@keyframes apx-ring { 50% { box-shadow: 0 0 0 3px rgba(234,121,45,.75); } }
.apx-seq[data-phase="run"] .apx-press { animation: apx-press .35s ease var(--d) both; }
@keyframes apx-press { 50% { transform: scale(.95); filter: brightness(1.15); } }
`;
