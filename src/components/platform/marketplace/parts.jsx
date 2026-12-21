// MKT-OVERVIEW (2026-12-21): the small building blocks of Console > Marketplace > Overview.
//
// Look (owner, 21 Dec: "make it dark theme just as the console"): the console's dark surface
// with the dealer dashboard's discipline (docs/DASHBOARD_DESIGN.md): solid dark cards, 1px
// hairline border, uppercase 10px labels, tabular figures, signed deltas, Bebas Neue headline
// figures like the rest of the console. Owner rules: no tint anywhere (no coloured or see-through
// fills; colour only on a border, a bar or as text), no pill shapes, no badges.
//
// Motion: one CSS keyframe for sections rising in, one for bars growing, a JS count-up for
// headline figures. All of it is off when the phone or computer asks for less motion.
// No animation library: the Console must stay fast.
import React, { useEffect, useRef, useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

export const UP = "#4ade80";     // rising figure (text)
export const DOWN = "#f87171";   // falling figure (text)
export const RED = "#dc2626";    // brand red: borders, bars, the one accent per panel
export const MUTED = "#6b7280";
export const SUB = "#9ca3af";
export const INK = "#f1f5f9";
export const LINE = "#23232d";   // card border (solid, not see-through)
export const ROW = "#1a1a22";    // row rule, bar track
export const HEAD = "#14141b";   // table header band, row hover
export const CARD = "#101016";   // card surface, a step above the console's #0a0a0f
export const FIELD = "#0c0c12";  // inputs

export const LABEL = { fontSize: 10, letterSpacing: ".08em", textTransform: "uppercase", color: MUTED, fontWeight: 600 };
export const NUM = { fontVariantNumeric: "tabular-nums" };

export const fmt = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString("en-MY") : "—";
};
export const pct = (a, b) => (b > 0 ? `${((a / b) * 100).toFixed(1)}%` : "—");

// Same contract as MarketDemandTab: Infinity = growth from zero (NEW), null = nothing to say.
export function chg(cur, prev) {
  if (!prev && !cur) return null;
  if (!prev) return Infinity;
  return ((cur - prev) / prev) * 100;
}

export function timeAgo(iso) {
  if (!iso) return "never";
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso)) / 1000));
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const prefersLessMotion = () =>
  typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Counts a figure up from 0 over 0.7 s the first time it shows, then follows changes.
