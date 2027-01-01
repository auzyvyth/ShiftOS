// USAGE-PAGE: the building blocks and the look of Console > Usage. Light and dark, no tint, no pill
// shapes, no badges; colour only on borders, text and bars; long words sit behind the "i" circle.
import React, { useState } from "react";
import InfoHint from "../../ui/InfoHint";
import { change } from "../../../utils/usageRules";

export function Delta({ cur, prev }) {
  const d = change(cur, prev);
  if (d === null) return <span className="us-d us-flat">—</span>;
  if (!d) return <span className="us-d us-flat">0%</span>;
  const up = d > 0;
  return (
    <span className={`us-d ${up ? "us-up" : "us-down"}`}>
      <svg viewBox="0 0 10 10" aria-hidden="true"><path d={up ? "M5 1l4.5 7h-9z" : "M5 9L.5 2h9z"} /></svg>
      {up ? "+" : ""}{d}%
    </span>
  );
}

export const num = (n) => Number(n || 0).toLocaleString("en-MY");

export function Panel({ title, hint, dark, className = "", children }) {
  return (
    <section className={`us-panel ${className}`}>
      <h2>{title}{hint && <InfoHint text={hint} light={!dark} />}</h2>
      {children}
    </section>
  );
}

// [{ label, cur, prev, of, hint, noChange }]
export function Tiles({ items, dark }) {
  return (
    <div className="us-tiles">
      {items.map((t) => (
        <div key={t.label} className="us-tile">
          <div className="us-label">{t.label}{t.hint && <InfoHint text={t.hint} light={!dark} />}</div>
          <div className="us-fig">{t.cur === null || t.cur === undefined ? "—" : num(t.cur)}{t.of !== undefined && <small>of {num(t.of)}</small>}</div>
          {!t.noChange && <><Delta cur={t.cur} prev={t.prev} /> <span className="us-vs">vs before</span></>}
        </div>
      ))}
    </div>
  );
}

