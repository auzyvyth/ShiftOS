import React, { useState } from 'react';
import { Info, Moon, Sun, X } from 'lucide-react';
import { COMPARE_COPY } from './liveCopy';

// Variant comparison on Live (owner, 2026-12-31, from their approved mockup): every variant of the
// model side by side, in words only, laid out like the marketplace compare page. Only what differs
// shows first; the rest sits behind one button. Two tabs: features, and engine (battery on EVs).
// One screen for both Live looks, following the Live's own white / dark switch.
// What may be claimed comes from utils/variantCompare.js (buildSheet); the money comes from
// LivePresenter (quoteFor), so it matches the Cars screen. Mount with key={car.id}.
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');
const ENGINE_GROUPS = ['Engine', 'Battery'];

export default function LiveCompare({ lang, light, title, sheet, quoteFor, years, depositText, onClose, onTheme, className = '' }) {
  const s = COMPARE_COPY[lang] || COMPARE_COPY.en;
  const ms = lang === 'ms';
  const [tab, setTab] = useState(0);
  const [showSame, setShowSame] = useState(false);
  const [note, setNote] = useState(false);
  const { cols, rows, missing, year, kind, listed, checked, electric } = sheet;
  const q = cols.map((c) => quoteFor(c));
  const n = cols.length;
  const first = cols[0];
  const last = cols[n - 1];
  const gap = q[n - 1].net - q[0].net;
  const mGap = q[0].monthly != null && q[n - 1].monthly != null ? q[n - 1].monthly - q[0].monthly : null;
  // A brand with figures only may fill one tab: then no tabs, everything in one list.
  const engineRows = rows.filter((r) => ENGINE_GROUPS.includes(r.group));
  const otherRows = rows.filter((r) => !ENGINE_GROUPS.includes(r.group));
  const tabbed = engineRows.length > 0 && otherRows.length > 0;
  const inTab = !tabbed ? rows : tab === 1 ? engineRows : otherRows;
  const diff = inTab.filter((r) => r.differs);
  const same = inTab.filter((r) => !r.differs);
  const text = (v) => (typeof v === 'object' ? (ms ? v.ms : v.en) : v);
  const cell = (v, i, row) => {
    if (v === true) return <div className="lvc-v yes" key={i} role="img" aria-label={s.has}>✓</div>;
    if (v === false) return <div className="lvc-v no" key={i} role="img" aria-label={s.hasNot}>✕</div>;
    // Saved spec lists only (never a cross): the list does not mention it.
    if (v === null) return <div className="lvc-v no" key={i} role="img" aria-label={s.notListed}>—</div>;
    // Green = not what the cheapest variant has.
    const better = row.differs && JSON.stringify(v) !== JSON.stringify(row.values[0]);
    return <div className={`lvc-v${better ? ' up' : ''}`} key={i}>{text(v)}</div>;
  };
  const line = (r) => (
    <div className="lvc-row lvc-grid" key={r.en}>
      <div className="lvc-lbl">{ms ? r.ms : r.en}</div>
      {r.values.map((v, i) => cell(v, i, r))}
    </div>
  );
  // Differing rows under their group heading, in the order the brochure lists them.
  const groups = [...new Set(diff.map((r) => r.group))];
  const unconfirmed = cols.filter((c) => !c.confirmed).map((c) => c.name);

  return (
    <div className={`lvc${light ? ' lvc-light' : ''}${n > 4 ? ' lvc-many' : ''}${className ? ` ${className}` : ''}`} style={{ '--lvc-n': n }}>
      <style>{CSS}</style>
      <div className="lvc-head">
        <h2>{title}</h2>
        {onTheme && <button type="button" className="lvc-ib" onClick={onTheme} aria-label={light ? s.toDark : s.toLight}>{light ? <Moon size={17} /> : <Sun size={17} />}</button>}
        {onClose && <button type="button" className="lvc-ib" onClick={onClose} aria-label={s.close}><X size={18} /></button>}
      </div>
      <div className="lvc-cols lvc-grid">
        {cols.map((c, i) => (
          <div className="lvc-col" key={c.id}>
            <strong>{c.name}</strong>
            <small>RM</small>
            <b>{fmt(q[i].net)}</b>
            {q[i].monthly != null && <span>{fmt(q[i].monthly)}{s.perMonth}</span>}
            {q[i].rebate > 0 && <span>{s.rebate(fmt(q[i].rebate))}</span>}
          </div>
        ))}
      </div>
      <div className="lvc-gap">
        <p>{s.from(first.name, last.name)} <b>{mGap != null ? s.perMonthMore(fmt(mGap)) : s.more(fmt(gap))}</b></p>
        {mGap != null && <small>{s.more(fmt(gap))}</small>}
      </div>
      {tabbed && (
        <div className="lvc-tabs">
          {[s.features, electric ? s.battery : s.engine].map((label, i) => (
            <button type="button" aria-pressed={tab === i} className={tab === i ? 'on' : ''} key={label}
              onClick={() => { setTab(i); setShowSame(false); }}>{label}</button>
          ))}
        </div>
      )}
      {kind === 'specs' && tab === 0 && <p className="lvc-key">{listed ? s.dashKey : s.noList}</p>}
      {groups.map((g) => (
        <React.Fragment key={g}>
          {groups.length > 1 && <h3>{s.group[g]}</h3>}
          {diff.filter((r) => r.group === g).map(line)}
        </React.Fragment>
      ))}
      {!diff.length && same.map(line)}
      {diff.length > 0 && same.length > 0 && (
        <button type="button" className="lvc-more" aria-expanded={showSame} onClick={() => setShowSame((v) => !v)}>
          {showSame ? s.hideSame : s.showSame(same.length)}
        </button>
      )}
      {showSame && diff.length > 0 && (<><h3>{s.sameHead}</h3>{same.map(line)}</>)}
      <div className="lvc-src">
        <button type="button" className="lvc-ib" aria-expanded={note} aria-label={s.sourceLabel} onClick={() => setNote((v) => !v)}><Info size={14} /></button>
        {note && (
          <p>
            {kind === 'specs' ? s.listSource(checked) : s.source(year)}
            {mGap != null && ` ${s.basis(years, depositText)}`}
            {unconfirmed.length > 0 && ` ${s.unconfirmed(unconfirmed.join(', '))}`}
            {missing.length > 0 && ` ${s.missing(missing.join(', '))}`}
          </p>
        )}
      </div>
    </div>
  );
}

