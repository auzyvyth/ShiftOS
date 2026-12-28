import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring,
} from "framer-motion";
import { ArrowRight } from "lucide-react";

// "What you get with each plan" — one section per dashboard tab, screenshot
// alternating left/right, joined by a circuit trace that draws itself as the
// visitor scrolls (scroll-linked, not a looping animation — DESIGN.md Motion).
// A section with `img: null` renders a placeholder frame until the owner
// supplies that screenshot.
//
// One title + one line per screenshot (owner, 2026-10-23): the picture does the
// explaining. It had four paragraphs per tab, which nobody reads on a phone.
// Copy rule: no invented numbers, no income figure.
// Every word comes from `copy` (landingCopy(lang).tour, salesmanLandingCopy.js),
// both languages in one place; this file only holds the images and the order.
//
// One section per Premium tab, in the menu's order (owner, 2026-10-28: "all
// tabs"), Settings left out (a form of the seller's own details). Lite shows
// only Leads (owner, 2026-10-13: Lite is "get found, get the lead").
// The screenshots are the real panels on sample data, shot per language
// (public/for-salesmen/tour-<key>-<lang>.webp, 760x1120, the app's top bar
// cropped off). Re-shoot them when a tab changes; never mock one up.

const SHOT_W = 760;
const SHOT_H = 1120;
const SHOTS = {
  liteLeads: "lite-leads",
  dashboard: "dashboard",
  assistant: "assistant",
  listings: "listings",
  chat: "chat",
  premiumLeads: "leads",
  inbox: "inbox",
  sold: "sold",
  analytics: "analytics",
  loans: "loans",
  outreach: "outreach",
};

const PLAN_ORDER = {
  lite: { keys: ["liteLeads"], to: "/salesman-onboarding/lite" },
  premium: {
    keys: ["dashboard", "assistant", "premiumLeads", "chat", "listings", "inbox", "sold", "analytics", "loans", "outreach"],
    to: "/salesman-onboarding/premium",
  },
};

// The first few tabs show; the rest open behind one button (audit 2026-12-11:
// ten screenshots were a third of the whole page).
const SHOWN = 4;

const DESKTOP_MQ = "(min-width: 861px)";
const MOBILE_X = 11;

// Orthogonal polyline -> path with rounded corners (a PCB trace, not a zig-zag).
// Also used by the Apex sections (apex/apexMotion.jsx).
export function tracePath(pts, r = 14) {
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

// Where along the polyline (0..1) each pad sits, so a pad lights when the
// drawn trace reaches it.
function padFractions(pts, pads) {
  const seg = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    seg.push({ a: pts[i - 1], b: pts[i], start: total, len });
    total += len;
  }
  return pads.map((p) => {
    const s = seg.find((sg) =>
      Math.min(sg.a.x, sg.b.x) - 0.5 <= p.x && p.x <= Math.max(sg.a.x, sg.b.x) + 0.5 &&
      Math.min(sg.a.y, sg.b.y) - 0.5 <= p.y && p.y <= Math.max(sg.a.y, sg.b.y) + 0.5);
    const along = s ? s.start + Math.hypot(p.x - s.a.x, p.y - s.a.y) : total;
    return { ...p, frac: total ? along / total : 0 };
  });
}

function Shot({ s, shotRef, pending }) {
  return (
    <div className="pt-shot" ref={shotRef}>
      {s.img ? (
        <img src={s.img} alt={s.alt} width={s.w} height={s.h} loading="lazy" decoding="async" />
      ) : (
        <div className="pt-shot-empty">
          <span>{s.tab}</span>
          {pending}
        </div>
      )}
    </div>
  );
}