// Every row of the list, busiest first. A long list shows the first `first` and a "Show all" button.
export function Rows({ title, hint, dark, rows, first = 12, noChange }) {
  const [all, setAll] = useState(false);
  const sorted = [...rows].sort((a, b) => b.cur - a.cur);
  const shown = all ? sorted : sorted.slice(0, first);
  const max = Math.max(1, ...rows.map((r) => r.cur));
  return (
    <Panel title={title} hint={hint} dark={dark}>
      {shown.map((r) => (
        <div key={r.key} className="us-row">
          <span className="us-name" title={r.name}>{r.name}</span>
          <span className="us-track"><span style={{ width: `${(r.cur / max) * 100}%` }} /></span>
          <span className="us-n">{num(r.cur)}</span>
          {noChange ? <span /> : <Delta cur={r.cur} prev={r.prev} />}
        </div>
      ))}
      {rows.length > first && (
        <button type="button" className="us-btn us-more" onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </Panel>
  );
}

// Things that fell or that almost nobody uses, each with one thing to try.
export function NeedsWork({ items, dark }) {
  const [open, setOpen] = useState(null);
  if (!items.length) return null;
  return (
    <Panel title="Needs work" dark={dark} className="us-fix"
      hint="Shows here when something fell 20% or more from at least 5 the period before, or about 1 in 10 sellers or fewer use it.">
      {items.map((x) => (
        <div key={x.key} className="us-item">
          <div className="us-itemhead">
            <span>{x.why === "fell" ? <>{x.name} <Delta cur={x.cur} prev={x.prev} /></> : `${x.name}: ${num(x.cur)} of ${num(x.of)}`}</span>
            <button type="button" className="us-btn" aria-expanded={open === x.key} onClick={() => setOpen(open === x.key ? null : x.key)}>
              {open === x.key ? "Close" : "How to improve"}
            </button>
          </div>
          {open === x.key && <p className="us-tip">{x.tip}</p>}
        </div>
      ))}
    </Panel>
  );
}

export function Seg({ value, onChange, options, label }) {
  return (
    <div className="us-seg" role="group" aria-label={label}>
      {options.map(([k, name]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{name}</button>
      ))}
    </div>
  );
}

export const USAGE_CSS = `
.us-wrap{--us-bg:#0a0a0f;--us-card:#101016;--us-line:#23232d;--us-row:#1a1a22;--us-ink:#f1f5f9;--us-sub:#cbd5e1;--us-muted:#8b93a1;--us-up:#4ade80;--us-down:#f87171;--us-red:#dc2626;--us-bar:#cbd5e1;
  background:var(--us-bg);color:var(--us-ink);color-scheme:dark;font-size:13px;border-radius:10px}
.us-wrap[data-theme="light"]{--us-bg:#ffffff;--us-card:#ffffff;--us-line:#d9dbe1;--us-row:#eceef2;--us-ink:#111827;--us-sub:#374151;--us-muted:#6b7280;--us-up:#047857;--us-down:#b91c1c;--us-bar:#475569;color-scheme:light;padding:16px}
.us-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.us-top>div{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.us-btn{font:inherit;font-size:12px;font-weight:600;color:var(--us-ink);background:var(--us-card);border:1px solid var(--us-line);border-radius:7px;padding:6px 11px;cursor:pointer}
.us-btn:hover{border-color:var(--us-ink)}
.us-more{margin-top:8px}
.us-seg{display:inline-flex;border:1px solid var(--us-line);border-radius:8px;overflow:hidden}
.us-seg button{font:inherit;font-size:12px;font-weight:600;color:var(--us-muted);background:var(--us-card);border:0;border-bottom:2px solid transparent;padding:6px 12px;cursor:pointer}
.us-seg button+button{border-left:1px solid var(--us-line)}
.us-seg button[aria-pressed="true"]{color:var(--us-ink);border-bottom-color:var(--us-red)}
.us-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px}
.us-tile,.us-panel{background:var(--us-card);border:1px solid var(--us-line);border-radius:10px;min-width:0}
.us-tile{padding:12px 14px}
.us-label{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--us-muted);font-weight:600}
.us-fig{font-family:'Bebas Neue',sans-serif;font-size:36px;line-height:1;margin:6px 0 4px;letter-spacing:.03em;font-variant-numeric:tabular-nums}
.us-fig small{font-family:system-ui,sans-serif;font-size:12px;color:var(--us-muted);letter-spacing:0;margin-left:5px}
.us-vs{font-size:10.5px;color:var(--us-muted)}
.us-panel{padding:13px 16px;margin-bottom:12px}
.us-panel h2{margin:0 0 8px;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--us-muted);display:flex;align-items:center;gap:2px}
.us-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:0 12px;align-items:start}
.us-d{display:inline-flex;align-items:center;justify-content:flex-end;gap:3px;font-weight:700;font-size:11.5px;font-variant-numeric:tabular-nums;white-space:nowrap}
.us-d svg{width:10px;height:10px;fill:currentColor}
.us-up{color:var(--us-up)} .us-down{color:var(--us-down)} .us-flat{color:var(--us-muted)}
.us-row{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) 44px 58px;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--us-row)}
.us-row:last-of-type{border-bottom:0}
.us-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.us-track{height:6px;background:var(--us-row);border-radius:3px;overflow:hidden}
.us-track span{display:block;height:100%;background:var(--us-bar);border-radius:3px}
.us-n{text-align:right;font-weight:700;font-variant-numeric:tabular-nums}
.us-fix{border-color:var(--us-red)}
.us-item{border-bottom:1px solid var(--us-row);padding:8px 0}
.us-item:last-child{border-bottom:0}
.us-itemhead{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.us-tip{margin:8px 0 0;color:var(--us-sub);line-height:1.5}
.us-hero{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr));gap:8px}
.us-spot{border:1px solid var(--us-line);border-radius:8px;padding:9px 11px;min-width:0}
.us-spot b{display:block;font-size:12.5px}
.us-spot .us-fig{font-size:28px;margin:4px 0 2px}
.us-main{border-color:var(--us-red)}
@media (max-width:760px){.us-row{grid-template-columns:minmax(0,1fr) 40px 58px}.us-track{display:none}}
`;
