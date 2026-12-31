import React, { useState } from 'react';
import { Info, X } from 'lucide-react';
import { compareVariants } from '../../utils/variantCompare';
import { COMPARE_COPY } from './liveCopy';

// Variant comparison on Live (owner, 2026-12-31: a seller's viewers ask what the lowest variant
// does not have). One screen for both stage looks: two variants of the model on screen (lowest and
// highest to start), their price and monthly, the gap, and what the dearer one gets. What may be
// claimed is decided in utils/variantCompare.js; the money comes from LivePresenter (quoteFor), so
// it matches the Cars screen. Mount with key={car.id}: the picks belong to one model.
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');
const sign = (n) => (n < 0 ? '−' : '+');

export default function LiveCompare({ lang, light, title, variants, quoteFor, years, depositText, onClose, className = '' }) {
  const s = COMPARE_COPY[lang] || COMPARE_COPY.en;
  const byPrice = [...variants].sort((a, b) => Number(a.price) - Number(b.price));
  const [picks, setPicks] = useState([null, null]); // model_id per column; null = lowest / highest
  const [note, setNote] = useState(false);
  const ids = [
    byPrice.some((v) => v.model_id === picks[0]) ? picks[0] : byPrice[0]?.model_id,
    byPrice.some((v) => v.model_id === picks[1]) ? picks[1] : byPrice[byPrice.length - 1]?.model_id,
  ];
  const c = compareVariants(byPrice, ids[0], ids[1]);
  // The cheaper pick is always the left column.
  const cols = c ? [c.low, c.high] : ids.map((id) => byPrice.find((v) => v.model_id === id));
  const q = cols.map((v) => (v ? quoteFor(v) : null));
  // A placeholder price (specs.price_status) is not one to quote a gap from.
  const priced = c && !c.low.specs?.price_status && !c.high.specs?.price_status;
  const gap = priced ? q[1].net - q[0].net : null;
  const mGap = priced && q[0].monthly != null && q[1].monthly != null ? q[1].monthly - q[0].monthly : null;
  const pick = (col, id) => {
    // Picking the other column's variant swaps the two, so a comparison never empties.
    const next = [...cols.map((v) => v?.model_id)];
    if (next[1 - col] === id) next[1 - col] = next[col];
    next[col] = id;
    setPicks(next);
  };
  const rows = c ? [
    ...c.rows.map((r) => ({ ...r, label: s.row[r.key] })),
    ...c.differs.map((r) => ({ ...r, label: s.row[r.key] })),
  ] : [];

  return (
    <div className={`lvc${light ? ' lvc-light' : ''}${className ? ` ${className}` : ''}`}>
      <style>{CSS}</style>
      <div className="lvc-head">
        <div><small>{s.title}</small><h2>{title}</h2></div>
        {onClose && <button type="button" className="lvc-x" onClick={onClose} aria-label={s.close}><X size={18} /></button>}
      </div>
      <div className="lvc-cols">
        {cols.map((v, col) => (
          <div className={`lvc-col${col ? ' top' : ''}`} key={col}>
            <select value={v?.model_id || ''} onChange={(e) => pick(col, byPrice.find((x) => String(x.model_id) === e.target.value)?.model_id)} aria-label={s.pick(col + 1)}>
              {byPrice.map((x) => <option key={x.model_id} value={x.model_id}>{x.variant}</option>)}
            </select>
            {q[col] && (<>
              <b>RM {fmt(q[col].net)}</b>
              {q[col].rebate > 0 && <span>{s.afterRebate(fmt(q[col].rebate))}</span>}
              {q[col].monthly != null && <span className="mo">RM {fmt(q[col].monthly)}<small>{s.perMonth}</small></span>}
            </>)}
          </div>
        ))}
      </div>
      {gap != null && (
        <p className="lvc-gap">
          <span>{s.gap}</span>
          <b>{sign(gap)} RM {fmt(Math.abs(gap))}</b>
          {mGap != null && <b>{sign(mGap)} RM {fmt(Math.abs(mGap))}<small>{s.perMonth}</small></b>}
        </p>
      )}
      {mGap != null && <p className="lvc-basis">{s.basis(years, depositText)}</p>}
      {c && rows.length > 0 && (
        <table>
          <tbody>
            {rows.map((r) => <tr key={r.key}><th scope="row">{r.label}</th><td>{r.low}</td><td>{r.high}</td></tr>)}
          </tbody>
        </table>
      )}
      {c && c.adds.length > 0 && (<>
        <h3>{s.adds(c.high.variant)}</h3>
        <ul>{c.adds.map((a) => <li key={a}>{a}</li>)}</ul>
      </>)}
      {c && !c.hasEquipment && <p className="lvc-none">{s.noList}</p>}
      {c && c.hasEquipment && !c.adds.length && !rows.length && <p className="lvc-none">{s.noDiff}</p>}
      <div className="lvc-src">
        <button type="button" aria-expanded={note} aria-label={s.sourceLabel} onClick={() => setNote((v) => !v)}><Info size={13} /></button>
        {note && <p>{s.source}</p>}
      </div>
    </div>
  );
}