// Soft colours on purpose (owner: "soft on the eye, clear on a phone screen"): grey, not black, in
// dark, and the seller's colour is mixed with white there so a strong accent does not glow. Roboto
// at two weights (400, 500), as in the mockup.
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500&display=swap');
.lvc { --bg: #22252d; --ink: #dde0e6; --mute: #a4aab6; --line: rgba(255,255,255,.09); --yes: #97cfa8; --acc: #f0938a; background: var(--bg); color: var(--ink); text-align: left; font-weight: 400; }
.lvc.lvc, .lvc.lvc * { font-family: Roboto, system-ui, sans-serif; letter-spacing: 0; text-transform: none; }
@supports (color: color-mix(in srgb, red 50%, white)) { .lvc { --acc: color-mix(in srgb, var(--lp-a) 55%, #fff); } }
.lvc.lvc-light { --bg: #fff; --ink: #202124; --mute: #5f6368; --line: #e3e4e8; --yes: #137333; --acc: var(--lp-a); }
.lvc-full { position: absolute; inset: 0; z-index: 5; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 0 10px calc(16px + env(safe-area-inset-bottom)); }
.lvc-full > * { width: 100%; max-width: 900px; margin-left: auto; margin-right: auto; }
.lvc h2, .lvc h3, .lvc p { margin: 0; }
.lvc-grid { display: grid; grid-template-columns: repeat(var(--lvc-n), minmax(0, 1fr)); column-gap: 4px; }
.lvc-head { display: flex; align-items: center; gap: 6px; padding-top: 10px; }
.lvc.lvc h2 { flex: 1; min-width: 0; font-size: 22px; font-weight: 500; line-height: 1.2; color: var(--ink); }
.lvc .lvc-ib { flex: none; width: 38px; height: 38px; display: grid; place-items: center; padding: 0; border: 1px solid var(--line); border-radius: 10px; background: none; color: var(--ink); cursor: pointer; }
.lvc-cols { position: sticky; top: 0; z-index: 2; padding: 8px 0; background: var(--bg); border-bottom: 1px solid var(--line); }
.lvc-col { display: flex; flex-direction: column; align-items: center; min-width: 0; text-align: center; overflow-wrap: anywhere; }
.lvc-col strong { font-size: 14px; font-weight: 500; line-height: 1.3; }
.lvc.lvc .lvc-col small { margin-top: 3px; font-size: 11px; font-weight: 400; color: var(--mute); }
.lvc-col b { font-size: 15px; font-weight: 500; color: var(--acc); font-variant-numeric: tabular-nums; }
.lvc-col span { font-size: 12px; color: var(--mute); font-variant-numeric: tabular-nums; }
.lvc-gap { padding: 10px 0; text-align: center; border-bottom: 1px solid var(--line); }
.lvc-gap p { font-size: 16px; line-height: 1.4; }
.lvc-gap b { font-weight: 500; color: var(--acc); }
.lvc-gap small { font-size: 13px; color: var(--mute); }
.lvc-tabs { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid var(--line); }
.lvc.lvc .lvc-tabs button { height: 44px; padding: 0; border: 0; border-bottom: 3px solid transparent; border-radius: 0; background: none; color: var(--mute); font-size: 16px; cursor: pointer; }
.lvc.lvc .lvc-tabs button.on { color: var(--ink); font-weight: 500; border-bottom-color: var(--acc); }
.lvc.lvc h3 { padding: 16px 0 6px; font-size: 17px; font-weight: 500; color: var(--ink); border-bottom: 1px solid var(--ink); }
.lvc-row { padding: 10px 0; border-bottom: 1px solid var(--line); row-gap: 4px; }
.lvc-lbl { grid-column: 1 / -1; text-align: center; font-size: 15px; line-height: 1.35; color: var(--mute); }
.lvc-v { display: flex; align-items: center; justify-content: center; min-width: 0; text-align: center; font-size: 16px; line-height: 1.25; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.lvc.lvc .lvc-v.yes { font-size: 21px; font-weight: 500; color: var(--yes); }
.lvc-v.no { font-size: 19px; color: var(--mute); opacity: .85; }
.lvc-v.up { font-weight: 500; color: var(--yes); }
.lvc .lvc-more { align-self: center; width: 100%; max-width: 360px; min-height: 44px; margin-top: 14px; border: 1px solid var(--line); border-radius: 10px; background: none; color: var(--ink); font-size: 15px; cursor: pointer; }
.lvc-full > .lvc-more { display: block; }
.lvc.lvc .lvc-key { padding-top: 8px; font-size: 13px; color: var(--mute); text-align: center; }
.lvc-many .lvc-col strong { font-size: 12px; }
.lvc-many .lvc-col b { font-size: 13px; }
.lvc-many .lvc-col span { font-size: 11px; }
.lvc.lvc.lvc-many .lvc-v:not(.yes):not(.no) { font-size: 13px; }
.lvc-src { display: flex; align-items: flex-start; gap: 10px; padding-top: 12px; }
.lvc .lvc-src button { width: 32px; height: 32px; border-radius: 50%; color: var(--mute); }
.lvc-src p { font-size: 12px; line-height: 1.4; color: var(--mute); }
@media (min-width: 700px) { .lvc-grid { column-gap: 20px; } .lvc-col strong { font-size: 20px; } .lvc-col b { font-size: 22px; } .lvc-col span { font-size: 14px; } .lvc.lvc.lvc-many .lvc-v:not(.yes):not(.no) { font-size: 16px; } }
`;
