import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/*
 * LiveQr.jsx: the Live QR on the Live presenter's Cars card (LIVE-QR, owner 2026-12-22), and
 * its scanner pop-up (the owner's pick, design 2 of 5).
 * Shown by: LivePresenter.jsx, in the card's head (right of the comment line and contact bar),
 *   while the top-bar QR button is on (on when a Live starts, LIVE_QR_DEFAULT_ON; the seller can switch it off).
 * Reads / writes: nothing. The QR is drawn on the phone with the `qrcode` library (the same one
 *   WindowSticker.jsx uses). The link and the counting rules live in liveQr.js.
 * The pop-up: red corners pulse around the QR, a red line sweeps over it, "BIP! / BIP BIP!" flashes,
 *   and a white box with an ink border says "IMBAS UNTUK BUTIRAN TAWARAN & REBAT" (EN: "SCAN FOR
 *   OFFER & REBATE DETAILS") when there is an offer or rebate (liveQrHasOffer in liveQr.js),
 *   else "IMBAS SAYA!" / "SCAN ME!". The caller picks the words (scanLabel). After about 4 seconds
 *   (LIVE_QR_SETTLE_MS) it settles still: the corners and the box stay, the line and BIP go.
 *   It plays again every 2 minutes (LIVE_QR_REPLAY_MS) and whenever the card is drawn anew (QR
 *   switched on, or the seller moves to another car: LivePresenter keys the card by car), which
 *   restarts the 2 minutes. No motion at all under "reduce motion".
 * Design rules: white fills, colour on borders only, square corners, no pill, no badge.
 * `card` (LIVE-CLASSIC-2, the Classic stage since 2026-12-24): a white tile in the monthly's panel, the
 *   words under the QR in small type; the corners and line play, then the corners fade out.
 */