// White (or ink) boxes with borders; the seller's colour only on borders and the gap figures.
const CSS = `
.lvc { --bg: #0b0e16; --ink: #fff; --mute: #aab0be; --line: rgba(255,255,255,.14); display: flex; flex-direction: column; gap: 9px; color: var(--ink); background: var(--bg); text-align: left; }
.lvc-light { --bg: #fff; --ink: #0f1115; --mute: #4b5160; --line: rgba(15,17,21,.14); }
.lvc-full { position: absolute; inset: 0; z-index: 5; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 12px 12px calc(16px + env(safe-area-inset-bottom)); }
.lvc-full > * { width: 100%; max-width: 720px; margin-left: auto; margin-right: auto; }
.lvc-full.lvc-light { background: #fff; } .lvc-full { background: #0b0e16; }
.lvc h2, .lvc h3, .lvc p { margin: 0; }
.lvc-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.lvc-head small { display: block; font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--mute); }
.lvc-head h2 { font-size: 24px; font-weight: 800; line-height: 1.15; color: var(--ink); }
.lvc .lvc-x { flex: none; width: 34px; height: 34px; display: grid; place-items: center; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--ink); cursor: pointer; }
.lvc-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.lvc-col { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 8px; border: 1.5px solid var(--line); border-radius: 10px; }
.lvc-col.top { border-color: var(--lp-a); }
.lvc-col select { width: 100%; min-width: 0; height: 34px; margin-bottom: 2px; padding: 0 6px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--ink); font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; }
.lvc-col b { font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.lvc-col span { font-size: 11px; font-weight: 600; color: var(--mute); }
.lvc-col span.mo { font-size: 15px; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
.lvc-col small, .lvc-gap small { font-size: .68em; font-weight: 600; color: var(--mute); margin-left: 2px; }
.lvc-gap { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 2px 14px; }
.lvc-gap span { font-size: 12px; font-weight: 700; color: var(--mute); text-transform: uppercase; letter-spacing: .08em; }
.lvc-gap b { font-size: 22px; font-weight: 900; color: var(--lp-a); font-variant-numeric: tabular-nums; }
.lvc:not(.lvc-light) .lvc-gap b { color: var(--ink); }
.lvc-basis { font-size: 11px; color: var(--mute); text-align: center; }
.lvc.lvc table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 13px; margin: 0; }
.lvc.lvc th, .lvc.lvc td { padding: 6px 4px; border: 0; border-top: 1px solid var(--line); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.lvc.lvc th { width: 26%; font-size: 11px; font-weight: 700; color: var(--mute); letter-spacing: 0; text-transform: none; }
.lvc.lvc td { font-weight: 700; font-size: 13px; }
.lvc h3 { font-size: 14px; font-weight: 800; padding-top: 4px; border-top: 2px solid var(--lp-a); }
.lvc ul { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; margin: 0; padding: 0; list-style: none; }
.lvc.lvc ul li { display: block; position: relative; border-radius: 0; padding: 0 0 0 13px; font-size: 12.5px; font-weight: 600; line-height: 1.3; background: none; color: var(--ink); }
.lvc.lvc ul li::before { content: '+'; position: absolute; left: 0; color: var(--lp-a); font-weight: 900; }
.lvc-none { font-size: 12px; color: var(--mute); }
.lvc-src { display: flex; align-items: flex-start; gap: 8px; }
.lvc .lvc-src button { flex: none; width: 24px; height: 24px; display: grid; place-items: center; border: 1px solid var(--line); border-radius: 50%; background: var(--bg); color: var(--mute); cursor: pointer; }
.lvc-src p { font-size: 11px; line-height: 1.4; color: var(--mute); }
@media (min-width: 700px) { .lvc-full ul { grid-template-columns: 1fr 1fr 1fr; } }
`;