// ctaHref + ctaLabel: set by the landing page inside TikTok / Instagram's own
// browser, where signup cannot finish; the button then opens WhatsApp instead.
export default function PlanTour({ copy, lang = "ms", ctaHref, ctaLabel, onCtaClick }) {
  const reduce = useReducedMotion();
  // Opens on Premium: it shows the most tabs (Live presentation is on both
  // plans since 2026-10-18), and Lite is one tap away on the toggle.
  const [plan, setPlan] = useState("premium");
  const [geo, setGeo] = useState({ w: 0, h: 0, d: "", pads: [] });
  const [lit, setLit] = useState(0);
  const [all, setAll] = useState(false);
  const flowRef = useRef(null);
  const secRefs = useRef([]);
  const shotRefs = useRef([]);
  const pathRef = useRef(null);
  const tipRef = useRef(null);
  const order = PLAN_ORDER[plan];
  const cfg = {
    ...copy.plans[plan],
    to: order.to,
    hidden: Math.max(0, order.keys.length - SHOWN),
    sections: (all ? order.keys : order.keys.slice(0, SHOWN)).map((key) => ({
      key, img: `/for-salesmen/tour-${SHOTS[key]}-${lang}.webp`, w: SHOT_W, h: SHOT_H, ...copy.sections[key],
    })),
  };

  const measure = useCallback(() => {
    const box = flowRef.current;
    if (!box) return;
    const B = box.getBoundingClientRect();
    const W = B.width, H = box.offsetHeight;
    const rel = (el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top - B.top, bottom: r.bottom - B.top, cx: r.left - B.left + r.width / 2 };
    };
    const secs = secRefs.current.slice(0, cfg.sections.length).filter(Boolean).map(rel);
    const shots = shotRefs.current.slice(0, cfg.sections.length).filter(Boolean).map(rel);
    if (!secs.length || secs.length !== shots.length) return;

    let pts, pads;
    if (window.matchMedia(DESKTOP_MQ).matches) {
      // Down the centre, then into each chip (screenshot) and out of its
      // bottom, crossing to the next chip in the gap between sections.
      const cx = W / 2;
      const firstGap = Math.max(12, secs[0].top / 2);
      pts = [{ x: cx, y: 0 }, { x: cx, y: firstGap }, { x: shots[0].cx, y: firstGap }];
      pads = [];
      shots.forEach((s, i) => {
        pts.push({ x: s.cx, y: s.top }, { x: s.cx, y: s.bottom });
        pads.push({ x: s.cx, y: s.top }, { x: s.cx, y: s.bottom });
        const nextTop = i < shots.length - 1 ? secs[i + 1].top : H;
        const gap = (secs[i].bottom + nextTop) / 2;
        const nx = i < shots.length - 1 ? shots[i + 1].cx : cx;
        pts.push({ x: s.cx, y: gap }, { x: nx, y: gap });
      });
      pts.push({ x: cx, y: H });
    } else {
      // Stacked layout: one trace down the left gutter, a pad per section.
      pts = [{ x: MOBILE_X, y: 0 }, { x: MOBILE_X, y: H }];
      pads = secs.map((s) => ({ x: MOBILE_X, y: s.top + 12 }));
    }
    setGeo({ w: W, h: H, d: tracePath(pts), pads: padFractions(pts, pads) });
  }, [cfg.sections.length]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (flowRef.current) ro.observe(flowRef.current);
    return () => ro.disconnect();
  }, [measure, plan, all]);

  const { scrollYProgress } = useScroll({ target: flowRef, offset: ["start 70%", "end 70%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });

  const paint = useCallback((v) => {
    const p = pathRef.current;
    if (p && tipRef.current && geo.d) {
      const pt = p.getPointAtLength(Math.max(0, Math.min(1, v)) * p.getTotalLength());
      tipRef.current.setAttribute("cx", pt.x);
      tipRef.current.setAttribute("cy", pt.y);
    }
    const n = geo.pads.filter((pd) => pd.frac <= v + 0.002).length;
    setLit((prev) => (prev === n ? prev : n));
  }, [geo]);

  useMotionValueEvent(progress, "change", (v) => { if (!reduce) paint(v); });
  useEffect(() => { paint(reduce ? 1 : progress.get()); }, [paint, reduce, progress]);

  return (
    <section className="pt" aria-labelledby="pt-heading">
      <style>{CSS}</style>
      <div className="pt-wrap">
        <p className="pt-kicker">{copy.kicker}</p>
        <h2 id="pt-heading" className="pt-h2">{copy.title}</h2>
        <div className="pt-toggle" role="group" aria-label={copy.toggleAria}>
          {Object.entries(copy.plans).map(([k, p]) => (
            <button
              key={k}
              type="button"
              className={`pt-toggle-btn${plan === k ? " is-on" : ""}`}
              aria-pressed={plan === k}
              onClick={() => { setPlan(k); setLit(0); setAll(false); }}
            >
              {p.label} <span>{p.price}</span>
            </button>
          ))}
        </div>
        {plan === "premium" && (
          <p className="pt-plus">
            {copy.plus}{" "}
            <button type="button" onClick={() => { setPlan("lite"); setAll(false); }}>{copy.seeLite}</button>
          </p>
        )}
      </div>

      <div className="pt-wrap">
        <div className="pt-flow" ref={flowRef}>
          {geo.d && (
            <svg className="pt-trace" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden="true">
              <path d={geo.d} className="pt-trace-base" />
              <motion.path ref={pathRef} d={geo.d} className="pt-trace-lit" style={{ pathLength: reduce ? 1 : progress }} />
              {geo.pads.map((pd, i) => (
                <rect key={i} x={pd.x - 5} y={pd.y - 5} width="10" height="10" rx="2"
                  className={`pt-pad${i < lit ? " is-lit" : ""}`} />
              ))}
              {!reduce && <circle ref={tipRef} r="4" className="pt-tip" />}
            </svg>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={plan}
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0 }}
              transition={{ duration: 0.25 }}
              onAnimationComplete={measure}
            >
              {cfg.sections.map((s, i) => (
                <article key={s.key} className={`pt-sec${i % 2 ? " pt-sec-flip" : ""}`} ref={(el) => { secRefs.current[i] = el; }}>
                  <div className="pt-copy">
                    <p className="pt-tab"><span>{String(i + 1).padStart(2, "0")}</span> {s.tab}</p>
                    <h3 className="pt-title">{s.title}</h3>
                    <p className="pt-body">{s.line}</p>
                  </div>
                  <Shot s={s} pending={copy.shotPending} shotRef={(el) => { shotRefs.current[i] = el; }} />
                </article>
              ))}

              {cfg.hidden > 0 && (
                <div className="pt-more-row">
                  <button type="button" className="pt-more" onClick={() => setAll((v) => !v)} aria-expanded={all}>
                    {all ? copy.less : copy.more.replace("{n}", cfg.hidden)}
                  </button>
                </div>
              )}
              <div className="pt-end">
                {ctaHref
                  ? <a href={ctaHref} target="_blank" rel="noopener noreferrer" className="pt-cta" onClick={onCtaClick}>{ctaLabel}</a>
                  : <Link to={cfg.to} className="pt-cta">{cfg.cta} <ArrowRight size={17} /></Link>}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

const CSS = `
  .pt { background: #0a0a0a; color: #fff; padding: 74px 0 56px; }
  .pt-wrap { max-width: 1080px; margin: 0 auto; padding: 0 22px; }
  .pt-kicker { text-align: center; font-size: 12px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #f87171; margin: 0 0 12px; }
  .pt-h2 { text-align: center; font-size: clamp(28px, 3.6vw, 38px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.08; margin: 0 0 28px; color: #fff; }
  .pt-toggle { display: flex; width: max-content; max-width: 100%; margin: 0 auto; padding: 4px; gap: 4px; border-radius: 12px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); }
  .pt-toggle-btn { font-family: inherit; font-size: 15px; font-weight: 700; color: rgba(255,255,255,0.6); background: none; border: none; border-radius: 9px; padding: 12px 28px; min-height: 44px; cursor: pointer; transition: background .15s, color .15s; }
  .pt-toggle-btn span { font-size: 12px; font-weight: 600; margin-left: 6px; color: rgba(255,255,255,0.4); }
  .pt-toggle-btn.is-on { background: #fff; color: #0a0a0a; }
  .pt-toggle-btn.is-on span { color: #6b7280; }
  .pt-plus { text-align: center; font-size: 14px; color: rgba(255,255,255,0.55); margin: 16px 0 0; }
  .pt-plus button { font: inherit; font-weight: 700; color: #f87171; background: none; border: none; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }

  .pt-flow { position: relative; padding-top: 48px; }
  .pt-trace { position: absolute; left: 0; top: 0; pointer-events: none; overflow: visible; z-index: 0; }
  .pt-trace-base { fill: none; stroke: rgba(255,255,255,0.1); stroke-width: 2; }
  .pt-trace-lit { fill: none; stroke: #dc2626; stroke-width: 2; stroke-linecap: round; }
  .pt-pad { fill: #0a0a0a; stroke: rgba(255,255,255,0.22); stroke-width: 1.5; transition: fill .2s, stroke .2s; }
  .pt-pad.is-lit { fill: #dc2626; stroke: #dc2626; }
  .pt-tip { fill: #fff; stroke: #dc2626; stroke-width: 2; }

  .pt-sec { position: relative; z-index: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 72px; align-items: center; padding: 48px 0; }
  .pt-sec-flip .pt-copy { order: 2; }
  .pt-sec-flip .pt-shot { order: 1; }
  .pt-copy { min-width: 0; }
  .pt-tab { font-size: 12px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: rgba(255,255,255,0.45); margin: 0 0 12px; }
  .pt-tab span { color: #f87171; margin-right: 6px; }
  .pt-title { font-size: clamp(22px, 2.8vw, 30px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.12; margin: 0 0 12px; color: #fff; }
  .pt-body { font-size: 16px; line-height: 1.55; color: rgba(255,255,255,0.72); margin: 0; }

  .pt-shot { justify-self: center; width: 100%; max-width: 380px; padding: 8px; border-radius: 18px; background: #11151c; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 24px 60px rgba(0,0,0,0.5); }
  .pt-shot img { display: block; width: 100%; height: auto; border-radius: 12px; }
  .pt-shot-empty { aspect-ratio: 4 / 5; border-radius: 12px; border: 1.5px dashed rgba(255,255,255,0.18); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; font-size: 13px; color: rgba(255,255,255,0.4); }
  .pt-shot-empty span { font-size: 16px; font-weight: 700; color: rgba(255,255,255,0.7); }

  .pt-end { position: relative; z-index: 1; display: flex; justify-content: center; padding: 28px 0 8px; }
  .pt-more-row { position: relative; z-index: 1; display: flex; justify-content: center; padding-top: 24px; }
  .pt-more { min-height: 44px; padding: 10px 20px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.25); background: transparent; color: #fff; font-family: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
  .pt-more:hover { border-color: #fff; }
  .pt-cta { display: inline-flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 700; color: #fff; background: #dc2626; padding: 16px 32px; border-radius: 10px; text-decoration: none; transition: background .15s, transform .15s; }
  .pt-cta:hover { background: #b91c1c; transform: translateY(-1px); }

  @media (max-width: 860px) {
    .pt { padding: 56px 0 40px; }
    .pt-more-row { justify-content: flex-start; }
    .pt-flow { padding-left: 32px; padding-top: 32px; }
    .pt-sec { grid-template-columns: 1fr; gap: 28px; padding: 32px 0; }
    .pt-sec-flip .pt-copy, .pt-sec-flip .pt-shot { order: 0; }
    .pt-shot { max-width: 340px; }
    .pt-toggle-btn { padding: 12px 20px; }
    .pt-end { justify-content: flex-start; }
  }
`;
