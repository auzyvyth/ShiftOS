import React, { useEffect } from 'react';
import { Wallet, X } from 'lucide-react';
import { STUDIO_COPY } from './liveCopy';
import { depositForBudget } from '../../utils/liveMaths';

// LIVE-DEPOSIT-FOR (owner, 2027-01-02): a viewer says "I want RM500 a month, how much deposit?".
// The seller taps Monthly budget on the car, types the figure, and reads the deposit for each loan
// length; tapping a line puts that deposit and length on the car.
// One pop-up for both looks (Classic and Drevo Live), phone and computer. The seller's answer is
// read by the camera, so it is drawn large and takes the computer screen's zoom (`zoom`).
// It keeps no figure and works out no loan itself: price, insurance and rate come from
// LivePresenter.jsx, and the sum is utils/liveMaths.depositForBudget (tested in tests/liveMaths.test.mjs).
// CONNECTS TO: LivePresenter.jsx (the only caller; the button sits in carPhoto and, for Drevo Live,
// LiveStudio.jsx) · liveCopy.js (depFor* words).

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');

export default function LiveDepositFor({ t, lang, light, zoom, title, value, onValue, net, ins, tenures, rateFor, onPick, onClose }) {
  const s = STUDIO_COPY[lang] || STUDIO_COPY.en;
  const budget = Number(value) || 0;
  const rows = budget > 0 ? depositForBudget({ net, ins, budget, tenures, rateFor }) : [];
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div className={`lbd${light ? ' lbd-light' : ''} keep-alpha`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <style>{CSS}</style>
      <div className="lbd-box" role="dialog" aria-modal="true" aria-label={t.depForBtn} style={zoom ? { zoom } : undefined}>
        <div className="lbd-head">
          <div>
            <h2>{t.depForBtn}</h2>
            <p>{title}</p>
          </div>
          <button type="button" className="lbd-x" onClick={onClose} aria-label={s.close}><X size={20} /></button>
        </div>
        <label className="lbd-ask">
          <span>{t.depForAsk}</span>
          <span className="lbd-in">
            <s>RM</s>
            <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" autoFocus placeholder="500"
              value={value} onFocus={(e) => e.target.select()}
              onChange={(e) => onValue(e.target.value.replace(/\D/g, '').slice(0, 5))}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
          </span>
        </label>
        {rows.length ? (
          <>
            <div className="lbd-rows">
              {rows.map((r) => (
                <button key={r.years} type="button" className="lbd-row" onClick={() => onPick(r.years, r.deposit)}>
                  <span className="lbd-y">{s.years(r.years)}</span>
                  <span className="lbd-d">
                    {r.full ? <b className="lbd-low">{t.depForLow}</b>
                      : r.deposit === 0 ? <b>{t.depForNone}</b>
                        : <><small>{t.deposit}</small><b>RM {fmt(r.deposit)}</b></>}
                  </span>
                  <span className="lbd-m"><b>RM {fmt(r.monthly)}</b><small>{s.perMonth}</small></span>
                </button>
              ))}
            </div>
            <p className="lbd-note">{t.depForTap} {t.bankDecides}.</p>
          </>
        ) : <p className="lbd-note">{t.depForEmpty}</p>}
      </div>
    </div>
  );
}

export function DepositForButton({ t, className, onClick }) {
  return (
    <button type="button" className={className} onClick={onClick} aria-haspopup="dialog">
      <Wallet size={14} />{t.depForBtn}
    </button>
  );
}

const CSS = `
.lbd { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; padding: 16px; overflow-y: auto; background: rgba(0,0,0,.6); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); font-family: var(--xd-font-body, Outfit, system-ui, sans-serif); --bg: #12151d; --ink: #fff; --mute: #a9afbd; --line: rgba(255,255,255,.14); --well: #1c212c; }
.lbd.lbd-light { background: rgba(15,17,21,.35); --bg: #fff; --ink: #0f1115; --mute: #4b5160; --line: rgba(15,17,21,.14); --well: #f1f2f6; }
.lbd *, .lbd *::before, .lbd *::after { box-sizing: border-box; }
.lbd-box { width: 100%; max-width: 420px; margin: auto; padding: 16px; border-radius: 20px; background: var(--bg); color: var(--ink); border: 1px solid var(--line); box-shadow: 0 24px 60px rgba(0,0,0,.45); }
.lbd-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.lbd h2 { margin: 0; font-size: 20px; font-weight: 800; color: var(--ink); line-height: 1.2; }
.lbd-head p { margin: 2px 0 0; font-size: 13px; font-weight: 600; color: var(--mute); }
.lbd .lbd-x { flex: none; width: 40px; height: 40px; border: 0; border-radius: 12px; background: #dc2626; color: #fff; display: grid; place-items: center; cursor: pointer; }
.lbd-ask { display: block; margin-top: 12px; }
.lbd-ask > span:first-child { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 700; color: var(--mute); }
.lbd-in { display: flex; align-items: center; gap: 8px; height: 60px; padding: 0 14px; border-radius: 14px; background: var(--well); border: 2px solid var(--lp-a, #dc2626); }
.lbd-in s { text-decoration: none; font-size: 18px; font-weight: 800; color: var(--mute); }
.lbd .lbd-in input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: var(--ink); font-size: 30px; font-weight: 800; font-family: inherit; font-variant-numeric: tabular-nums; }
.lbd-rows { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.lbd .lbd-row { display: grid; grid-template-columns: 68px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; min-height: 62px; padding: 8px 12px; border-radius: 14px; border: 1px solid var(--line); background: var(--well); color: var(--ink); font-family: inherit; text-align: left; cursor: pointer; }
.lbd .lbd-row:hover, .lbd .lbd-row:focus-visible { border-color: var(--lp-a, #dc2626); }
.lbd .lbd-row:active { transform: scale(.98); }
.lbd-y { font-size: 13px; font-weight: 800; color: var(--mute); }
.lbd-d, .lbd-m { display: flex; flex-direction: column; min-width: 0; }
.lbd-d small, .lbd-m small { font-size: 11px; font-weight: 700; color: var(--mute); }
.lbd-d b { font-size: 24px; font-weight: 800; line-height: 1.15; font-variant-numeric: tabular-nums; }
.lbd-d .lbd-low { font-size: 14px; }
.lbd-m { align-items: flex-end; }
.lbd-m b { font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }
.lbd-note { margin: 10px 2px 0; font-size: 12px; font-weight: 600; color: var(--mute); line-height: 1.4; }
/* Phone: sit high so the keyboard does not cover the answers. */
@media (max-width: 700px) { .lbd { align-items: flex-start; } .lbd-box { margin: 12px auto auto; } }
`;