export function useCountUp(target) {
  const [v, setV] = useState(prefersLessMotion() ? target : 0);
  const from = useRef(0);
  useEffect(() => {
    const end = Number(target) || 0;
    if (prefersLessMotion()) { setV(end); from.current = end; return; }
    const start = from.current;
    const t0 = performance.now();
    let raf;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 700);
      const e = 1 - Math.pow(1 - k, 3);
      setV(Math.round(start + (end - start) * e));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = end;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

// bad = a number where more is worse ("found no car"): the colours flip, the sign does not.
export function Delta({ value, small = true, bad = false }) {
  const size = small ? 11 : 12;
  if (value === null || value === undefined) return <span style={{ color: MUTED, fontSize: size }}>—</span>;
  if (value === Infinity) return <span style={{ color: bad ? DOWN : UP, fontWeight: 600, fontSize: size, letterSpacing: ".04em" }}>NEW</span>;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span style={{ color: up !== bad ? UP : DOWN, fontWeight: 600, fontSize: size, display: "inline-flex", alignItems: "center", gap: 3, ...NUM }}>
      <Icon size={size} strokeWidth={2.5} />{up ? "+" : ""}{value.toFixed(1)}%
    </span>
  );
}

// One number, its window, and its change. "A tile states one number."
export function Tile({ label, value, prev, sub, bad, series, accent, i = 0 }) {
  const shown = useCountUp(value);
  return (
    <div className="mo-rise mo-tile" style={{ "--d": `${i * 60}ms`, background: CARD, border: `1px solid ${LINE}`, borderTop: `2px solid ${accent || LINE}`, borderRadius: 10, padding: "12px 14px", minWidth: 0, overflow: "hidden" }}>
      <div style={{ ...LABEL, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</div>
      <div style={{ fontSize: 34, color: INK, lineHeight: 0.95, marginTop: 6, fontFamily: "'Bebas Neue',sans-serif", letterSpacing: "0.04em", ...NUM }}>{fmt(shown)}</div>
      {/* MKT-OVERVIEW fix (owner, 21 Dec): the trend line sat beside the figure at a fixed 84px and
          spilled out of the card on phones. It now sits under the figure at the card's own width. */}
      {series && series.length > 1 && <div style={{ marginTop: 8 }}><Spark series={series} /></div>}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
        {prev !== undefined && <Delta value={chg(value, prev)} bad={bad} />}
        {prev !== undefined && <span style={{ fontSize: 10, color: MUTED }}>vs previous</span>}
        {sub && <span style={{ fontSize: 11, color: SUB }}>{sub}</span>}
      </div>
    </div>
  );
}

// Small trend line under a tile's figure. Fills the card's width and never draws outside it:
// the SVG stretches (viewBox + preserveAspectRatio none, line width kept by vector-effect) and
// the end dot is a plain round span INSIDE the box, so it stays round at any width.
// Colour is direction, the dot marks today.
export function Spark({ series, h = 26 }) {
  const w = 100;
  const max = Math.max(...series), min = Math.min(...series), span = max - min || 1;
  const step = w / (series.length - 1);
  const y = (v) => h - 4 - ((v - min) / span) * (h - 8);
  const pts = series.map((v, k) => `${(k * step).toFixed(2)},${y(v).toFixed(1)}`).join(" ");
  const stroke = series[series.length - 1] >= series[0] ? UP : DOWN;
  const last = y(series[series.length - 1]);
  return (
    <div className="mo-rise" style={{ "--d": "300ms", position: "relative", width: "100%", height: h, paddingRight: 3, boxSizing: "border-box" }} aria-hidden="true">
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" style={{ display: "block", overflow: "hidden" }}>
        {/* No draw-in here: a dash animation on a stretched line can stop short of the end. */}
        <polyline points={pts} fill="none" stroke={stroke} strokeWidth="1.5"
          strokeLinejoin="round" strokeLinecap="round" opacity="0.9" vectorEffect="non-scaling-stroke" />
      </svg>
      <span style={{ position: "absolute", right: 0, top: Math.max(0, Math.min(h - 5, last - 2.5)), width: 5, height: 5, borderRadius: "50%", background: stroke }} />
    </div>
  );
}

// A white card with a heading. `tone` colours only the border (owner: no tint).
export function Panel({ title, note, right, children, i = 0, tone, style }) {
  return (
    <section className="mo-rise" style={{ "--d": `${i * 70}ms`, background: CARD, border: `1px solid ${tone || LINE}`, borderRadius: 10, padding: "14px 16px", minWidth: 0, ...style }}>
      {(title || right) && (
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...LABEL, letterSpacing: ".07em" }}>{title}</div>
            {note && <div style={{ fontSize: 11, color: MUTED, marginTop: 2 }}>{note}</div>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

// A labelled bar: full-width grey track, a filled span that grows in.
export function Bar({ label, value, max, right, color = "#cbd5e1", i = 0 }) {
  const w = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, color: SUB, marginBottom: 4 }}>
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
        <span style={{ ...NUM, color: INK, whiteSpace: "nowrap" }}>{right ?? fmt(value)}</span>
      </div>
      <div style={{ height: 6, background: ROW, borderRadius: 3, overflow: "hidden" }}>
        <i className="mo-grow" style={{ "--d": `${120 + i * 50}ms`, display: "block", height: "100%", width: "100%", background: color, borderRadius: 3, transform: `scaleX(${w})`, transformOrigin: "left" }} />
      </div>
    </div>
  );
}

// Visitors per day: a hand-drawn line that draws itself in. No fill under the line (no tint).
export function DayLine({ days, h = 120 }) {
  const w = 600;
  const vals = days.map((d) => Number(d.visitors) || 0);
  if (vals.length < 2) return <div style={{ height: h }} />;
  const max = Math.max(1, ...vals);
  const step = w / (vals.length - 1);
  const y = (v) => h - 8 - (v / max) * (h - 20);
  const pts = vals.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const last = vals[vals.length - 1];
  const fmtDay = (iso) => new Date(iso).toLocaleDateString("en-MY", { day: "numeric", month: "short" });
  return (
    <div style={{ position: "relative", paddingRight: 4, overflow: "hidden" }}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" aria-hidden="true" style={{ display: "block", overflow: "hidden" }}>
        <line x1="0" x2={w} y1={y(max)} y2={y(max)} stroke={ROW} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1="0" x2={w} y1={h - 8} y2={h - 8} stroke={LINE} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <polyline className="mo-draw" points={pts} fill="none" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"
          vectorEffect="non-scaling-stroke" pathLength="1" />
      </svg>
      {/* The dot sits outside the stretched SVG so it stays round at any width. */}
      <span className="mo-rise mo-pulse" style={{ "--d": "1100ms", position: "absolute", right: 0, top: Math.max(0, y(last) - 3), width: 6, height: 6, borderRadius: "50%", background: RED }} />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: MUTED, marginTop: 4, ...NUM }}>
        <span>{fmtDay(days[0].day)}</span>
        <span>busiest day {fmt(max)}</span>
        <span>{fmtDay(days[days.length - 1].day)}</span>
      </div>
    </div>
  );
}

// A dense, sortable table. Numbers right, text left, header sticky, scrolls in its own box.
export function Table({ cols, rows, empty = "Nothing in this period.", initialSort, maxHeight = 420, onRow }) {
  const [sort, setSort] = useState(initialSort || null);
  const sorted = sort ? [...rows].sort((a, b) => {
    const x = a[sort], y = b[sort];
    if (typeof x === "number" || typeof y === "number") return (Number(y) || 0) - (Number(x) || 0);
    return String(x ?? "").localeCompare(String(y ?? ""));
  }) : rows;
  const th = { ...LABEL, letterSpacing: ".07em", background: HEAD, position: "sticky", top: 0, zIndex: 1, padding: "7px 10px", borderBottom: `1px solid ${LINE}`, whiteSpace: "nowrap", cursor: "pointer", userSelect: "none" };
  const td = { padding: "7px 10px", fontSize: 13, color: INK, borderBottom: `1px solid ${ROW}`, whiteSpace: "nowrap", ...NUM };
  return (
    <div style={{ overflowX: "auto", maxHeight, overflowY: "auto", border: `1px solid ${LINE}`, borderRadius: 8 }}>
      <table style={{ width: "100%", minWidth: 560, borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key} onClick={() => c.sort !== false && setSort(c.key)}
                style={{ ...th, textAlign: c.num ? "right" : "left", color: sort === c.key ? INK : MUTED }}>
                {c.label}{sort === c.key ? " ▾" : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr><td colSpan={cols.length} style={{ ...td, color: MUTED, whiteSpace: "normal" }}>{empty}</td></tr>
          ) : sorted.map((r, ri) => (
            <tr key={r._key ?? ri} onClick={onRow ? () => onRow(r) : undefined} style={{ cursor: onRow ? "pointer" : undefined }} className={onRow ? "mo-row" : undefined}>
              {cols.map((c) => (
                <td key={c.key} style={{ ...td, textAlign: c.num ? "right" : "left", color: c.muted ? MUTED : INK, maxWidth: c.max || undefined, overflow: c.max ? "hidden" : undefined, textOverflow: c.max ? "ellipsis" : undefined }}>
                  {c.render ? c.render(r) : c.num ? fmt(r[c.key]) : (r[c.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Plain button: white fill, border carries the colour. Square-ish corners (no pill).
export function Btn({ children, onClick, href, tone = "plain", disabled, title }) {
  const color = tone === "red" ? DOWN : tone === "green" ? UP : INK;
  const border = tone === "plain" ? "#33333f" : tone === "red" ? RED : color;
  const style = { display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, padding: "6px 11px", borderRadius: 7, background: "transparent", color, border: `1px solid ${border}`, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.55 : 1, textDecoration: "none", fontFamily: "inherit", whiteSpace: "nowrap" };
  if (href) return <a className="mo-btn" href={href} target="_blank" rel="noopener noreferrer" style={style} title={title}>{children}</a>;
  return <button type="button" className="mo-btn" onClick={onClick} disabled={disabled} style={style} title={title}>{children}</button>;
}

export const MOTION_CSS = `
  .mo-wrap { color: ${INK}; }
  .mo-rise { animation: moRise .55s cubic-bezier(.2,.7,.2,1) both; animation-delay: var(--d, 0ms); }
  @keyframes moRise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  .mo-grow { animation: moGrow .9s cubic-bezier(.2,.7,.2,1) both; animation-delay: var(--d, 0ms); }
  @keyframes moGrow { from { transform: scaleX(0); } }
  .mo-draw { stroke-dasharray: 1; stroke-dashoffset: 0; animation: moDraw 1.1s cubic-bezier(.4,0,.2,1) both .15s; }
  @keyframes moDraw { from { stroke-dashoffset: 1; } }
  .mo-btn { transition: border-color .15s, color .15s, transform .1s; }
  .mo-btn:hover:not(:disabled) { border-color: ${INK}; }
  .mo-tile { transition: border-color .2s, transform .2s; }
  .mo-tile:hover { border-color: #33333f; transform: translateY(-1px); }
  .mo-pulse::after { content: ""; position: absolute; inset: -2px; border-radius: 50%; border: 1px solid ${RED}; animation: moPulse 1.8s ease-out infinite; }
  @keyframes moPulse { from { transform: scale(.6); opacity: .9; } to { transform: scale(1.4); opacity: 0; } }
  .mo-btn:active:not(:disabled) { transform: translateY(1px); }
  .mo-row { transition: background-color .12s; }
  .mo-row:hover td { background: ${HEAD}; }
  .mo-open { animation: moRise .35s cubic-bezier(.2,.7,.2,1) both; }
  .mo-seg button { transition: color .15s, border-color .15s; }
  @media (prefers-reduced-motion: reduce) {
    .mo-rise, .mo-grow, .mo-draw, .mo-open, .mo-pulse::after { animation: none !important; }
    .mo-tile:hover { transform: none; }
  }
`;
