import React from 'react';
import { ChevronLeft, ChevronRight, Wallet } from 'lucide-react';
import { STUDIO_COPY } from './liveCopy';
import { depositForBudget } from '../../utils/liveMaths';

// LIVE-DEPOSIT-FOR (owner, 2027-01-02): a viewer says "I want RM500 a month, how much deposit?".
// It is the THIRD calculation on the Budget tab ("Find deposit"), beside Monthly budget and
// Take-home pay. The seller types the monthly figure and reads the deposit for each loan length of
// the car on screen; tapping a line opens that car with that deposit and length already on it.
// It is part of the screen, not a pop-up: a pop-up adds a phone-back history entry, and closing it
// took an Apex seller out of Live (see liveVisit in SalesmanProfilePage.jsx).
// This file draws the car and the answers for both looks (Classic and Drevo Live). Each look draws
// its own input, so it matches the other two calculations. Price, insurance and rate come from
// LivePresenter.jsx, and the sum is utils/liveMaths.depositForBudget (tests/liveMaths.test.mjs).
// CONNECTS TO: LivePresenter.jsx (Classic, and the "Find deposit" button on the car) ·
// LiveStudio.jsx (Drevo Live) · liveCopy.js (depFor* words).

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');

export default function LiveDepositFor({ t, lang, studio, title, amount, loan, net, ins, tenures, rateFor, onPick, onPrev, onNext, prevN, nextN }) {
  const s = STUDIO_COPY[lang] || STUDIO_COPY.en;
  const budget = Number(amount) || 0;
  const rows = loan && budget > 0 ? depositForBudget({ net, ins, budget, tenures, rateFor }) : [];
  return (
    <div className={`lbd ${studio ? 'lbd-ls' : 'lbd-cl'} keep-alpha`}>
      <style>{CSS}</style>
      <div className="lbd-car">
        {onPrev && <button type="button" className="lbd-step" onClick={onPrev} aria-label={`#${prevN}`}><ChevronLeft size={18} /></button>}
        <b>{title}</b>
        {onNext && <button type="button" className="lbd-step" onClick={onNext} aria-label={`#${nextN}`}><ChevronRight size={18} /></button>}
      </div>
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
      ) : <p className="lbd-note lbd-empty">{loan ? t.depForEmpty : t.depForNoLoan}</p>}
    </div>
  );
}

// The shortcut on the car: it opens the Budget tab on this calculation, for the car on screen.
export function DepositForButton({ t, className, onClick }) {
  return (
    <button type="button" className={className} onClick={onClick}>
      <Wallet size={14} />{t.depForBtn}
    </button>
  );
}

const CSS = `
.lbd { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; color: var(--lbd-ink); }
.lbd *, .lbd *::before, .lbd *::after { box-sizing: border-box; }
.lbd-cl { --lbd-ink: var(--c-ink, #0f1115); --lbd-mute: var(--c-mute, #6b7280); --lbd-line: var(--c-chipline, rgba(17,24,39,.08)); --lbd-well: linear-gradient(180deg, var(--c-chip1, #fff), var(--c-chip2, #f8f8fa)); }
.lbd-ls { --lbd-ink: #fff; --lbd-mute: #aab0be; --lbd-line: rgba(255,255,255,.14); --lbd-well: #1a1f2b; }
.ls-light .lbd-ls { --lbd-ink: #0f1115; --lbd-mute: #4b5160; --lbd-line: rgba(15,17,21,.16); --lbd-well: #fff; }
.lbd-car { display: flex; align-items: center; gap: 8px; }
.lbd-car > b { flex: 1; min-width: 0; font-size: 15px; font-weight: 800; line-height: 1.25; text-align: center; overflow-wrap: anywhere; }
.lbd .lbd-step { flex: none; width: 36px; height: 36px; padding: 0; border-radius: 10px; border: 1px solid var(--lbd-line); background: var(--lbd-well); color: var(--lbd-ink); display: grid; place-items: center; cursor: pointer; }
.lbd-rows { display: flex; flex-direction: column; gap: 8px; }
.lbd .lbd-row { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; min-height: 60px; padding: 8px 12px; border-radius: 14px; border: 1px solid var(--lbd-line); background: var(--lbd-well); color: var(--lbd-ink); font-family: inherit; text-align: left; cursor: pointer; }
.lbd .lbd-row:hover, .lbd .lbd-row:focus-visible { border-color: var(--lp-a, #dc2626); }
.lbd-y { font-size: 13px; font-weight: 800; color: var(--lbd-mute); }
.lbd-d, .lbd-m { display: flex; flex-direction: column; min-width: 0; }
.lbd-d small, .lbd-m small { font-size: 11px; font-weight: 700; color: var(--lbd-mute); }
.lbd-d b { font-size: 26px; font-weight: 800; line-height: 1.15; font-variant-numeric: tabular-nums; }
.lbd-d .lbd-low { font-size: 14px; }
.lbd-m { align-items: flex-end; }
.lbd-m b { font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }
.lbd-note { margin: 2px 2px 0; font-size: 12px; font-weight: 600; color: var(--lbd-mute); line-height: 1.4; }
.lbd-empty { font-size: 14px; }
.ls-desk .lbd { max-width: 620px; }
`;
