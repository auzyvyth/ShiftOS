import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, List, X } from 'lucide-react';
import { STUDIO_COPY } from './liveCopy.js';
import { GiftPicker } from './liveGifts.js';
// CLASSIC-DESK (owner, 2026-12-31: "follow the Drevo look layout with this design"): the Classic
// look's layout on a computer. A viewer card on the left (what the camera reads) and the seller's
// controller on the right, in Classic's own colours and chips.
// LAYOUT ONLY. It works out no money figure and keeps no setting: every figure, node and handler
// comes from LivePresenter.jsx (the ONE caller), so phone and computer can never quote differently.
// The only state here is which pop-up is open.
// CONNECTS TO: LivePresenter.jsx (`desk`, the stage size and the shared blocks it passes in) ·
// liveCopy.js (STUDIO_COPY, the box names shared with Drevo Live) · liveGifts.jsx (GiftPicker).
// The board is drawn CD_H high and cdWidth() wide, then zoomed to the window by the presenter, which
// also puts CD_CSS (below) on the page: it styles this board and the computer's end-of-Live report.
export const CD_H = 700;
export const cdWidth = (w, h) => Math.round(Math.max(1240, Math.min(1600, (w / h) * CD_H)));
export default function ClassicDesk(p) {
    const s = STUDIO_COPY[p.lang] || STUDIO_COPY.en;
    // null | 'work' (the full working) | 'ins' | 'rate' | 'reb' | 'gift' (one controller box).
    const [pop, setPop] = useState(null);
    const popRef = useRef(null);
    // Leave the field before the pop-up goes, so its on-blur checks (big rebate, flat rate) still run.
    const close = () => {
        const at = document.activeElement;
        if (at && popRef.current?.contains(at))
            at.blur();
        setPop(null);
    };
    useEffect(() => { setPop(null); }, [p.n, p.mode]);
    // Esc closes the pop-up only. Without this the presenter's own Esc would ask to end the Live.
    useEffect(() => {
        if (!pop)
            return undefined;
        const onKey = (e) => { if (e.key === 'Escape') {
            e.stopPropagation();
            close();
        } };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [pop]);
    const closeX = (onClick) => (_jsx("button", { type: "button", className: "cd-x", onClick: onClick, "aria-label": s.close, children: _jsx(X, { size: 18 }) }));
    const enterCloses = (e) => { if (e.key === 'Enter') {
        e.preventDefault();
        close();
    } };
    const selectAll = (e) => e.target.select();
    const { fin, rebate, gift } = p;
    const isCars = p.mode === 'cars';
    const isDocs = p.mode === 'docs';
    const box = (key, label, value) => (_jsxs("button", { type: "button", className: "cd-fig", "aria-haspopup": "dialog", "aria-expanded": pop === key, onClick: () => (pop === key ? close() : setPop(key)), children: [_jsx("small", { children: label }), _jsx("b", { children: value })] }, key));
    const popBody = pop === 'ins' && fin.ins ? (_jsxs("label", { className: "cd-in", children: [_jsx("span", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", autoFocus: true, onFocus: selectAll, onKeyDown: enterCloses, placeholder: fin.ins.placeholder, "aria-label": s.insH, value: fin.ins.text, onChange: (e) => fin.ins.onChange(e.target.value) })] })) : pop === 'rate' && fin.rate ? (_jsxs(_Fragment, { children: [_jsxs("label", { className: "cd-in", children: [_jsx("input", { type: "text", inputMode: "decimal", autoFocus: true, onFocus: selectAll, onKeyDown: enterCloses, placeholder: fin.rate.placeholder, "aria-label": s.rateH, value: fin.rate.text, onChange: (e) => fin.rate.onChange(e.target.value), onBlur: fin.rate.onBlur }), _jsx("span", { children: "%" })] }), _jsx("div", { className: "lp-chips lp-chips2 lp-ink", role: "group", "aria-label": s.rateH, children: [['eir', 'EIR'], ['flat', fin.rate.flat]].map(([k, l]) => (_jsx("button", { type: "button", className: "lp-chip", "aria-pressed": fin.rate.basis === k, onClick: () => fin.rate.setBasis(k), children: l }, k))) }), fin.rate.warn && _jsx("p", { className: "cd-warn", children: fin.rate.warn })] })) : pop === 'reb' && rebate ? (_jsxs("label", { className: "cd-in", children: [_jsx("span", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", autoFocus: true, placeholder: "0", "aria-label": s.rebatePromo, value: rebate.text, onKeyDown: enterCloses, onFocus: (e) => { e.target.select(); rebate.onFocus(); }, onChange: (e) => rebate.onChange(e.target.value), onBlur: rebate.onBlur })] })) : pop === 'gift' && gift ? (_jsx(GiftPicker, { look: "classic", keys: gift.keys, onToggle: gift.onToggle, onAll: gift.onAll, lang: p.lang, t: p.t, other: gift.other, onOther: gift.onOther })) : null;
    const popTitle = { ins: s.insH, rate: s.rateH, reb: s.rebatePromo, gift: s.fig.gift }[pop];
    return (_jsxs("div", { className: "cd lc", children: [_jsxs("section", { className: `cd-card cd-${p.mode}`, children: [isCars ? (_jsxs(_Fragment, { children: [_jsxs("header", { className: "cd-head", children: [p.head, _jsx("span", { className: "cd-brand", "aria-hidden": "true", children: "Drevo" })] }), _jsxs("div", { className: "cd-left", children: [p.answer, p.cap, p.side, _jsx("div", { className: "cd-pick", children: p.pick })] }), _jsxs("div", { className: "cd-right", children: [p.photo, p.gifts, p.offer] }), _jsx("div", { className: "cd-tens", children: p.tens }), _jsxs("div", { className: "cd-money", children: [p.money.map(([label, value, accent]) => (_jsxs("span", { children: [label, _jsx("b", { className: accent ? 'cd-acc' : undefined, children: value })] }, label))), _jsx("button", { type: "button", className: "cd-i", "aria-label": p.workLabel, "aria-expanded": pop === 'work', onClick: () => setPop((v) => (v === 'work' ? null : 'work')), children: _jsx(Info, { size: 14 }) })] }), _jsxs("footer", { className: "cd-foot", children: [p.cta, _jsxs("div", { className: "cd-bank", children: [p.salary, p.bank] })] }), pop === 'work' && (_jsxs(_Fragment, { children: [_jsx("div", { className: "cd-popbg", onPointerDown: close }), _jsxs("div", { ref: popRef, className: "cd-pop cd-workpop", role: "dialog", "aria-label": p.workLabel, children: [_jsxs("div", { className: "cd-poph", children: [_jsx("b", { children: p.workLabel }), closeX(close)] }), p.working] })] })), p.note && _jsxs("div", { className: "cd-pop cd-notepop", role: "dialog", children: [closeX(p.onCloseNote), p.note] })] })) : isDocs ? p.docs : p.budget, p.typed && _jsx("div", { className: "cd-typed", "aria-live": "polite", children: p.typed })] }), _jsxs("aside", { className: "cd-panel", children: [_jsxs("div", { className: "cd-tabs", children: [p.seg, p.look] }), _jsx("div", { className: "cd-tools", children: p.tools }), isCars ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "cd-car", children: [p.canNext && (_jsxs("button", { type: "button", className: "cd-step", onClick: p.onPrev, "aria-label": `#${p.prevN}`, children: [_jsx(ChevronLeft, { size: 18 }), "#", p.prevN] })), _jsxs("button", { type: "button", className: "cd-name", onClick: p.onList || undefined, disabled: !p.onList, "aria-label": p.onList ? p.t.jumpTitle : undefined, children: [_jsxs("span", { children: [_jsxs("b", { children: ["#", p.n, " ", p.name] }), p.sub && _jsx("small", { children: p.sub })] }), p.onList && _jsx(List, { size: 18 })] }), p.canNext && (_jsxs("button", { type: "button", className: "cd-step cd-next", onClick: p.onNext, "aria-label": `#${p.nextN}`, children: [_jsx(ChevronRight, { size: 18 }), "#", p.nextN] }))] }), p.acts, p.deposit, p.ncd, _jsxs("div", { className: "cd-figs", children: [fin.ins && box('ins', p.insLabel, p.insNow), fin.rate && box('rate', p.rateLabel, p.rateNow), rebate && box('reb', p.t.rebate, rebate.shown), gift && box('gift', s.fig.gift, s.fig.picked(gift.count))] }), p.warn, p.compare && _jsx("button", { type: "button", className: "cd-cmp", onClick: p.compare.open, children: p.compare.label }), popBody && (_jsxs(_Fragment, { children: [_jsx("div", { className: "cd-popbg", onPointerDown: close }), _jsxs("div", { ref: popRef, className: "cd-pop cd-figpop", role: "dialog", "aria-label": popTitle, children: [_jsxs("div", { className: "cd-poph", children: [_jsx("b", { children: pop === 'gift' ? '' : popTitle }), closeX(close)] }), popBody] })] }))] })) : isDocs ? p.docsControls : p.budgetControls] })] }));
}
// Every rule starts at .lp.lp-cl.lp-cd so it sits above the Classic look's own desktop rules and
// never reaches the phone layout or Drevo Live. Colours are Classic's variables (--c-*, --lp-*).
export const CD_CSS = `
.lp.lp-cl.lp-cd { display: flex; flex-direction: column; justify-content: center; background: #111216; }
.lp.lp-cl-light.lp-cd { background: #D5D7DD; }
.lp.lp-cl.lp-cd .lp-stage { flex: none; }
.lp.lp-cl.lp-cd .lp-stage:has(> .cd) { background: transparent; }
.lp.lp-cl.lp-cd .cd { flex: 1; min-height: 0; display: flex; gap: 8px; padding: 8px; }
.lp.lp-cl.lp-cd .cd-card, .lp.lp-cl.lp-cd .cd-panel { position: relative; min-width: 0; min-height: 0; border-radius: 18px; background: linear-gradient(180deg, var(--c-bg1), var(--c-bg2)); }
.lp.lp-cl.lp-cd .cd-card { flex: 1; overflow: hidden; background: radial-gradient(60% 55% at 66% 34%, rgba(var(--lp-rgb), var(--c-glow)), rgba(var(--lp-rgb), 0) 72%), linear-gradient(180deg, var(--c-bg1), var(--c-bg2)); }
.lp.lp-cl.lp-cd .cd-panel { flex: 0 0 340px; display: flex; flex-direction: column; gap: 10px; padding: 14px; border: 1px solid var(--c-pline); }

/* Car screen: head / left | right / tenures / money / foot. */
.lp.lp-cl.lp-cd .cd-card.cd-cars { display: grid; padding: 14px 18px 12px; column-gap: 16px; row-gap: 8px;
  grid-template-columns: 330px minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto auto auto;
  grid-template-areas: "head head" "left right" "tens tens" "money money" "foot foot"; }
.lp.lp-cl.lp-cd .cd-head { grid-area: head; display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; min-width: 0; }
.lp.lp-cl.lp-cd .cd-head .lc-head { justify-content: flex-start; gap: 14px; }
.lp.lp-cl.lp-cd .cd-head .lc-tt { display: block; min-width: 0; }
.lp.lp-cl.lp-cd .cd-head .lc-name { font-size: 34px; }
.lp.lp-cl.lp-cd .cd-head .lc-spec { margin-top: 3px; font-size: 15px; gap: 8px; }
.lp.lp-cl.lp-cd .cd-head .lc-i svg { width: 17px; height: 17px; }
.lp.lp-cl.lp-cd .cd-brand { flex: none; font-size: 24px; font-weight: 800; letter-spacing: .04em; color: var(--lp-a); }
.lp.lp-cl.lp-cd .cd-left { grid-area: left; display: flex; flex-direction: column; gap: 10px; min-width: 0; min-height: 0; }
.lp.lp-cl.lp-cd .cd-left .lc-ans-n { flex: none; align-items: flex-start; text-align: left; }
.lp.lp-cl.lp-cd .cd-left .lc-lbl { font-size: 18px; }
.lp.lp-cl.lp-cd .cd-left .lc-for { font-size: 20px; font-weight: 600; }
.lp.lp-cl.lp-cd .cd-left .lc-big { flex-wrap: nowrap; justify-content: flex-start; margin: 4px 0 6px; font-size: min(122px, calc(100cqi / (.56 * var(--n, 5) + 1.25))); }
.lp.lp-cl.lp-cd .cd-left .lc-msg { font-size: 22px; }
.lp.lp-cl.lp-cd .cd-left .lc-note { margin: 0; font-size: 13px; }
.lp.lp-cl.lp-cd .cd-left .lc-side { flex: 0 1 auto; flex-direction: row; align-items: flex-start; justify-content: flex-start; gap: 16px; min-height: 0; }
.lp.lp-cl.lp-cd .cd-left .lc-side > :not(.lc-who) { width: 132px; flex: none; }
.lp.lp-cl.lp-cd .cd-left .lc-side > .lc-who { order: 2; flex: 1; align-self: center; }
.lp.lp-cl.lp-cd .cd-pick { margin-top: auto; }
.lp.lp-cl.lp-cd .cd-pick .lc-pick { justify-content: flex-start; }
.lp.lp-cl.lp-cd .cd-pick .lc-vars { justify-content: flex-start; }
.lp.lp-cl.lp-cd .cd-pick .lc-pal { justify-content: flex-start; }
.lp.lp-cl.lp-cd .cd-pick .lc-pal-name { flex-basis: 100%; text-align: left; margin: 0; }
.lp.lp-cl.lp-cd .cd-right { grid-area: right; display: flex; flex-direction: column; gap: 8px; min-width: 0; min-height: 0; }
.lp.lp-cl.lp-cd .cd-right .lc-photo { flex: 1 1 0; min-height: 0; aspect-ratio: auto; }
.lp.lp-cl.lp-cd .cd-right .xg-classic { align-self: flex-end; max-width: 100%; }
.lp.lp-cl.lp-cd .cd-right .lc-offer { margin: 0; text-align: right; font-size: 15px; }
.lp.lp-cl.lp-cd .cd-tens { grid-area: tens; min-width: 0; }
.lp.lp-cl.lp-cd .cd-tens .lc-tens { gap: 10px; }
.lp.lp-cl.lp-cd .cd-tens .lc-ten { min-height: 80px; border-radius: 14px; align-items: center; justify-content: center; }
.lp.lp-cl.lp-cd .cd-tens .lc-ten span { font-size: 15px; }
.lp.lp-cl.lp-cd .cd-tens .lc-ten b { font-size: 30px; }
.lp.lp-cl.lp-cd .cd-money { grid-area: money; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 38px; padding: 4px 14px; border-radius: 12px; background: var(--c-panel); border: 1px solid var(--c-pline); color: var(--c-mute); font-size: 15px; }
.lp.lp-cl.lp-cd .cd-money b { margin-left: 8px; color: var(--c-ink); font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.lp.lp-cl.lp-cd .cd-money b.cd-acc { color: var(--lp-a); }
.lp.lp-cl.lp-cd .cd-money .cd-i { margin-left: auto; }
.lp.lp-cl.lp-cd .cd-i { display: grid; place-items: center; flex: none; width: 28px; height: 28px; padding: 0; border: none; background: none; color: var(--c-ink); cursor: pointer; }
.lp.lp-cl.lp-cd .cd-i svg { width: 20px; height: 20px; }
.lp.lp-cl.lp-cd .cd-foot { grid-area: foot; display: flex; align-items: center; justify-content: space-between; gap: 16px; min-width: 0; min-height: 26px; }
.lp.lp-cl.lp-cd .cd-foot .lc-cta { justify-content: flex-start; margin: 0; }
.lp.lp-cl.lp-cd .cd-foot .lc-cta b { font-size: 17px; }
.lp.lp-cl.lp-cd .cd-foot .lc-cta span { font-size: 13px; }
.lp.lp-cl.lp-cd .cd-bank { display: flex; align-items: center; justify-content: flex-end; gap: 12px; min-width: 0; }
.lp.lp-cl.lp-cd .cd-bank p { margin: 0; }
.lp.lp-cl.lp-cd .cd-bank .lc-sal { justify-content: flex-end; gap: 6px; font-size: 15px; }
.lp.lp-cl.lp-cd .cd-bank .lc-bank { font-size: 13px; }

/* Controller. */
.lp.lp-cl.lp-cd .cd-tabs { display: flex; gap: 8px; align-items: stretch; }
.lp.lp-cl.lp-cd .cd-tabs > .lp-seg { flex: 1; display: flex; gap: 3px; padding: 3px; border-radius: 12px; background: var(--c-well); border: 1px solid var(--c-chipline); }
.lp.lp-cl.lp-cd .cd-tabs > .lp-seg button { flex: 1 1 auto; height: 34px; padding: 0 6px; border: none; border-radius: 9px; background: none; color: var(--c-mute); font-size: 13px; font-weight: 700; }
.lp.lp-cl.lp-cd .cd-tabs > .lp-seg button[aria-pressed="true"] { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); color: var(--c-ink); box-shadow: var(--c-chipsh); }
.lp.lp-cl.lp-cd .cd-tabs > .lp-count { flex: 1; align-self: center; }
.lp.lp-cl.lp-cd .cd-tabs > .lp-look { flex: none; height: auto; font-size: 12px; }
.lp.lp-cl.lp-cd .cd-tools { display: flex; justify-content: space-between; gap: 4px; }
.lp.lp-cl.lp-cd .cd-tools .lp-iconbtn { width: 40px; height: 38px; }
.lp.lp-cl.lp-cd .cd-car { display: flex; gap: 6px; }
.lp.lp-cl.lp-cd .cd-step, .lp.lp-cl.lp-cd .cd-name, .lp.lp-cl.lp-cd .cd-act, .lp.lp-cl.lp-cd .cd-fig, .lp.lp-cl.lp-cd .cd-cmp {
  border-radius: 10px; border: 1px solid var(--c-chipline); background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); box-shadow: var(--c-chipsh); color: var(--c-ink); font-family: inherit; font-weight: 700; cursor: pointer; }
.lp.lp-cl.lp-cd .cd-step { flex: 0 0 56px; height: 58px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 12px; }
.lp.lp-cl.lp-cd .cd-step.cd-next { background: linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,0) 60%), var(--lp-a); border-color: transparent; color: #fff; box-shadow: 0 4px 14px rgba(var(--lp-rgb), .45); }
.lp.lp-cl.lp-cd .cd-name { flex: 1; min-width: 0; height: 58px; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 10px; text-align: left; }
.lp.lp-cl.lp-cd .cd-name:disabled { cursor: default; }
.lp.lp-cl.lp-cd .cd-name > span { display: flex; flex-direction: column; min-width: 0; }
.lp.lp-cl.lp-cd .cd-name b { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lp.lp-cl.lp-cd .cd-name small { font-size: 12px; font-weight: 500; color: var(--c-mute); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lp.lp-cl.lp-cd .cd-name svg { flex: none; }
.lp.lp-cl.lp-cd .cd-acts { display: flex; gap: 6px; }
.lp.lp-cl.lp-cd .cd-act { flex: 1; min-width: 0; height: 42px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; }
/* The deposit and NCD rows: the Classic row, with its name on a line above the chips. */
.lp.lp-cl.lp-cd .cd-panel .lc-row { grid-auto-flow: row; gap: 5px; }
.lp.lp-cl.lp-cd .cd-panel .lc-dep { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.lp.lp-cl.lp-cd .cd-panel .lc-ncd { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.lp.lp-cl.lp-cd .cd-panel .lc-tag { grid-column: 1 / -1; justify-content: flex-start; min-height: 0; background: none; color: var(--c-mute); font-size: 13px; }
.lp.lp-cl.lp-cd .cd-panel .lc-row .lp-chip { min-height: 42px; font-size: 14px; padding: 0 2px; }
.lp.lp-cl.lp-cd .cd-figs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.lp.lp-cl.lp-cd .cd-fig { min-width: 0; height: 62px; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 2px; padding: 0 12px; text-align: left; }
.lp.lp-cl.lp-cd .cd-fig small { font-size: 12px; font-weight: 500; color: var(--c-mute); white-space: nowrap; }
.lp.lp-cl.lp-cd .cd-fig b { font-size: 18px; text-decoration: underline; text-decoration-color: var(--lp-a); text-decoration-thickness: 1.5px; text-underline-offset: 4px; font-variant-numeric: tabular-nums; }
.lp.lp-cl.lp-cd .cd-fig[aria-expanded="true"] { border: 1.5px solid var(--lp-a); }
.lp.lp-cl.lp-cd .cd-panel .lp-warn { margin: 0; font-size: 12px; }
.lp.lp-cl.lp-cd .cd-cmp { flex: none; margin-top: auto; height: 46px; border: 1.5px solid var(--lp-a); font-size: 15px; }

/* Pop-ups: the full working over the card, one box over the controller. */
.lp.lp-cl.lp-cd .cd-popbg { position: absolute; inset: 0; z-index: 4; border-radius: 18px; }
.lp.lp-cl.lp-cd .cd-pop { position: absolute; z-index: 5; max-height: calc(100% - 24px); overflow-y: auto; border-radius: 14px; background: var(--c-bg1); border: 1px solid var(--c-rule); box-shadow: 0 18px 40px rgba(0,0,0,.4); padding: 14px; color: var(--c-ink); }
.lp.lp-cl.lp-cd .cd-figpop { left: 12px; right: 12px; bottom: 12px; display: flex; flex-direction: column; gap: 10px; }
.lp.lp-cl.lp-cd .cd-workpop { left: 250px; bottom: 76px; width: 480px; }
.lp.lp-cl.lp-cd .cd-workpop .lc-brk { padding: 6px 14px; }
.lp.lp-cl.lp-cd .cd-workpop .lc-brk td { padding: 5px 0; }
.lp.lp-cl.lp-cd .cd-notepop { right: 18px; bottom: 46px; width: 420px; display: flex; flex-direction: column; gap: 8px; }
.lp.lp-cl.lp-cd .cd-notepop .lc-note { font-size: 14px; }
.lp.lp-cl.lp-cd .cd-notepop .cd-x { align-self: flex-end; }
.lp.lp-cl.lp-cd .cd-poph { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
.lp.lp-cl.lp-cd .cd-poph b { font-size: 17px; }
.lp.lp-cl.lp-cd .cd-x { flex: none; display: grid; place-items: center; width: 34px; height: 34px; border: none; border-radius: 9px; background: var(--lp-a); color: #fff; cursor: pointer; }
.lp.lp-cl.lp-cd .cd-in { display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 12px; border-radius: 10px; border: 1.5px solid var(--lp-a); background: var(--c-well); font-weight: 700; }
.lp.lp-cl.lp-cd .cd-in input { flex: 1; min-width: 0; border: none; outline: none; background: none; color: var(--c-ink); font-family: inherit; font-size: 22px; font-weight: 700; }
.lp.lp-cl.lp-cd .cd-warn { margin: 0; font-size: 13px; }
.lp.lp-cl.lp-cd .cd-typed { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); z-index: 6; padding: 10px 18px; border-radius: 12px; background: var(--c-bg1); border: 1.5px solid var(--lp-a); color: var(--c-ink); font-size: 18px; font-weight: 700; white-space: nowrap; }

/* Budget: the answer big on the card, the car list under it, the inputs in the controller. */
.lp.lp-cl.lp-cd .cd-card.cd-budget, .lp.lp-cl.lp-cd .cd-card.cd-docs { display: flex; flex-direction: column; padding: 14px 18px 8px; gap: 6px; }
.lp.lp-cl.lp-cd .cd-budget .cd-head .lc-lbl { margin: 0; font-size: 18px; }
.lp.lp-cl.lp-cd .cd-big { margin: 0; display: flex; align-items: baseline; gap: 8px; color: var(--c-ink); font-size: 84px; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.lp.lp-cl.lp-cd .cd-big .lp-rm { font-size: 28px; font-weight: 700; color: var(--lp-a); }
.lp.lp-cl.lp-cd .cd-big small { font-size: 18px; font-weight: 500; color: var(--c-mute); }
.lp.lp-cl.lp-cd .cd-head-r { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; min-width: 0; }
.lp.lp-cl.lp-cd .cd-head-r .lp-cta { margin: 0; padding: 8px 14px; border: 1.5px solid var(--lp-a); border-radius: 10px; background: transparent; color: var(--c-ink); font-size: 15px; letter-spacing: 0; text-transform: none; text-align: right; }
.lp.lp-cl.lp-cd .cd-card .lp-work { font-size: 16px; }
.lp.lp-cl.lp-cd .cd-card .lp-body { flex: 1; min-height: 0; padding: 0; }
.lp.lp-cl.lp-cd .cd-card .lp-res { border-top: 1px solid var(--c-rule); }
.lp.lp-cl.lp-cd .cd-panel .lp-bkind, .lp.lp-cl.lp-cd .cd-panel .lp-bview { display: flex; gap: 3px; padding: 3px; border-radius: 12px; background: var(--c-well); }
.lp.lp-cl.lp-cd .cd-panel .lp-bkind .lp-chip, .lp.lp-cl.lp-cd .cd-panel .lp-bview .lp-chip { flex: 1; min-height: 38px; }
.lp.lp-cl.lp-cd .cd-panel .lp-chips .lp-chip { min-height: 40px; font-size: 14px; }
.lp.lp-cl.lp-cd .cd-panel .lp-lbl { display: block; margin: 0 0 4px; color: var(--c-mute); font-size: 13px; text-transform: none; letter-spacing: 0; }
.lp.lp-cl.lp-cd .cd-panel .lp-money { height: 56px; flex: none; background: var(--c-panel); border: 1.5px solid var(--c-pline); border-radius: 12px; padding: 0 12px; }
.lp.lp-cl.lp-cd .cd-panel .lp-money span { font-size: 18px; }
.lp.lp-cl.lp-cd .cd-panel .lp-money input { font-size: 30px; color: var(--c-ink); background: transparent; }
.lp.lp-cl.lp-cd .cd-panel .lp-money-sm { height: 62px; flex-direction: column; justify-content: center; }
.lp.lp-cl.lp-cd .cd-panel .lp-money-sm input { font-size: 22px; }
.lp.lp-cl.lp-cd .cd-panel .lp-money-sm small { font-size: 12px; color: var(--c-mute); }
.lp.lp-cl.lp-cd .cd-panel .lp-bsetline { font-size: 14px; background: var(--c-panel); border: 1px solid var(--c-pline); color: var(--c-ink); }

/* The car list: the same sheet as a phone, set at the right over the controller. */
.lp.lp-cl.lp-cd .lp-pickwrap { align-items: stretch; justify-content: flex-end; }
.lp.lp-cl.lp-cd .lp-picksheet { width: 356px; max-height: none; margin: 8px; border-radius: 18px; }

/* End of Live: four figures in a row, the cards two side by side. */
.lp.lp-cl.lp-cd .lp-report { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: max-content; align-content: start; gap: 14px; padding: 14px 26px 18px; }
.lp.lp-cl.lp-cd .lp-report > .lp-rep-h, .lp.lp-cl.lp-cd .lp-report > .lp-tiles, .lp.lp-cl.lp-cd .lp-report > .lp-saved, .lp.lp-cl.lp-cd .lp-report > .lp-note { grid-column: 1 / -1; }
.lp.lp-cl.lp-cd .lp-rep-h { display: flex; align-items: center; gap: 16px; }
.lp.lp-cl.lp-cd .lp-report h2 { font-size: 64px; }
.lp.lp-cl.lp-cd .lp-rep-i { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: none; background: none; color: var(--c-ink); cursor: pointer; }
.lp.lp-cl.lp-cd .lp-rep-i svg { width: 26px; height: 26px; }
.lp.lp-cl.lp-cd .lp-tiles { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.lp.lp-cl.lp-cd .lp-report .lp-tiles .lp-tile { padding: 18px 22px; }
.lp.lp-cl.lp-cd .lp-report .lp-tiles .lp-tile b { font-size: 56px; }
.lp.lp-cl.lp-cd .lp-report .lp-tiles .lp-tile span { font-size: 16px; }
.lp.lp-cl.lp-cd .lp-report .lp-tile span { font-size: 15px; }
.lp.lp-cl.lp-cd .lp-report > .lp-next { grid-column: 1 / -1; justify-self: end; width: 180px; height: 52px; font-size: 18px; }

/* Documents. */
.lp.lp-cl.lp-cd .cd-docs .lp-docs { padding: 0; }
.lp.lp-cl.lp-cd .cd-docs .lp-docs ol li { min-height: 62px; font-size: 21px; }
.lp.lp-cl.lp-cd .cd-docs .lp-privacy { font-size: 18px; }
.lp.lp-cl.lp-cd .cd-panel > .lp-chips .lp-chip { min-height: 46px; }
`;