import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { liveQrUrl, LIVE_QR_SETTLE_MS, LIVE_QR_REPLAY_MS } from './liveQr.js';
// The animation lengths are written out from LIVE_QR_SETTLE_MS, so the CSS and the JS agree.
const SETTLE_S = LIVE_QR_SETTLE_MS / 1000;
const MOVE_S = SETTLE_S - 0.4; // the line and BIP stop a little before the corners
const CSS = `
  .lq { position: relative; width: clamp(72px, 21cqw, 150px); aspect-ratio: 1; flex-shrink: 0; }
  .lq-box { position: absolute; inset: 0; padding: 5px; background: #fff; border: 1px solid #D1D5DB; border-radius: 3px; }
  .lq-box img { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
  /* The scanner: four red corners just outside the QR, pulsing out and back, then still. */
  .lq-c { position: absolute; width: 26%; height: 26%; border: 0 solid var(--lp-a, #E8341B); pointer-events: none;
    transform: translate(calc(var(--dx) * 3px), calc(var(--dy) * 3px));
    animation: lq-pulse .333s ease-in-out 0s ${Math.round(SETTLE_S * 3)} alternate, lq-pop .4s cubic-bezier(.34,1.56,.64,1) 0s 1 both; }
  .lq-c.lq-tl { left: -4px; top: -4px; border-left-width: 3px; border-top-width: 3px; --dx: -1; --dy: -1; }
  .lq-c.lq-tr { right: -4px; top: -4px; border-right-width: 3px; border-top-width: 3px; --dx: 1; --dy: -1; }
  .lq-c.lq-bl { left: -4px; bottom: -4px; border-left-width: 3px; border-bottom-width: 3px; --dx: -1; --dy: 1; }
  .lq-c.lq-br { right: -4px; bottom: -4px; border-right-width: 3px; border-bottom-width: 3px; --dx: 1; --dy: 1; }
  @keyframes lq-pulse { from { transform: translate(calc(var(--dx) * 3px), calc(var(--dy) * 3px)); } to { transform: translate(calc(var(--dx) * 7px), calc(var(--dy) * 7px)); } }
  @keyframes lq-pop { from { opacity: 0; scale: .6; } to { opacity: 1; scale: 1; } }
  /* The red line sweeping down and up over the code, gone after the settle. */
  .lq-line { position: absolute; left: -3px; right: -3px; top: 6%; height: 2px; background: var(--lp-a, #E8341B); pointer-events: none; opacity: 0;
    animation: lq-sweep .625s ease-in-out 0s ${Math.round(MOVE_S / 0.625)} alternate, lq-show ${MOVE_S}s steps(1, end) 0s 1; }
  @keyframes lq-sweep { from { top: 6%; } to { top: 94%; } }
  @keyframes lq-show { from { opacity: 1; } to { opacity: 0; } }
  /* The words: under the QR, right edges lined up, over the photo's top corner. */
  .lq-say { position: absolute; z-index: 3; right: 0; top: calc(100% + 8px); display: flex; align-items: center; gap: 6px; pointer-events: none;
    animation: lq-pop .4s cubic-bezier(.34,1.56,.64,1) 0s 1 both; transform-origin: 70% 0; }
  .lq-say b { display: block; padding: 3px 8px 1px; background: #fff; border: 2px solid #0f1115; border-radius: 3px; color: #0f1115;
    font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: clamp(16px, 4.8cqw, 26px); line-height: 1; letter-spacing: .03em; white-space: nowrap; }
  /* The offer words are longer: stacked lines (the \\n in liveCopy.js) in smaller type. */
  .lq-say b.lq-long { white-space: pre; text-align: center; padding: 4px 4px 2px; margin-right: -5px; font-size: clamp(13px, 3.8cqw, 20px); line-height: 1.05; }
  .lq-bip { position: relative; display: block; min-width: 3.6em; height: 1.1em; font-family: 'Bebas Neue', sans-serif; font-size: clamp(12px, 3.4cqw, 18px); color: var(--lp-a, #E8341B); letter-spacing: .03em; opacity: 0;
    animation: lq-show ${MOVE_S}s steps(1, end) 0s 1; }
  .lq-bip i { position: absolute; right: 0; top: 0; font-style: normal; white-space: nowrap; }
  .lq-bip i + i { opacity: 0; }
  .lq-bip i:first-child { animation: lq-blink-a .667s steps(1, end) 0s ${Math.round(MOVE_S / 0.667)}; }
  .lq-bip i + i { animation: lq-blink-b .667s steps(1, end) 0s ${Math.round(MOVE_S / 0.667)}; }
  @keyframes lq-blink-a { 0% { opacity: 1; } 50% { opacity: 0; } }
  @keyframes lq-blink-b { 0% { opacity: 0; } 50% { opacity: 1; } }
  /* card (LIVE-CLASSIC-2, owner's mockup 2026-12-24): the QR sits in the monthly's panel on a white
     tile with its words under it in small type. The corners and the line play, then the corners go. */
  .lq.lq-card { width: 100%; aspect-ratio: auto; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 6px 5px; background: #fff; border-radius: 10px; box-shadow: 0 1px 3px rgba(0,0,0,.18); }
  .lq-card .lq-qr { position: relative; width: 100%; aspect-ratio: 1; }
  .lq-card .lq-box { padding: 0; border: none; }
  .lq-card .lq-c { animation: lq-pulse .333s ease-in-out 0s ${Math.round(SETTLE_S * 3)} alternate, lq-pop .4s cubic-bezier(.34,1.56,.64,1) 0s 1 both, lq-out .3s ease-in ${SETTLE_S}s 1 forwards; }
  @keyframes lq-out { to { opacity: 0; } }
  .lq-card .lq-cap { margin: 0; color: #0f1115; font-size: clamp(7px, 2.1cqw, 11px); font-weight: 700; line-height: 1.15; text-align: center; white-space: pre-line; }
  @media (prefers-reduced-motion: reduce) {
    .lq-card .lq-c { display: none; }
    .lq-c, .lq-say { animation: none; }
    .lq-line, .lq-bip { display: none; }
  }
`;
export default function LiveQr({ slug, scanLabel, alt, card = false }) {
    const url = liveQrUrl(slug);
    const [img, setImg] = useState(null);
    useEffect(() => {
        let on = true;
        setImg(null);
        if (!url)
            return undefined;
        QRCode.toDataURL(url, { margin: 0, width: 360, errorCorrectionLevel: 'M', color: { dark: '#0f1115', light: '#ffffff' } })
            .then((d) => { if (on)
            setImg(d); })
            .catch(() => { if (on)
            setImg(null); });
        return () => { on = false; };
    }, [url]);
    // Replay: a new key every 2 minutes re-mounts the moving parts, so their CSS animations run
    // again from the start. The QR image itself is not re-mounted (no flash).
    const [round, setRound] = useState(0);
    useEffect(() => {
        const id = setInterval(() => setRound((r) => r + 1), LIVE_QR_REPLAY_MS);
        return () => clearInterval(id);
    }, []);
    if (!url)
        return null;
    if (card) {
        return (_jsxs("div", { className: "lq lq-card", children: [_jsx("style", { children: CSS }), _jsxs("div", { className: "lq-qr", children: [_jsx("div", { className: "lq-box", children: img && _jsx("img", { src: img, alt: alt, width: "360", height: "360" }) }), _jsxs(React.Fragment, { children: [_jsx("span", { className: "lq-c lq-tl", "aria-hidden": "true" }), _jsx("span", { className: "lq-c lq-tr", "aria-hidden": "true" }), _jsx("span", { className: "lq-c lq-bl", "aria-hidden": "true" }), _jsx("span", { className: "lq-c lq-br", "aria-hidden": "true" }), _jsx("span", { className: "lq-line", "aria-hidden": "true" })] }, round)] }), _jsx("p", { className: "lq-cap", children: scanLabel })] }));
    }
    return (_jsxs("div", { className: "lq", children: [_jsx("style", { children: CSS }), _jsx("div", { className: "lq-box", children: img && _jsx("img", { src: img, alt: alt, width: "360", height: "360" }) }), _jsxs(React.Fragment, { children: [_jsx("span", { className: "lq-c lq-tl", "aria-hidden": "true" }), _jsx("span", { className: "lq-c lq-tr", "aria-hidden": "true" }), _jsx("span", { className: "lq-c lq-bl", "aria-hidden": "true" }), _jsx("span", { className: "lq-c lq-br", "aria-hidden": "true" }), _jsx("span", { className: "lq-line", "aria-hidden": "true" }), _jsxs("div", { className: "lq-say", "aria-hidden": "true", children: [_jsxs("span", { className: "lq-bip", children: [_jsx("i", { children: "BIP!" }), _jsx("i", { children: "BIP BIP!" })] }), _jsx("b", { className: scanLabel.includes('\n') ? 'lq-long' : undefined, children: scanLabel })] })] }, round)] }));
}
