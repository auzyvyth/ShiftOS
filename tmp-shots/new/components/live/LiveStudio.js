import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { STUDIO_COPY } from './liveCopy.js';
import { carLabel, dsrOf, SALARY_SHARE, DSR_TIGHT, shortVariantNames } from '../../utils/liveMaths.js';
import { cdnImg, imgFallback, isSeeThroughPhoto } from '../../utils/img.js';
import { specRows as newCarSpecRows } from '../newcar/NewCarListingInfo.js';
import { seeThroughBox } from '../../utils/seeThrough.js';
import { carSizeK } from '../../utils/carSize.js';
import { GiftRow, GiftPicker, GIFT_CSS } from './liveGifts.js';
// "Drevo Live" studio (LIVE-STUDIO, owner 2026-11-29): the owner's mockup
// (docs/mockups/live-presenter-redesign) built for real, as an OPTIONAL stage style.
// Adjust > Look > Stage style picks it; Classic stays the default and is untouched.
// It owns NO maths: every figure, deposit, tenure, rebate and budget row comes from
// LivePresenter (props), so it can never quote a number the classic screen would not.
// Desktop = one 1080x718 board (audience screen | controller | footer) scaled to the
// window. Phone = the controller, and a portrait 390x844 stage the seller flips to.
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');
const pct = (down, net) => (net > 0 ? Math.round((down / net) * 100) : 0);
const I = {
    sun: _jsxs("svg", { width: "17", height: "17", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", children: [_jsx("circle", { cx: "12", cy: "12", r: "4" }), _jsx("path", { d: "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" })] }),
    moon: _jsx("svg", { width: "17", height: "17", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: _jsx("path", { d: "M20 14.5A8.5 8.5 0 119.5 4 6.7 6.7 0 0020 14.5z" }) }),
    eye: _jsxs("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "2.4", children: [_jsx("path", { d: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" }), _jsx("circle", { cx: "12", cy: "12", r: "3", fill: "#fff" })] }),
    conn: _jsxs("svg", { width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", stroke: "#6ee08b", strokeWidth: "2.2", strokeLinecap: "round", children: [_jsx("circle", { cx: "12", cy: "12", r: "2", fill: "#6ee08b" }), _jsx("path", { d: "M8 8a6 6 0 000 8M16 8a6 6 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14" })] }),
    layout: _jsxs("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round", children: [_jsx("rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }), _jsx("path", { d: "M3 10h18M9 10v10" })] }),
    cog: _jsxs("svg", { width: "17", height: "17", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "2", children: [_jsx("circle", { cx: "12", cy: "12", r: "3.2" }), _jsx("path", { d: "M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" })] }),
    x: _jsx("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "2.4", strokeLinecap: "round", children: _jsx("path", { d: "M6 6l12 12M18 6L6 18" }) }),
    sliders: (c = '#fff') => _jsxs("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: c, strokeWidth: "2", strokeLinecap: "round", children: [_jsx("path", { d: "M3 6h9M16 6h5M3 12h3M10 12h11M3 18h11M18 18h3" }), _jsx("circle", { cx: "14", cy: "6", r: "2" }), _jsx("circle", { cx: "8", cy: "12", r: "2" }), _jsx("circle", { cx: "16", cy: "18", r: "2" })] }),
    card: (c = '#a9afbd') => _jsxs("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: c, strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: [_jsx("rect", { x: "3", y: "6", width: "18", height: "13", rx: "2" }), _jsx("path", { d: "M3 10h18M7 15h3" })] }),
    layers: (c = '#a9afbd') => _jsx("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: c, strokeWidth: "2", strokeLinejoin: "round", children: _jsx("path", { d: "M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" }) }),
    phone: (c = 'currentColor') => _jsxs("svg", { width: "22", height: "22", viewBox: "0 0 24 24", fill: "none", stroke: c, strokeWidth: "1.9", strokeLinejoin: "round", children: [_jsx("rect", { x: "6", y: "2.5", width: "12", height: "19", rx: "2.5" }), _jsx("path", { d: "M10 18.5h4" })] }),
    chevL: _jsx("svg", { width: "14", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.6", strokeLinecap: "round", children: _jsx("path", { d: "M15 5l-7 7 7 7" }) }),
    chev: _jsx("svg", { width: "14", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.6", strokeLinecap: "round", children: _jsx("path", { d: "M9 5l7 7-7 7" }) }),
    play: _jsx("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "#fff", children: _jsx("path", { d: "M6 3l15 9-15 9z" }) }),
    photo: _jsxs("svg", { width: "18", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "2", strokeLinejoin: "round", children: [_jsx("rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }), _jsx("circle", { cx: "9", cy: "10", r: "1.7", fill: "#fff" }), _jsx("path", { d: "M3 17l6-5 4 3 3-2 5 4" })] }),
    gift: _jsxs("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "2", strokeLinejoin: "round", children: [_jsx("rect", { x: "3", y: "8", width: "18", height: "4", rx: "1" }), _jsx("path", { d: "M5 12v9h14v-9M12 8v13M12 8c-2-5-6-4-5-1.5C7.5 8 12 8 12 8zM12 8c2-5 6-4 5-1.5C16.5 8 12 8 12 8z" })] }),
    screen: _jsxs("svg", { width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "1.8", children: [_jsx("rect", { x: "3", y: "4", width: "18", height: "14", rx: "2" }), _jsx("path", { d: "M8 21h8" })] }),
    cols: _jsxs("svg", { width: "24", height: "26", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "1.8", strokeLinejoin: "round", children: [_jsx("rect", { x: "3", y: "4", width: "7", height: "16", rx: "1.5" }), _jsx("rect", { x: "14", y: "4", width: "7", height: "16", rx: "1.5" })] }),
    calc: _jsxs("svg", { width: "26", height: "28", viewBox: "0 0 24 24", fill: "none", stroke: "#9db4e6", strokeWidth: "1.6", children: [_jsx("rect", { x: "5", y: "3", width: "14", height: "18", rx: "2" }), _jsx("path", { d: "M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M8 18h8" })] }),
    list: _jsxs("svg", { width: "24", height: "26", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "1.8", strokeLinejoin: "round", children: [_jsx("rect", { x: "5", y: "3", width: "14", height: "18", rx: "2" }), _jsx("path", { d: "M8 8l1.2 1.2L11 7.5M8 13l1.2 1.2L11 12.5M13 9h3M13 14h3" })] }),
    monitor: _jsxs("svg", { width: "26", height: "26", viewBox: "0 0 24 24", fill: "none", stroke: "#fff", strokeWidth: "1.8", strokeLinejoin: "round", children: [_jsx("rect", { x: "2", y: "3", width: "20", height: "14", rx: "1.5" }), _jsx("path", { d: "M8 21h8M12 17v4" })] }),
    mobile: _jsxs("svg", { width: "20", height: "26", viewBox: "0 0 24 30", fill: "none", stroke: "#fff", strokeWidth: "1.8", strokeLinejoin: "round", children: [_jsx("rect", { x: "4", y: "2", width: "16", height: "26", rx: "3" }), _jsx("circle", { cx: "12", cy: "23.5", r: ".9", fill: "#fff" })] }),
    flash: _jsx("svg", { width: "20", height: "26", viewBox: "0 0 24 28", fill: "#fff", children: _jsx("path", { d: "M14 1L3 16h7l-2 11 13-17h-8z" }) }),
};
// A long model name shrinks to fit its line instead of running into the car.
const titleSize = (name, base, room) => Math.max(26, Math.min(base, room / (Math.max(3, name.length) * 0.62 * 1.3)));
// The car's spot on each board (board pixels): centred over the floor shadow, standing on it.
// Phone: the stage is wider than 390 on a wide screen, so the car area follows it (it was fixed at 370
// and the car sat left of centre). The variants + colours block takes its height off the bottom.
// LIVE-GIFTS: the free-gift row sits just above the variants + colours block; the car gives it the room.
const GIFT_H = 66;
const phoneGiftBottom = (optH) => (optH ? 256 + optH + 20 : 256); // from the foot of the 844 stage
// LIVE-QUICK (owner, 2026-12-31): on a phone everything under the car moves up by this much, and the three
// figures typed most often mid-live (insurance, deposit, rebate) take the room at the foot of the stage.
// The positions that go with it are the .ls-quickon rules in the styles: change both together.
const QUICK_LIFT = 52;
const deskGiftTop = () => 297;
// The car fills what is left: below the name (lower when the rebate sticker is there) and above the
// gift row, or above the colours + variants block when no gift is ticked.
const phoneCarArea = (pw, optH, gifts, top, lift = 0) => {
    const foot = lift + (gifts ? phoneGiftBottom(optH) + GIFT_H + 4 : 256 + optH + 12);
    return { x: 15, y: top, w: pw - 30, h: Math.max(100, 844 - foot - top) };
};
// titleW = the model name's drawn width: a long name (E.MAS 7 PHEV) pushes the car right so it never
// sits on the name (owner, 2026-12-08), never past x 285. The name only MOVES the car, never sizes it:
// every car is sized on one width (base) (CAR-SIZE 2, owner 2026-12-08: an "S70" drawn on 500px next to an
// "S70 RS" on 396px looked 70% bigger, just for its shorter name).
const DESK_CAR_X_MAX = 285;
// cw = the viewer card's width, which follows the window (deskBoard). minX keeps the car off the contact card.
const deskCarArea = (optH, titleW = 0, gifts = false, cw = 749, minX = 236) => {
    const x = Math.round(Math.max(minX, Math.min(DESK_CAR_X_MAX, 37 + titleW + 18)));
    const h = Math.max(190, 292 - Math.max(0, (optH || 0) - 60));
    const base = cw - 13 - DESK_CAR_X_MAX;
    return { x, y: 30, w: cw - 13 - x, base, h: gifts ? Math.max(170, Math.min(h, deskGiftTop() - 32)) : h };
};
// The desktop board is 628 high (no bottom strip, owner 2026-12-31) and as wide as the window's shape
// allows, so it fills the screen. Controller 340 wide; the viewer card takes the rest.
const DESK_H = 628;
const PANEL_W = 340;
const deskBoard = (w, h) => Math.round(Math.max(1080, Math.min(1440, (w / h) * DESK_H)));
const cardWidth = (bw) => bw - PANEL_W - 26;
// A model name in two balanced lines (null when empty).
const twoLines = (txt) => {
    const s = String(txt || '').trim();
    if (!s)
        return null;
    const w = s.split(/\s+/);
    return w.length === 1 ? [w[0], ''] : [w.slice(0, Math.ceil(w.length / 2)).join(' '), w.slice(Math.ceil(w.length / 2)).join(' ')];
};
// Desktop model name (owner, 2026-12-08: "E.MAS 7 PHEV overlaps the car by half"): it has to fit left of
// the car, so a long name breaks onto two lines (twoLines) when that keeps it bigger than one line would.
// Returns the lines, the font size and the drawn width (estimate, same 0.62em x 1.3 stretch as titleSize).
const DESK_NAME_ROOM = DESK_CAR_X_MAX - 37 - 18; // the name ends where the car may start (230)
function deskTitle(name) {
    const em = 0.62 * 1.3;
    const one = Math.min(62, DESK_NAME_ROOM / (Math.max(3, name.length) * em));
    const two = /\s/.test(name.trim()) ? twoLines(name) : null;
    const twoLen = two ? Math.max(two[0].length, two[1].length) : 0;
    const twoSize = two ? Math.min(38, DESK_NAME_ROOM / (Math.max(3, twoLen) * em)) : 0;
    if (one >= 40 || twoSize <= one) {
        const size = Math.max(26, one);
        return { lines: [name], size, w: name.length * em * size };
    }
    return { lines: two, size: twoSize, w: twoLen * em * twoSize };
}
// Phone model name with the contact card beside it (owner, 2026-12-31: "right beside the model name"): the name
// gets only the room left of the card, and a long one breaks onto two lines when that keeps it bigger.
// room = that width in stage units. Same 0.62em x 1.3 stretch estimate as titleSize.
function sideTitle(name, room) {
    const em = 0.62 * 1.3;
    const one = Math.min(56, room / (Math.max(3, name.length) * em));
    const two = /\s/.test(name.trim()) ? twoLines(name) : null;
    const twoSize = two ? Math.min(36, room / (Math.max(3, two[0].length, two[1].length) * em)) : 0;
    if (one >= 34 || twoSize <= one)
        return { lines: [name], size: Math.max(20, one) };
    return { lines: two, size: twoSize };
}
const CAR_AREA = { desk: { x: 236, y: 30, w: 500, base: 451, h: 292 }, phone: { x: 15, y: 245, w: 370, h: 222 } };
// A cut-out's file has uneven empty margins, so drawn whole the car sat left of centre (owner,
// 2026-11-29). Like the Premium page's StageCar, read where the car really is (seeThroughBox),
// then crop to that outline and fit it into CAR_AREA: centred, bottom on the floor. A photo with
// a background, or one whose outline cannot be read, keeps the plain picture (`fallback`).
function HeroCar({ src, desk, alt, fallback, area }) {
    const [box, setBox] = useState(undefined);
    useEffect(() => {
        let off = false;
        setBox(undefined);
        seeThroughBox(src).then((b) => { if (!off)
            setBox(b || null); }, () => { if (!off)
            setBox(null); });
        return () => { off = true; };
    }, [src]);
    if (box === undefined)
        return null;
    if (!box)
        return fallback;
    const a = area || (desk ? CAR_AREA.desk : CAR_AREA.phone);
    const ar = (box.w * box.ar) / box.h;
    // CAR-SIZE (2026-12-08): same AREA, not same width (src/utils/carSize.js), so a long low car is not small.
    // On desktop the size comes from one fixed width, not this car's area (CAR-SIZE 2).
    const base = desk ? Math.min(a.w, a.base) : a.w;
    const w = Math.min(base * carSizeK(ar), a.h * ar);
    const h = w / ar;
    return (_jsx("span", { className: "ls-carcrop", style: { left: a.x + (a.w - w) / 2, top: a.y + a.h - h, width: w, height: h }, children: _jsx("img", { src: src + (src.includes('?') ? '&' : '?') + 'a=1', alt: alt, crossOrigin: "anonymous", decoding: "async", style: { width: `${100 / box.w}%`, height: `${100 / box.h}%`, left: `${(-box.x / box.w) * 100}%`, top: `${(-box.y / box.h) * 100}%` } }) }));
}
export default function LiveStudio(p) {
    const s = STUDIO_COPY[p.lang] || STUDIO_COPY.en;
    // ONE flow, the Classic presenter's (owner, 2026-11-29: "make the flow just like our previous
    // live presentation, but keep the look"). The screen is p.mode (Car | Budget | Docs, the same
    // switch as Classic's top bar); a scene (specs, comparison) sits over the car with
    // its own close button; Back / Next / the car list sit in the bottom bar. On a phone the
    // controls are a panel that slides up UNDER the stage (the stage shrinks above it, so every
    // tap shows its result at once), never a separate screen.
    const [scene, setScene] = useState(null); // null | 'specs' | 'compare' | 'variants' (LiveCompare, p.compare)
    const [sheet, setSheet] = useState(false); // phone: the controls panel
    const [fold, setFold] = useState(null); // controls: which figure's pop-up is open (ins | rate | reb | gift)
    const [why, setWhy] = useState(false); // stage: the (i) that shows interest + insurance
    const popRef = useRef(null);
    // Leave the field before the pop-up goes, so its on-blur checks (big rebate, flat rate) still run.
    const closePop = () => {
        const at = document.activeElement;
        if (at && popRef.current?.contains(at))
            at.blur();
        setFold(null);
    };
    useEffect(() => { setWhy(false); setFold(null); }, [p.n]); // both close when the car changes
    useEffect(() => { setFold(null); }, [p.mode, sheet]);
    const wrapRef = useRef(null);
    const [scale, setScale] = useState(1);
    const [bw, setBw] = useState(1080); // desktop board width in board pixels
    const [optH, setOptH] = useState(0); // phone: height of the variants + colours block under the car
    const optRef = useRef(null);
    const [contW, setContW] = useState(0); // phone: width of the contact card beside the model name
    const contRef = useRef(null);
    const [pw, setPw] = useState(390); // phone stage width in stage units: wider than 390 when the screen is
    const desk = p.desk;
    const isB = p.mode === 'budget';
    const isDocs = p.mode === 'docs';
    const [typing, setTyping] = useState(null); // phone: which stage box has the keyboard (ins | dep | reb)
    const [kbUp, setKbUp] = useState(0); // phone: how far the stage slides up when the keyboard shortens the window
    const scaleRef = useRef(1);
    // The board is drawn at a fixed size and scaled to the window, like the mockup.
    useLayoutEffect(() => {
        const el = wrapRef.current;
        if (!el)
            return undefined;
        const fit = () => {
            const w = el.clientWidth;
            const h = el.clientHeight;
            if (desk) {
                const next = deskBoard(w, h);
                setBw(next);
                setScale(Math.min(w / next, h / DESK_H));
                return;
            }
            // Phone: the height sets the size; the stage then grows SIDEWAYS to fill the width (owner, 2026-12-07: empty strips each side).
            const sc = Math.min(w / 390, h / 844);
            // Some phone browsers shorten the window for the keyboard. While a stage box is being typed in, keep the
            // stage its size and slide it up, instead of shrinking it to a thumbnail above the keyboard.
            if (el.querySelector('.ls-quick:focus-within') && sc < scaleRef.current) {
                setKbUp(Math.max(0, 422 * scaleRef.current - h / 2));
                return;
            }
            scaleRef.current = sc;
            setKbUp(0);
            setScale(sc);
            setPw(Math.round(Math.min(560, w / sc)));
        };
        fit();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
        ro?.observe(el);
        window.addEventListener('resize', fit);
        return () => { ro?.disconnect(); window.removeEventListener('resize', fit); };
    }, [desk, sheet]);
    useLayoutEffect(() => {
        const el = optRef.current;
        if (!el) {
            setOptH(0);
            return undefined;
        }
        const m = () => setOptH(el.offsetHeight);
        m();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(m) : null;
        ro?.observe(el);
        return () => ro?.disconnect();
    });
    useLayoutEffect(() => {
        const el = contRef.current;
        if (!el)
            return undefined;
        const m = () => setContW(el.offsetWidth);
        m();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(m) : null;
        ro?.observe(el);
        return () => ro?.disconnect();
    });
    const setScreen = (m) => { setScene(null); p.setMode(m); };
    // A scene is shown over the car; on a phone the panel closes so the stage is full size.
    const toggleScene = (k) => {
        if (k === 'docs') {
            setScreen(isDocs ? 'cars' : 'docs');
        }
        else {
            if (!isB && !isDocs && scene === k)
                setScene(null);
            else {
                p.setMode('cars');
                setScene(k);
            }
        }
        if (!desk)
            setSheet(false);
    };
    const step = (d) => { setScene(null); if (p.mode !== 'cars')
        p.setMode('cars'); (d > 0 ? p.onNext : p.onPrev)?.(); };
    const info = p.carInfo || null;
    const c = { ...p.car, fuel_type: p.car.fuel_type || info?.fuel_type, body_type: p.car.body_type || info?.body_type };
    const vspecs = p.variant?.specs || info?.specs || {};
    // Specifications: a new-car card reads the brand's spec sheet (the car page's rows);
    // any other car shows what its listing holds. Only filled rows, never a guess.
    const specRows = [
        ...(info ? newCarSpecRows({ ...info, ...(p.variant || {}), specs: vspecs }) : [
            [s.specRows.year, c.year], [s.specRows.condition, c.condition === 'new' ? s.newCar : c.condition === 'recon' ? s.reconCar : s.usedCar],
            [s.specRows.mileage, c.mileage && c.condition !== 'new' ? `${fmt(c.mileage)} km` : null], [s.specRows.gearbox, c.transmission],
            [s.specRows.fuel, c.fuel_type], [s.specRows.body, c.body_type], [s.specRows.colour, c.colour || c.color],
        ].filter(([, v]) => v)),
        ...(p.extras?.items?.length ? [[s.specRows.adds, p.extras.items.join(', ')]] : []),
    ].slice(0, 9);
    const brandLine = [c.year, c.brand].filter(Boolean).join(' ').toUpperCase();
    const model = String(c.model || carLabel(c)).toUpperCase();
    const variantLine = String(c.variant || '').toUpperCase();
    const cond = c.condition === 'new' ? s.newCar : c.condition === 'recon' ? s.reconCar : s.usedCar;
    const img = p.images[p.imgIdx] || p.images[0] || null;
    const cut = img && isSeeThroughPhoto(img);
    const heroSrc = img ? cdnImg(img, 960, 75) : null;
    const thumb = img ? cdnImg(img, 320, 70) : null;
    const tenures = p.tenuresDesc; // longest first, like the stage tiles
    const depLabel = p.picked.down > 0 ? `${pct(p.picked.down, p.net)}%` : s.none;
    // The rebate is THE sale (owner, 2026-11-29): a bright sticker under the model name.
    const hasContact = !!(p.showContact && p.contact);
    // Phone, Car screen: the contact card sits at the top right, beside the model name, so the car keeps its height.
    const sideContact = !desk && !isB && hasContact;
    const dTitle = desk ? deskTitle(model) : sideContact ? sideTitle(model, pw - 46 - (contW || 180)) : null;
    const tSize = dTitle ? dTitle.size : titleSize(model, 56, 330);
    // Two lines push the variant line, its red underline and the rebate sticker down by the extra height.
    const tDrop = dTitle && dTitle.lines.length > 1 ? Math.max(0, Math.round(desk ? 100 + 2 * tSize + 12 - 175 : 50 + 2 * tSize + 10 - 122)) : 0;
    const showReb = p.rebate > 0 && !p.ansMsg;
    const cw = cardWidth(bw);
    // On a computer the contact card sits under the variant's red line (owner, 2026-12-31: it covered the brand)
    // and the rebate moves below it. On a phone the rebate sticker goes beside a short variant line, under the
    // card when that shows, so the car keeps its size; a long variant line puts it on its own row.
    const showQuick = !desk && !isB && p.price > 0;
    const badgeBeside = !desk && variantLine.length * 12.5 < pw - 230;
    const badgeStyle = desk ? { left: 37, top: (hasContact ? 264 : 198) + tDrop }
        : badgeBeside ? { right: 18, top: (sideContact ? 126 : 114) + tDrop } : { left: 20, top: 170 + tDrop };
    const rebBadge = showReb && (_jsxs("div", { className: "ls-rbadge", style: badgeStyle, children: [_jsx("small", { children: s.rebateWord }), _jsxs("b", { children: [_jsx("s", { children: "RM" }), fmt(p.rebate)] })] }, p.rebate));
    const title = (_jsx("div", { className: "ls-hrv", style: { fontSize: tSize }, children: _jsx("span", { className: dTitle && dTitle.lines.length > 1 ? 'ls-hrv2' : undefined, children: dTitle && dTitle.lines.length > 1 ? dTitle.lines.map((l, i) => _jsx("span", { children: l }, i)) : model }) }));
    // ---------- audience: the parts both layouts share ----------
    const big = p.ansMsg ? _jsx("span", { className: "ls-msg", children: p.ansMsg }) : (_jsxs(_Fragment, { children: [_jsx("span", { className: "rm", children: "RM" }), _jsx("span", { className: "n", children: p.big }), _jsx("small", { children: s.perMonth })] }));
    // A new-car model card's variants, as chips right beside the monthly: a viewer asks "and the
    // next one up?", the seller taps, and the number rolls (owner, 2026-11-29). The picked one glows.
    const varNames = p.variants.length > 1 ? shortVariantNames(p.variants.map((v) => v.variant)) : [];
    const varChips = varNames.length > 0 && !p.ansMsg && (_jsx("div", { className: "ls-vars", role: "group", "aria-label": s.variantH, style: { '--vcols': Math.min(3, p.variants.length) }, children: p.variants.map((v, i) => (_jsx("button", { type: "button", className: `ls-vc${v.model_id === p.variant?.model_id ? ' on' : ''}`, "aria-pressed": v.model_id === p.variant?.model_id, onClick: () => p.pickVariant(v.model_id), children: varNames[i] || v.variant }, v.model_id))) }));
    // COLOUR-1: the colour dots beside the variant chips; the picked colour's extra shows as a chip.
    const colourDots = (p.colours && !p.ansMsg) ? (_jsxs("div", { className: "ls-cols", role: "radiogroup", "aria-label": s.colourH, children: [p.colours.list.map((r) => (_jsx("button", { type: "button", role: "radio", "aria-checked": r.colour === p.colours.picked, title: r.colour, "aria-label": `${r.colour}${r.extra > 0 ? `, + RM ${fmt(r.extra)}` : ''}`, className: `ls-cd${r.colour === p.colours.picked ? ' on' : ''}`, style: { background: r.swatch }, onClick: () => p.colours.pick(r.colour) }, r.colour))), _jsx("span", { className: "ls-cx", children: p.colours.picked && _jsxs(_Fragment, { children: [_jsx("b", { children: p.colours.picked }), p.colours.plus > 0 ? _jsx("em", { children: p.colours.plusText }) : null] }) })] })) : null;
    const tiles = !p.ansMsg && tenures.map((y) => (_jsxs("button", { type: "button", className: `ls-tile${y === p.pickYears ? ' hot' : ''}`, onClick: () => p.onYears(y), children: [_jsx("span", { className: "y", children: s.yearsUp(y) }), _jsxs("span", { className: "p", children: [_jsx("s", { children: "RM" }), fmt(p.monthlyFor(p.picked.down, y))] })] }, y)));
    const tagW = variantLine ? String(variantLine).length * 14 * (0.62 + 0.42) : 0;
    const hasGifts = !!p.gifts?.length;
    const carArea = desk ? deskCarArea(optH, Math.max(dTitle?.w || 0, tagW), hasGifts, cw, hasContact ? 262 : 236)
        : phoneCarArea(pw, optH, hasGifts, tDrop + (showReb ? (badgeBeside ? (sideContact ? 194 : 184) : 248) : 168), showQuick ? QUICK_LIFT : 0);
    const giftRow = hasGifts && (_jsx(GiftRow, { look: "studio", keys: p.gifts, lang: p.lang, t: p.t, style: desk ? { top: deskGiftTop(), left: 262, right: 23 } : { bottom: phoneGiftBottom(optH) + (showQuick ? QUICK_LIFT : 0), left: 6, width: pw - 12 } }));
    // An ordinary photo (no see-through cut) takes the same space, so it never runs under the gift row.
    const photoBox = desk ? (hasGifts ? { height: deskGiftTop() - 52 } : undefined) : { top: carArea.y + 6, height: carArea.h - 10 };
    const heroImg = img ? (_jsx("img", { className: `ls-hero${cut ? '' : ' ls-photo'}`, src: heroSrc, style: cut ? undefined : photoBox, alt: carLabel(c), decoding: "async", onError: imgFallback(img) }, img)) : null;
    const hero = img && cut ? _jsx(HeroCar, { src: img, desk: desk, alt: carLabel(c), fallback: heroImg, area: carArea }, img) : heroImg;
    // The floor shadow follows the car: right when a long name moved it (desktop), down to its wheels (phone).
    const floorStyle = desk ? { left: carArea.x + 14, width: carArea.w - 30 } : { top: carArea.y + carArea.h - 22 };
    const spotStyle = desk ? { left: carArea.x + carArea.w / 2 - 320 } : undefined;
    // No box behind it: photo (squircle), name and number straight on the stage (owner, 2026-12-31).
    const contactCard = hasContact ? (_jsxs("div", { ref: sideContact ? contRef : undefined, className: `ls-contact${isB ? ' bud' : ''}${sideContact ? ' side' : ''}`, style: isB ? (desk ? { left: 30, top: 7 } : { right: 14, top: 7 })
            : desk ? { left: 37, top: 188 + tDrop, maxWidth: carArea.x - 45 } : { right: 14, top: 50 }, children: [_jsx("span", { className: "ph", children: p.contact.photo ? _jsx("img", { src: cdnImg(p.contact.photo, 160, 80), alt: "" }) : _jsx("i", { children: (p.contact.name || 'D').charAt(0).toUpperCase() }) }), _jsxs("span", { className: "tx", children: [_jsx("small", { children: p.t.contactMe }), p.contact.name && _jsx("b", { children: p.contact.name }), p.contact.phone && _jsx("span", { children: p.contact.phone })] })] })) : null;
    const ctaLine = _jsxs("div", { className: "ls-book", children: [p.cta, p.bio && _jsx("small", { children: p.bioLine })] });
    // Scenes over the stage: specs, payment comparison, loan documents.
    // Every one has a close button (owner, 2026-11-29: "there's no clear way to close it").
    const ovKind = isDocs ? 'docs' : (!isB && (scene === 'variants' && !p.compare ? null : scene)) || null;
    const overlay = (() => {
        if (!ovKind)
            return null;
        let body;
        if (ovKind === 'variants') {
            body = p.compare;
        }
        else if (ovKind === 'specs') {
            body = (_jsxs(_Fragment, { children: [_jsx("small", { children: s.specsH }), _jsx("h2", { children: carLabel(c) }), specRows.map(([k, v]) => _jsxs("div", { className: "row", children: [_jsx("span", { children: k }), _jsx("span", { children: v })] }, k))] }));
        }
        else if (ovKind === 'compare') {
            const deps = p.depRows;
            body = (_jsxs(_Fragment, { children: [_jsx("small", { children: s.compareH }), _jsx("h2", { children: s.compareTitle }), _jsxs("table", { children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", {}), deps.map((d) => _jsx("th", { children: s.depCol(d.key) }, d.key))] }) }), _jsx("tbody", { children: [...tenures].reverse().map((y) => (_jsxs("tr", { children: [_jsx("th", { children: s.yearsUp(y) }), deps.map((d) => (_jsxs("td", { className: y === p.pickYears && d.key === p.picked.key ? 'sel' : '', children: ["RM ", fmt(p.monthlyFor(d.down, y))] }, d.key)))] }, y))) })] }), _jsx("p", { className: "note", children: s.compareNote })] }));
        }
        else {
            body = (_jsxs(_Fragment, { children: [_jsx("small", { children: s.docsH }), _jsx("h2", { children: p.t.docsTitle }), _jsxs("div", { className: "ls-dk", children: [_jsx("button", { type: "button", "aria-pressed": p.docsKind === 'employee', onClick: () => p.setDocsKind('employee'), children: p.t.docsEmployee }), _jsx("button", { type: "button", "aria-pressed": p.docsKind === 'self', onClick: () => p.setDocsKind('self'), children: p.t.docsSelf })] }), _jsx("p", { className: "ls-priv", children: p.t.docsPrivacy }), _jsx("ol", { children: p.t.docsList[p.docsKind].map((d, i) => _jsxs("li", { children: [_jsx("i", { children: i + 1 }), d] }, d)) }), _jsxs("p", { className: "note", children: [p.t.docsAnyCar, " ", p.t.docsNote] })] }));
        }
        const close = () => (isDocs ? setScreen('cars') : setScene(null));
        return (_jsxs("div", { className: `ls-ov${ovKind === 'variants' ? ' ls-ov-cmp' : ''}`, onClick: (e) => { if (e.target === e.currentTarget)
                close(); }, children: [_jsx("button", { type: "button", className: "ls-ovx", onClick: close, "aria-label": s.close, children: I.x }), body] }));
    })();
    // ---------- budget on the audience screen ----------
    const B = p.budget;
    // Tapping a budget row opens that car on the showcase, priced the way the row was.
    const openRow = (m) => { B.open(m); setScene(null); setSheet(false); };
    const subOf = (m) => {
        const dsr = B.payMode ? dsrOf(m.monthly, B.commit, B.amount) : null;
        if (m.status === 'fit')
            return dsr != null ? s.ofPay(Math.round(dsr * 100)) : s.fits;
        if (m.status === 'near')
            return m.fitYears ? s.fitAt(m.fitYears) : m.topUp > 0 ? s.topUp(fmt(m.topUp)) : s.almost;
        return dsr != null ? s.ofPay(Math.round(dsr * 100)) : s.over;
    };
    const rowImg = (m) => { const u = Array.isArray(m.car.images) ? m.car.images.find(Boolean) : null; return u ? _jsx("img", { src: cdnImg(u, 320, 70), alt: "", onError: imgFallback(u) }) : null; };
    // Take-home mode: each row says how much of the pay it takes and which band that is
    // (the same 35% / 60% bands as the column heads), as a pill the camera can read.
    const dsrPill = (m) => {
        if (!B.payMode)
            return null;
        const d = dsrOf(m.monthly, B.commit, B.amount);
        const band = d <= SALARY_SHARE ? 'fit' : d <= DSR_TIGHT ? 'near' : 'over';
        return _jsxs("span", { className: `ls-dsr st-${band}`, children: [s.ofPay(Math.round(d * 100)), " \u00B7 ", band === 'fit' ? s.fitsHead(true) : band === 'near' ? s.almost : s.heavy] });
    };
    const bRow = (m) => (_jsxs("button", { type: "button", className: `ls-brow${m.status === 'over' ? ' dim' : ''}`, onClick: () => openRow(m), children: [_jsx("span", { className: "lg", children: rowImg(m) }), _jsxs("span", { className: "nm", children: [_jsxs("b", { children: [_jsxs("span", { className: "bn", children: ["#", m.n] }), carLabel(m.car)] }), _jsxs("span", { children: ["RM ", fmt(m.price), " \u00B7 ", s.years(m.years).toLowerCase()] }), B.payMode && dsrPill(m), m.status === 'near' && _jsx("span", { className: "fx", children: subOf(m) })] }), _jsxs("span", { className: "mo", children: [_jsxs("b", { children: ["RM ", fmt(m.monthly)] }), !B.payMode && _jsx("span", { children: subOf(m) })] })] }, `${m.car.id}-${m.car._variantId || ''}`));
    const budgetScreen = () => {
        const pay = B.kind === 'pay';
        const fit = B.groups.fit;
        const rest = B.groups.side;
        const nN = B.groups.near.length;
        const nO = B.groups.over.length;
        const sett = `${B.down > 0 ? p.t.depositAmt(`RM ${fmt(B.down)}`) : p.t.noDeposit} · ${s.years(B.years)} · ${B.rateText}`;
        const amountIn = (_jsx("input", { className: "ls-ain", type: "text", inputMode: "numeric", placeholder: "0", "aria-label": pay ? s.takeHomeMonth : s.monthlyBudgetBtn, value: B.amountText ? fmt(B.amountText) : '', style: { width: `${Math.max(1.6, fmt(B.amountText || 0).length * 0.56 + 0.3)}em` }, onChange: (e) => B.setAmount(e.target.value) }));
        const kindSw = (_jsxs("div", { className: "ls-bkind", children: [_jsx("button", { type: "button", className: !pay ? 'on' : '', onClick: () => B.setKind('monthly'), children: s.monthlyBudgetBtn }), _jsx("button", { type: "button", className: pay ? 'on' : '', onClick: () => B.setKind('pay'), children: s.takeHomeBtn })] }));
        const commitIn = pay && (_jsxs("label", { className: "ls-bcom", children: [_jsx("span", { children: p.t.commitShort }), _jsx("b", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", placeholder: "0", value: B.commitText, onChange: (e) => B.setCommit(e.target.value) })] }));
        const header = (_jsxs(_Fragment, { children: [kindSw, _jsxs("label", { className: "ls-bbig", children: [_jsx("span", { className: "rm", children: "RM" }), " ", amountIn, _jsx("small", { children: s.perMonth })] }), commitIn] }));
        if (!B.on)
            return (_jsxs(_Fragment, { children: [header, _jsx("div", { className: "ls-bempty", children: pay && B.viewerMode ? s.typeWho(B.viewer) : s.budgetEmpty })] }));
        if (B.viewerMode) {
            const { best, next, ladder } = B.reveal || { best: null, next: null, ladder: [] };
            return (_jsxs(_Fragment, { children: [header, _jsx("div", { className: "ls-vh", children: s.viewerHead(B.viewer, fmt(B.amount)) }), _jsxs("div", { className: "ls-rv", children: [_jsxs("div", { className: "ls-rvl", children: [_jsx("div", { className: "ls-eh", children: s.bestFitH }), best ? (_jsxs("button", { type: "button", className: "ls-best", onClick: () => openRow(best), children: [_jsx("span", { className: "lg", children: rowImg(best) }), _jsxs("span", { className: "t", children: [_jsxs("span", { className: "bn", children: ["#", best.n] }), carLabel(best.car), _jsx("br", {}), _jsxs("small", { children: ["RM ", fmt(best.price), " \u00B7 ", s.years(best.years).toLowerCase()] })] }), _jsxs("b", { className: "m", children: ["RM ", fmt(best.monthly), _jsxs("small", { children: [" ", s.perMonth, " \u00B7 ", s.ofPay(Math.round(dsrOf(best.monthly, B.commit, B.amount) * 100))] })] })] })) : _jsx("div", { className: "ls-best none", children: s.nothingComfy }), _jsx("div", { className: "ls-eh", children: s.almostH }), next ? bRow(next) : _jsx("div", { className: "ls-mute", children: s.noTight })] }), desk && (_jsxs("div", { className: "ls-rvr", children: [_jsx("div", { className: "ls-eh", children: s.ladderH }), ladder.slice(0, 9).map((m) => (_jsxs("div", { className: `ls-lad${m.best ? ' on' : ''}`, children: [_jsx("i", { className: `st-${m.status}` }), _jsxs("span", { className: "bn", children: ["#", m.n] }), _jsx("span", { className: "nm", children: carLabel(m.car) }), _jsxs("span", { children: ["RM ", fmt(m.monthly)] })] }, `${m.car.id}-${m.car._variantId || ''}`)))] }))] }), _jsxs("div", { className: "ls-bnote", children: [B.note, " ", p.t.dsrRule(Math.round(SALARY_SHARE * 100))] })] }));
        }
        return (_jsxs(_Fragment, { children: [header, _jsx("div", { className: "ls-bsub", children: pay ? (() => { const [a, b, c2] = s.comfortUpTo(fmt(B.max), B.commit ? fmt(B.commit) : ''); return _jsxs(_Fragment, { children: [a, _jsx("b", { children: b }), c2] }); })() : s.carsUpTo(fmt(B.amount)) }), _jsxs("div", { className: "ls-bset", onClick: desk ? undefined : () => setSheet(true), children: [sett, _jsx("br", {}), _jsx("b", { children: s.counts(fit.length, nN, nO) })] }), _jsxs("div", { className: "ls-bcols", children: [_jsxs("div", { children: [_jsxs("div", { className: "ls-bh", children: [_jsx("i", { className: "st-fit" }), s.fitsHead(pay), " ", _jsx("em", { children: fit.length })] }), fit.map(bRow), !fit.length && _jsx("div", { className: "ls-mute", children: pay && B.max === 0 ? s.noRoom : s.nothingFits })] }), _jsxs("div", { children: [_jsxs("div", { className: "ls-bh", children: [_jsx("i", { className: "st-near" }), s.almost, " ", _jsx("em", { children: nN }), _jsx("i", { className: "st-over" }), s.heavy, " ", _jsx("em", { children: nO })] }), rest.map(bRow)] })] }), _jsxs("div", { className: "ls-bnote", children: [B.note, pay ? ` ${p.t.dsrRule(Math.round(SALARY_SHARE * 100))}` : ''] })] }));
    };
    // ---------- controls: the same list on the desktop panel and the phone's slide-up panel ----------
    const rebVal = p.rebateText;
    const sceneOn = (k) => (k === 'docs' ? isDocs : !isB && !isDocs && scene === k);
    // LIVE-LEAN (owner, 2026-12-31): what changes per viewer stays open; set-once figures are four boxes
    // showing their value. Tapping one opens a POP-UP over the controller with the field ready to type, so
    // nothing on the controller ever moves or scrolls.
    const figBox = (key, label, value, note) => (_jsxs("button", { type: "button", className: `ls-fig k-${key}${fold === key ? ' open' : ''}`, "aria-haspopup": "dialog", "aria-expanded": fold === key, onClick: () => (fold === key ? closePop() : setFold(key)), children: [_jsxs("span", { children: [label, note && _jsx("small", { children: note })] }), _jsx("b", { children: value })] }));
    const ncdNow = p.fin?.ncd?.tiers.find(([v]) => Number(p.fin.ncd.value) === v)?.[1];
    const rateNow = p.fin?.rate ? `${p.fin.rate.text || p.fin.rate.placeholder}%` : '';
    const insRm = Number(String(p.fin?.ins?.text || p.fin?.ins?.placeholder || 0).replace(/[^0-9.]/g, ''));
    const insNow = insRm > 0 ? `RM ${fmt(insRm)}` : '-'; // no estimate yet: a dash, as on the screen's (i)
    const showFin = p.financeable && !p.ansMsg;
    const giftCount = (p.gifts?.length || 0) + (String(p.offerText || '').trim() ? 1 : 0);
    const enterCloses = (e) => { if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        closePop();
    } };
    const selectAll = (e) => e.target.select();
    const popOpen = fold === 'rate' ? !!(showFin && p.fin?.rate) : fold === 'ins' ? !!(showFin && p.fin?.ins) : !!fold;
    const popTitle = { ins: s.insH, rate: s.rateH, reb: s.rebatePromo, gift: s.fig.gift }[fold];
    const pop = popOpen && (_jsxs("div", { ref: popRef, className: `ls-pop k-${fold}`, role: "dialog", "aria-label": popTitle, children: [_jsxs("div", { className: "ls-poph", children: [_jsx("b", { children: popTitle }), _jsx("button", { type: "button", onClick: closePop, "aria-label": s.close, children: I.x })] }), fold === 'rate' && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "ls-ratebox", children: [_jsxs("label", { className: "ls-in ls-in-rate", children: [_jsx("input", { type: "text", inputMode: "decimal", autoFocus: true, onFocus: selectAll, onKeyDown: enterCloses, placeholder: p.fin.rate.placeholder, "aria-label": s.rateH, value: p.fin.rate.text, onChange: (e) => p.fin.rate.onChange(e.target.value), onBlur: p.fin.rate.onBlur }), _jsx("span", { className: "pc", children: "%" })] }), _jsx("div", { className: "ls-sw2", role: "group", "aria-label": s.rateH, children: [['eir', 'EIR'], ['flat', p.fin.rate.flat]].map(([k, l]) => (_jsx("button", { type: "button", className: p.fin.rate.basis === k ? 'on' : '', "aria-pressed": p.fin.rate.basis === k, onClick: () => p.fin.rate.setBasis(k), children: l }, k))) })] }), p.fin.rate.warn && _jsx("div", { className: "ls-warn", children: p.fin.rate.warn })] })), fold === 'ins' && (_jsxs(_Fragment, { children: [_jsxs("label", { className: `ls-in${p.fin.ins.typed ? ' on' : ''}`, children: [_jsx("span", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", autoFocus: true, onFocus: selectAll, onKeyDown: enterCloses, placeholder: p.fin.ins.placeholder, "aria-label": s.insH, value: p.fin.ins.text, onChange: (e) => p.fin.ins.onChange(e.target.value) })] }), p.fin.ncd && (_jsxs("div", { className: "ls-ncd", role: "group", "aria-label": "NCD", children: [_jsx("span", { children: "NCD" }), p.fin.ncd.tiers.map(([v, l]) => (_jsx("button", { type: "button", className: Number(p.fin.ncd.value) === v ? 'on' : '', "aria-pressed": Number(p.fin.ncd.value) === v, onClick: () => p.fin.ncd.set(v), children: l }, v)))] }))] })), fold === 'reb' && (_jsxs("label", { className: "ls-in", children: [_jsx("span", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", autoFocus: true, placeholder: "0", value: rebVal, "aria-label": s.rebatePromo, onKeyDown: enterCloses, onFocus: (e) => { e.target.select(); p.onRebateFocus?.(); }, onChange: (e) => p.onRebate(e.target.value), onBlur: p.onRebateBlur })] })), fold === 'gift' && _jsx(GiftPicker, { look: "studio", keys: p.gifts, onToggle: p.onGift, onAll: p.onGiftAll, lang: p.lang, t: p.t, other: p.offerText, onOther: p.onOffer })] }));
    const leadBtn = p.onLead && (_jsx("button", { type: "button", className: "ls-btn out", onClick: p.onLead, children: _jsxs("span", { children: [p.leadLabel, p.leadCount > 0 ? ` (${p.leadCount})` : ''] }) }));
    const controlTab = (_jsxs("div", { className: "ls-sec ls-ctl", children: [popOpen && _jsx("div", { className: "ls-popbg", onPointerDown: closePop }), !desk && pop && fold !== 'gift' && pop, desk && (_jsxs("div", { className: "ls-car", children: [p.canNext && _jsxs("button", { type: "button", className: "ls-nv", "aria-label": `#${p.prevN}`, onClick: () => step(-1), children: [I.chevL, _jsxs("small", { children: ["#", p.prevN] })] }), _jsxs("div", { className: "ls-veh", children: [_jsxs("button", { type: "button", className: "ls-veh-main", onClick: () => (p.variants.length > 1 ? p.nextVariant() : p.onList?.()), children: [_jsx("span", { className: "im", children: thumb && _jsx("img", { src: thumb, alt: "" }) }), _jsxs("span", { className: "tx", children: [_jsxs("b", { children: ["#", p.n, " ", [c.brand, c.model].filter(Boolean).join(' ')] }), _jsx("span", { children: [c.variant, cond].filter(Boolean).join(' • ') })] })] }), p.onList && _jsx("button", { type: "button", className: "ls-veh-go", "aria-label": p.t.jumpTitle, onClick: p.onList, children: I.chev })] }), p.canNext && _jsxs("button", { type: "button", className: "ls-nv red", "aria-label": `#${p.nextN}`, onClick: () => step(1), children: [I.chev, _jsxs("small", { children: ["#", p.nextN] })] })] })), desk && leadBtn, !p.ansMsg && (_jsxs(_Fragment, { children: [_jsx("div", { className: "ls-h", children: s.loanTenure }), _jsx("div", { className: "ls-g", style: { gridTemplateColumns: `repeat(${tenures.length}, 1fr)` }, children: [...tenures].reverse().map((y) => (_jsxs("button", { type: "button", className: `ls-box${y === p.pickYears ? ' on' : ''}`, onClick: () => p.onYears(y), children: [_jsx("span", { children: s.years(y) }), _jsxs("b", { children: [_jsx("small", { children: "RM" }), " ", fmt(p.monthlyFor(p.picked.down, y))] })] }, y))) })] })), p.financeable && (_jsxs(_Fragment, { children: [_jsx("div", { className: "ls-h", children: s.deposit }), _jsxs("div", { className: "ls-deprow", children: [p.depRows.map((d) => (_jsx("button", { type: "button", className: `ls-chip${d.key === p.picked.key ? ' on' : ''}`, onClick: () => p.onDeposit(d.key), children: d.key ? `${d.key}%` : '0%' }, d.key))), _jsxs("label", { className: `ls-in ls-in-sm${p.picked.key === 'c' ? ' on' : ''}`, children: [_jsx("span", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", "aria-label": s.typeDeposit, placeholder: s.otherDep, value: p.customDown, onChange: (e) => p.onTypeDeposit(e.target.value), onBlur: p.onCloseDeposit })] })] })] })), _jsxs("div", { className: "ls-figs", children: [showFin && p.fin?.ins && figBox('ins', s.fig.ins, insNow, ncdNow && `NCD ${ncdNow}`), showFin && p.fin?.rate && figBox('rate', s.fig.rate, rateNow, p.fin.rate.basis === 'eir' ? 'EIR' : p.fin.rate.flat), p.price > 0 && figBox('reb', s.fig.reb, Number(rebVal) > 0 ? `RM ${fmt(Number(rebVal))}` : s.none), p.onGift && figBox('gift', s.fig.gift, giftCount ? s.fig.picked(giftCount) : s.none), pop && (desk || fold === 'gift') && pop] }), _jsx("div", { className: "ls-ctlfoot", children: _jsxs("div", { className: "ls-qs", children: [[['compare', I.calc], ...(p.compare ? [['variants', I.cols]] : []), ['specs', I.list], ['docs', I.photo]].map(([k, ic]) => (_jsxs("button", { type: "button", className: `ls-q${sceneOn(k) ? ' on' : ''}`, onClick: () => toggleScene(k), children: [_jsx("span", { className: `t t-${k}`, children: ic }), _jsx("span", { children: s.sc[k][0] })] }, k))), p.contact && _jsxs("button", { type: "button", className: `ls-q${p.showContact ? ' on' : ''}`, "aria-pressed": !!p.showContact, onClick: p.toggleContact, children: [_jsx("span", { className: "t", children: I.mobile }), _jsx("span", { children: s.showContact })] }), desk && p.canFull && _jsxs("button", { type: "button", className: `ls-q${p.isFull ? ' on' : ''}`, "aria-pressed": !!p.isFull, onClick: p.toggleFull, children: [_jsx("span", { className: "t", children: I.monitor }), _jsx("span", { children: s.fullScreen })] })] }) })] }));
    const budgetTab = (() => {
        const pay = B.kind === 'pay';
        const presets = pay ? [2500, 3500, 4000, 6000] : [400, 600, 800, 1000];
        return (_jsxs("div", { className: "ls-sec", children: [_jsxs("div", { className: "ls-g ls-g2", children: [_jsx("button", { type: "button", className: `ls-box row${!pay ? ' on' : ''}`, onClick: () => B.setKind('monthly'), children: s.monthlyBudgetBtn }), _jsx("button", { type: "button", className: `ls-box row${pay ? ' on' : ''}`, onClick: () => B.setKind('pay'), children: s.takeHomeBtn })] }), _jsx("div", { className: "ls-h", children: pay ? s.takeHomeMonth : s.monthlyBudgetBtn }), _jsxs("label", { className: "ls-in", children: [_jsx("span", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", placeholder: "0", value: B.amountText, onChange: (e) => B.setAmount(e.target.value) })] }), _jsx("div", { className: "ls-g ls-g4", children: presets.map((v) => _jsx("button", { type: "button", className: `ls-chip sm${B.amount === v ? ' on' : ''}`, onClick: () => B.setAmount(String(v)), children: fmt(v) }, v)) }), pay && (_jsxs(_Fragment, { children: [_jsx("div", { className: "ls-h", children: s.commitLbl }), _jsxs("label", { className: "ls-in ls-in-sm", children: [_jsx("span", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", placeholder: "0", value: B.commitText, onChange: (e) => B.setCommit(e.target.value) })] })] })), _jsx("div", { className: "ls-h", children: s.deposit }), _jsx("div", { className: "ls-g", style: { gridTemplateColumns: `repeat(${B.downs.length}, 1fr)` }, children: B.downs.map((d) => _jsx("button", { type: "button", className: `ls-chip sm${B.depKey === d ? ' on' : ''}`, onClick: () => B.setDep(d), children: d ? `${d / 1000}k` : s.none }, d)) }), _jsx("div", { className: "ls-h", children: s.loanYears }), _jsx("div", { className: "ls-g ls-g3", children: [5, 7, 9].map((y) => _jsx("button", { type: "button", className: `ls-chip sm${B.years === y ? ' on' : ''}`, onClick: () => B.setYears(y), children: s.years(y) }, y)) }), pay && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "ls-g ls-g2", style: { marginTop: 14 }, children: [_jsx("button", { type: "button", className: `ls-box row${!B.viewerMode ? ' on' : ''}`, onClick: () => B.setView('list'), children: s.list }), _jsx("button", { type: "button", className: `ls-box row${B.viewerMode ? ' on' : ''}`, onClick: () => B.setView('reveal'), children: s.viewer })] }), B.viewerMode && (_jsxs("div", { className: "ls-who", children: [_jsx("label", { className: "ls-in ls-in-sm", children: _jsx("input", { type: "text", value: B.viewer, placeholder: s.viewerPh, onChange: (e) => B.setViewer(e.target.value), onBlur: B.viewerDone }) }), _jsx("button", { type: "button", className: "ls-btn red sm", onClick: B.nextViewer, children: _jsx("span", { children: s.nextViewer }) })] }))] }))] }));
    })();
    // Car | Budget | Docs: the same three screens as Classic's top bar.
    const light = !!p.light;
    const seg = (cls) => (_jsx("div", { className: cls, children: [['cars', s.carTab], ['budget', s.budget], ['docs', s.docsTab]].map(([k, l]) => (_jsx("button", { type: "button", className: p.mode === k ? 'on' : '', onClick: () => setScreen(k), children: l }, k))) }));
    const acts = (_jsxs("span", { className: "acts", children: [_jsx("button", { type: "button", className: "ls-th", onClick: p.onTheme, "aria-label": light ? s.themeDark : s.themeLight, "aria-pressed": light, children: light ? I.moon : I.sun }), _jsx("button", { type: "button", onClick: p.onLang, "aria-label": p.t.langLabel, children: p.lang === 'ms' ? 'BM' : 'EN' }), _jsx("button", { type: "button", "data-adjust-open": "", onClick: p.onAdjust, "aria-label": p.t.adjust, children: I.cog }), p.onExit && _jsx("button", { type: "button", className: "ls-x", onClick: p.onExit, "aria-label": p.t.exit, title: p.t.exit, children: I.x })] }));
    // The car screen's parts, shared by the desktop card and the phone stage.
    const carScreen = (big2) => (_jsxs(_Fragment, { children: [_jsxs("div", { className: "ls-sub ls-brand", children: [_jsxs("span", { className: "ls-n", children: ["#", p.n] }), brandLine] }), title, rebBadge, variantLine && _jsx("div", { className: "ls-sub ls-tagl", style: tDrop ? { top: (desk ? 141 : 122) + tDrop } : undefined, children: variantLine }), _jsx("div", { className: "ls-uline", style: tDrop ? { top: (desk ? 172 : 146) + tDrop } : undefined }), contactCard, _jsx("div", { className: "ls-lbl", children: p.ansMsg ? '' : s.commitment(p.pickYears) }), _jsx("div", { className: "ls-big", children: big2 }), (varChips || colourDots) && _jsxs("div", { className: "ls-opts", ref: optRef, children: [colourDots, varChips] }), _jsx("div", { className: "ls-tiles", children: tiles }), giftRow] }));
    // LIVE-LEAN: price, deposit and total on one line. Interest and insurance sit behind the (i).
    // Without a loan there is no p.working, so the price then comes straight from the car.
    const cell = (...keys) => p.working?.cells.find(([k]) => keys.includes(k))?.[1];
    const moneyLine = p.price > 0 && !p.ansMsg && (_jsxs("div", { className: "ls-line", children: [_jsxs("span", { children: [s.wk.price, " ", _jsx("b", { children: cell('price') || _jsxs(_Fragment, { children: ["RM ", fmt(p.price - (p.colours?.plus || 0))] }) })] }), p.financeable && !showQuick && _jsxs("span", { children: [p.t.deposit, " ", depLabel, " ", _jsxs("b", { children: ["RM ", fmt(p.picked.down)] })] }), cell('total') && _jsxs("span", { children: [s.wk.total, " ", _jsx("b", { children: cell('total') })] }), p.working && (_jsxs("span", { className: `ls-why${why ? ' open' : ''}`, children: [_jsx("button", { type: "button", "aria-expanded": why, "aria-label": p.t.noteInfo, onClick: () => setWhy((v) => !v), children: "i" }), _jsxs("span", { className: "pop", role: "note", children: [_jsxs("span", { children: [s.wk.interest, " ", _jsx("b", { children: cell('interest') })] }), _jsxs("span", { children: [cell('insTyped') ? s.wk.insTyped : s.wk.ins, " ", _jsx("b", { children: cell('ins', 'insTyped') })] }), _jsx("em", { children: p.working.how })] })] }))] }));
    // LIVE-QUICK: tap a box, type, done. Each box writes the SAME state as the controller's field (LivePresenter's
    // typeDeposit / insurance / rebate handlers), so the monthly, the years and the total follow as you type.
    const quickBox = ({ id, label, note, value, shown, onFocus, onChange, onBlur }) => (_jsxs("label", { className: `ls-qbox k-${id}`, children: [_jsxs("span", { className: "cap", children: [label, note && _jsx("small", { children: note })] }), _jsxs("span", { className: "val", children: [_jsx("s", { children: "RM" }), _jsx("input", { type: "text", inputMode: "numeric", enterKeyHint: "done", autoComplete: "off", "aria-label": label, value: value, placeholder: shown, style: { width: `${Math.max(1, (value || shown).length)}ch` }, onFocus: (e) => { const el = e.target; setTyping(id); onFocus?.(); requestAnimationFrame(() => el.select()); }, onChange: (e) => onChange(e.target.value), onBlur: () => { setTyping(null); onBlur?.(); }, onKeyDown: (e) => { if (e.key === 'Enter' || e.key === 'Escape') {
                            e.preventDefault();
                            e.currentTarget.blur();
                        } } })] })] }, id));
    // A typed figure reads with its comma until the box is tapped again.
    const asMoney = (id, raw) => (typing === id || raw === '' ? String(raw) : fmt(raw));
    const ncdOn = Number(p.fin?.ncd?.value) > 0;
    const quickRow = showQuick && !ovKind && (_jsxs("div", { className: "ls-quick", children: [p.financeable && p.fin?.ins && quickBox({
                id: 'ins', label: p.fin.ins.typed || ncdOn ? s.wk.insTyped : s.wk.ins, note: ncdOn ? `NCD ${ncdNow}` : null,
                value: asMoney('ins', p.fin.ins.text), shown: Number(p.fin.ins.placeholder) > 0 ? fmt(p.fin.ins.placeholder) : '-',
                onChange: p.fin.ins.onChange,
            }), p.financeable && quickBox({
                id: 'dep', label: s.deposit, note: p.picked.down > 0 ? depLabel : null,
                value: typing === 'dep' ? (p.picked.key === 'c' ? p.customDown : '') : fmt(p.picked.down), shown: fmt(p.picked.down),
                onChange: p.onTypeDeposit, onBlur: p.onCloseDeposit,
            }), quickBox({
                id: 'reb', label: s.fig.reb,
                value: asMoney('reb', Number(rebVal) > 0 || typing === 'reb' ? rebVal : ''), shown: '0',
                onFocus: p.onRebateFocus, onChange: p.onRebate, onBlur: p.onRebateBlur,
            })] }));
    // ---------- desktop: the 1080x718 board ----------
    if (desk) {
        return (_jsxs("div", { className: `ls ls-desk keep-alpha${light ? ' ls-light' : ''}${hasGifts ? ' ls-gifts' : ''}`, ref: wrapRef, children: [_jsxs("style", { children: [CSS, GIFT_CSS] }), _jsxs("div", { className: "ls-board", style: { width: bw, '--cw': `${cw}px`, transform: `translate(-50%, -50%) scale(${scale})` }, children: [_jsxs("div", { className: "ls-card", children: [!isB && (_jsxs(_Fragment, { children: [_jsx("div", { className: "ls-spot", style: spotStyle }), _jsx("div", { className: "ls-floor", style: floorStyle }), hero] })), p.onLook && (_jsxs("button", { type: "button", className: "ls-look", onClick: p.onLook, "aria-label": `${p.t.lookLabel}: ${p.t.lookClassic}`, children: [I.layout, p.t.lookClassic] })), isB ? (_jsxs(_Fragment, { children: [contactCard, _jsxs("div", { className: "ls-bscr", children: [_jsx("div", { className: "ls-eyb", children: s.whatFits }), budgetScreen()] })] })) : (_jsxs(_Fragment, { children: [carScreen(big), moneyLine, ctaLine, overlay] }))] }), _jsxs("div", { className: "ls-panel", children: [_jsxs("div", { className: "ls-head", children: [_jsx("i", { className: "mk" }), _jsx("b", { children: s.title }), _jsxs("span", { className: "conn", children: [I.conn, _jsx("em", { children: s.connected })] }), acts] }), seg('ls-tabs'), _jsx("div", { className: "ls-pbody", children: isB ? budgetTab : controlTab })] })] })] }));
    }
    // ---------- phone: ONE stage, controls slide up under it ----------
    return (_jsxs("div", { className: `ls ls-phone ls-mctl keep-alpha${light ? ' ls-light' : ''}${hasGifts ? ' ls-gifts' : ''}${showQuick ? ' ls-quickon' : ''}`, children: [_jsxs("style", { children: [CSS, GIFT_CSS] }), _jsxs("div", { className: "ls-ptop", children: [_jsx("i", { className: "mk" }), seg('ls-seg'), acts] }), _jsx("div", { className: "ls-parea", ref: wrapRef, children: _jsxs("div", { className: "ls-pstage", style: { width: pw, '--pw': `${pw}px`, transform: `translate(-50%, calc(-50% - ${kbUp}px)) scale(${scale})` }, children: [!isB && (_jsxs(_Fragment, { children: [_jsx("div", { className: "ls-spot" }), _jsx("div", { className: "ls-floor", style: floorStyle }), hero] })), isB ? (_jsxs(_Fragment, { children: [contactCard, _jsxs("div", { className: "ls-bscr", children: [_jsx("div", { className: "ls-eyb", children: s.whatFits }), budgetScreen()] })] })) : (_jsxs(_Fragment, { children: [carScreen(big), moneyLine, ctaLine, quickRow, overlay] }))] }) }), sheet && (_jsxs("div", { className: "ls-sheet", children: [_jsxs("div", { className: "ls-shh", children: [_jsx("b", { children: isB ? s.budgetSet : s.control }), !isB && leadBtn, _jsxs("button", { type: "button", className: "ls-shx", onClick: () => setSheet(false), "aria-label": s.close, children: [I.x, _jsx("span", { children: s.close })] })] }), _jsx("div", { className: "ls-mbody", children: isB ? budgetTab : controlTab })] })), _jsxs("nav", { className: "ls-nav", children: [_jsxs("button", { type: "button", disabled: !p.canNext, onClick: () => step(-1), children: [I.chevL, _jsx("span", { children: p.canNext ? `#${p.prevN}` : s.prevVehicle })] }), _jsxs("button", { type: "button", className: sheet ? 'on' : '', onClick: () => setSheet((v) => !v), children: [I.sliders('currentColor'), _jsx("span", { children: s.control })] }), p.onList && _jsxs("button", { type: "button", onClick: p.onList, children: [I.layers('currentColor'), _jsx("span", { children: s.carList })] }), _jsxs("button", { type: "button", className: "go", disabled: !p.canNext, onClick: () => step(1), children: [_jsx("span", { children: p.canNext ? `#${p.nextN}` : '' }), I.chev] })] })] }));
}
const CSS = `.ls { position: absolute; inset: 0; background: #05070c; color: #fff; font-family: var(--xd-font-body, Outfit, system-ui, sans-serif); overflow: hidden; -webkit-font-smoothing: antialiased; }
.ls *, .ls *::before, .ls *::after { box-sizing: border-box; }
:where(.ls) button { font: inherit; color: inherit; border: 0; background: none; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.ls button:active { transform: scale(.97); }
.ls svg { display: block; flex: none; }
.ls input { font-size: max(16px, 1em); }
/* ---------- shared audience parts ---------- */
.ls-spot { position: absolute; background: radial-gradient(ellipse at 52% 52%, rgba(120,135,170,.30) 0, rgba(60,70,95,.14) 42%, transparent 70%); pointer-events: none; }
.ls-floor { position: absolute; background: radial-gradient(ellipse at center, rgba(0,0,0,.65) 0, transparent 70%); filter: blur(4px); pointer-events: none; }
.ls-hero { position: absolute; object-fit: contain; filter: drop-shadow(0 18px 18px rgba(0,0,0,.35)); animation: ls-in .35s ease-out both; pointer-events: none; }
/* An ordinary (opaque) photo: framed, with its edges faded into the stage. */
.ls-carcrop { position: absolute; overflow: hidden; pointer-events: none; filter: drop-shadow(0 18px 18px rgba(0,0,0,.35)); animation: ls-in .35s ease-out both; }
.ls-carcrop img { position: absolute; max-width: none; background: transparent !important; }
.ls-hero.ls-photo { object-fit: cover; border-radius: 18px; filter: none; -webkit-mask-image: radial-gradient(ellipse 72% 70% at 50% 50%, #000 60%, transparent 100%); mask-image: radial-gradient(ellipse 72% 70% at 50% 50%, #000 60%, transparent 100%); }
/* ---------- LIGHT theme (owner, 2026-12-07): same layout, white stage, ink words. Only colours change. ---------- */
.ls-light { background: #eef0f4; color: #0f1115; }
.ls-light .ls-board { background: #e3e6ec; }
.ls-light .ls-desk .ls-card, .ls-light.ls-desk .ls-card { background: linear-gradient(180deg, #ffffff 0%, #f6f7fa 45%, #eceef3 100%); border-color: rgba(15,17,21,.12); }
.ls-light .ls-pstage { background: linear-gradient(180deg, #ffffff 0, #f4f5f8 45%, #e9ebf0 100%); }
.ls-light .ls-spot { background: radial-gradient(ellipse at 52% 52%, rgba(120,135,170,.22) 0, rgba(120,135,170,.08) 42%, transparent 70%); }
.ls-light .ls-floor { background: radial-gradient(ellipse at center, rgba(0,0,0,.28) 0, transparent 70%); }
.ls-light .ls-hero, .ls-light .ls-carcrop { filter: drop-shadow(0 16px 16px rgba(0,0,0,.22)); }
.ls-light .ls-sub, .ls-light .ls-logo, .ls-light .ls-lbl, .ls-light .ls-big small, .ls-light .ls-eyb { color: #4b5160; }
.ls-light .ls-n { color: #fff; }
.ls-light .ls-hrv, .ls-light .ls-big, .ls-light .ls-bbig, .ls-light .ls-brow .nm b { color: #0f1115; }
.ls-light .ls-big .rm, .ls-light .ls-bbig .rm { color: #3b4150; }
.ls-light .ls-vc, .ls-light .ls-tile, .ls-light .ls-brow { background: #fff !important; border-color: rgba(15,17,21,.16) !important; color: #2a2f3a; box-shadow: 0 1px 3px rgba(15,17,21,.08); }
.ls-light .ls-vc.on { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; border-color: color-mix(in srgb, var(--lp-a) 62%, #fff) !important; color: #fff; }
.ls-light .ls-tile .y { color: #4b5160; } .ls-light .ls-tile .p { color: #0f1115; }
.ls-light .ls-tile.hot { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; border-color: var(--lp-a2) !important; }
.ls-light .ls-tile.hot .y, .ls-light .ls-tile.hot .p { color: #fff; }
.ls-light .ls-book small { color: #4b5160; }
.ls-light .ls-book::before, .ls-light .ls-book::after { background: linear-gradient(90deg, transparent, rgba(15,17,21,.3)); }
.ls-light .ls-ov, .ls-light .ls-bscr { background: #fff; border-color: rgba(15,17,21,.14); }
.ls-light .ls-bscr { background: linear-gradient(180deg, #ffffff 0, #f4f5f8 100%); }
.ls-light .ls-ov small, .ls-light .ls-ov .row span:first-child, .ls-light .ls-ov th, .ls-light .ls-ov .note, .ls-light .ls-bk, .ls-light .ls-bnote, .ls-light .ls-mute, .ls-light .ls-eh, .ls-light .ls-bset, .ls-light .ls-bempty { color: #4b5160; }
.ls-light .ls-ov .row, .ls-light .ls-ov td, .ls-light .ls-ov th { border-color: rgba(15,17,21,.1); }
.ls-light .ls-ov .g { background: #f4f5f8; border-color: rgba(15,17,21,.1); } .ls-light .ls-ov .g span { color: #3b4150; }
.ls-light .ls-ov li, .ls-light .ls-priv, .ls-light .ls-bcom { background: #eef0f4; color: #3b4150; }
.ls-light .ls-bset b, .ls-light .ls-bsub, .ls-light .ls-lad { color: #2a2f3a; } .ls-light .ls-lad.on { color: #0f1115; }
.ls-light .ls-ain, .ls-light .ls-bcom input { color: #0f1115; border-bottom-color: rgba(15,17,21,.35); }
.ls-light .ls-bkind button { background: #eef0f4 !important; color: #3b4150 !important; } .ls-light .ls-bkind button.on { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; color: #fff !important; }
.ls-light .ls-brow .lg, .ls-light .ls-best .lg { background: #eef0f4; } .ls-light .bn { background: #e3e6ec; color: #2a2f3a; }
.ls-light .ls-brow .nm > span:not(.ls-dsr), .ls-light .ls-brow .mo > span { color: #4b5160; }
.ls-light .ls-cols .ls-cx, .ls-light .ls-cx { color: #2a2f3a; }
.ls-light .ls-cd { border-color: rgba(15,17,21,.3) !important; }
.ls-light .ls-cd.on { border-color: #0f1115 !important; }
.ls-light .ls-look { color: #2a2f3a; background: rgba(15,17,21,.06); border-color: rgba(15,17,21,.16); } .ls-light .ls-look:hover { background: rgba(15,17,21,.12); }
/* controller (desktop panel + phone sheet) */
.ls-light .ls-panel { background: linear-gradient(#ffffff, #f4f5f8); border-color: rgba(15,17,21,.14); }
.ls-light .ls-head .conn { background: #dcf5ea; border-color: #129a68; color: #0a7a52; }
.ls-light .ls-head .acts button:hover { background: rgba(15,17,21,.08); }
.ls-light .ls-tabs, .ls-light .ls-seg, .ls-light .ls-veh, .ls-light .ls-in, .ls-light .ls-sw2, .ls-light .ls-ncd button, .ls-light .ls-tg, .ls-light .ls-sc, .ls-light .ls-bcom { background: #eef0f4 !important; }
.ls-light .ls-tabs button, .ls-light .ls-seg button { color: #4b5160 !important; } .ls-light .ls-tabs button.on { background: #fff; color: #0f1115; box-shadow: 0 1px 3px rgba(15,17,21,.12); }
.ls-light .ls-veh .tx span, .ls-light .ls-in > span, .ls-light .ls-ncd span, .ls-light .ls-sc b { color: #5a6070; }
.ls-light .ls-in input { color: #0f1115; } .ls-light .ls-in input::placeholder { color: #8a909e; }
.ls-light .ls-box, .ls-light .ls-chip { background: #fff !important; border-color: rgba(15,17,21,.16) !important; color: #2a2f3a; box-shadow: 0 1px 3px rgba(15,17,21,.08); }
.ls-light .ls-box.on, .ls-light .ls-chip.on { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; color: #fff; }
.ls-light .ls-sw2 button, .ls-light .ls-ncd button { color: #3b4150; } .ls-light .ls-sw2 button.on, .ls-light .ls-ncd button.on { background: var(--lp-a); color: #fff; }
.ls-light .ls-btn.out { border-color: rgba(15,17,21,.4) !important; color: #0f1115; }
.ls-light .ls-q { color: #2a2f3a; } .ls-light .ls-q .t { border-color: rgba(15,17,21,.14); }
.ls-light .ls-warn { color: #9a6700; }
.ls-light .sw.off { background: #b8bdc9; }
/* phone chrome */
.ls-light.ls-mctl, .ls-light .ls-ptop { background: #eef0f4; border-bottom-color: rgba(15,17,21,.1); }
.ls-light .ls-nav { background: linear-gradient(#ffffff, #eceef3); border-top-color: rgba(15,17,21,.1); }
.ls-light .ls-nav button { color: #5a6070 !important; } .ls-light .ls-nav button.on { color: #0f1115 !important; }
.ls-light .ls-nav button:first-child { background: #fff !important; color: #0f1115 !important; box-shadow: 0 1px 3px rgba(15,17,21,.12); }
.ls-light .ls-nav button.go { color: #fff !important; }
.ls-light .ls-sheet { background: #fff; border-top-color: rgba(15,17,21,.14); box-shadow: 0 -10px 30px rgba(15,17,21,.18); }
.ls-light .ls-shx, .ls-light .ls-ovx { background: #e3e6ec !important; }
.ls-light .ls-shx svg, .ls-light .ls-ovx svg, .ls-light .ls-poph svg { stroke: #0f1115; }
.ls-light .acts svg, .ls-light .ls-look svg { filter: invert(1) brightness(.2); }
.ls-light .ls-ncd button.on { background: var(--lp-a) !important; color: #fff; }
.ls-light .ls-tile.hot .y { color: #fff; }
.ls-light .ls-head > b { color: #0f1115; }
.ls-light .ls-hrv, .ls-light .ls-big, .ls-light .ls-bbig, .ls-light .ls-big *, .ls-light .ls-bbig * { text-shadow: none !important; }
.ls-th { color: inherit; }
@keyframes ls-in { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: none; } }
.ls-pill { position: absolute; height: 28px; border-radius: 14px; display: flex; align-items: center; gap: 6px; font-weight: 700; font-size: 13px; padding: 0 12px; }
.ls-look { position: absolute; right: 16px; top: 14px; z-index: 2; height: 30px; padding: 0 12px 0 10px; border-radius: 15px; display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 700; color: #e8eaf0; background: rgba(255,255,255,.09); border: 1px solid rgba(255,255,255,.16); cursor: pointer; }
.ls-look:hover { background: rgba(255,255,255,.16); }
.ls-logo { position: absolute; display: flex; align-items: center; gap: 5px; font-weight: 900; letter-spacing: .02em; }
.ls-logo b { display: block; width: 10px; height: 18px; background: var(--lp-a); transform: skew(-20deg); flex: none; }
.ls-sub { position: absolute; font-weight: 600; letter-spacing: .5em; font-size: 15px; color: #e8eaf0; white-space: nowrap; }
.ls-brand { display: flex; align-items: center; gap: 12px; }
.ls-n { letter-spacing: .02em; font-weight: 800; font-size: 14px; background: var(--lp-a); color: #fff; border-radius: 7px; padding: 2px 8px; }
.ls-hrv { position: absolute; font-weight: 900; letter-spacing: -.01em; line-height: 1; transform: scaleX(1.3); transform-origin: left; text-shadow: 0 4px 18px rgba(0,0,0,.5); white-space: nowrap; }
.ls-uline { position: absolute; height: 2px; background: linear-gradient(90deg, var(--lp-a), transparent); }
.ls-lbl { position: absolute; font-weight: 800; color: #aeb4c2; white-space: nowrap; }
.ls-big { position: absolute; display: flex; align-items: baseline; gap: 6px; font-weight: 800; letter-spacing: -.02em; text-shadow: 0 3px 14px rgba(0,0,0,.55); white-space: nowrap; font-variant-numeric: tabular-nums; }
.ls-big .n { line-height: 1; letter-spacing: .01em; display: inline-block; }
.ls-big small { font-weight: 600; color: #b8bdc9; margin-left: 2px; }
.ls-msg { font-size: 22px; font-weight: 700; font-style: normal; white-space: normal; }
.ls-tiles { position: absolute; display: flex; gap: 12px; }
.ls-vars { position: absolute; display: flex; flex-wrap: wrap; gap: 7px; z-index: 3; }
.ls-vc { flex: none; height: 32px; padding: 0 14px !important; border-radius: 16px; background: linear-gradient(#1c212c, #141821) !important; border: 1.5px solid rgba(255,255,255,.12) !important; color: #d5d9e3; font-size: 13px; font-weight: 800; white-space: nowrap; }
.ls-vc.on { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; border-color: color-mix(in srgb, var(--lp-a) 62%, #fff) !important; color: #fff; box-shadow: 0 0 10px rgba(var(--lp-rgb),.75), 0 0 26px rgba(var(--lp-rgb),.45), inset 0 0 8px rgba(255,255,255,.12); }
.ls-tile { position: relative; flex: 1; padding-top: 7px !important; border-radius: 12px; background: linear-gradient(#1a1f2b, #12161f); border: 1.5px solid rgba(255,255,255,.12) !important; text-align: center; font-weight: 600; display: flex; flex-direction: column; align-items: center; justify-content: center; transition: background .25s, box-shadow .25s; }
.ls-tile .y { font-size: 13px; letter-spacing: .06em; color: #c9cdd8; }
.ls-tile .p { font-size: 20px; font-weight: 800; color: #fff; font-variant-numeric: tabular-nums; }
.ls-tile .p s { font-size: 14px; text-decoration: none; font-weight: 700; margin-right: 3px; }
.ls-tile.hot { background: linear-gradient(color-mix(in srgb, var(--lp-a) 70%, #000), color-mix(in srgb, var(--lp-a) 42%, #000)); border-color: color-mix(in srgb, var(--lp-a) 62%, #fff) !important; box-shadow: 0 0 16px rgba(var(--lp-rgb),.45), inset 0 0 14px rgba(var(--lp-rgb),.18); }
.ls-tile.hot .y { color: #fff; }
.ls-book { position: absolute; left: 0; right: 0; text-align: center; font-weight: 800; font-size: 15px; letter-spacing: .01em; text-transform: uppercase; }
.ls-book::before, .ls-book::after { content: ""; position: absolute; top: 10px; height: 1px; width: 170px; background: linear-gradient(90deg, transparent, rgba(255,255,255,.35)); }
.ls-book::before { left: 30px; } .ls-book::after { right: 30px; transform: scaleX(-1); }
.ls-book small { display: block; margin-top: 2px; font-size: 10px; font-weight: 700; letter-spacing: .06em; color: #aab0be; }
.ls-contact { position: absolute; z-index: 4; display: flex; align-items: center; gap: 11px; min-width: 0; }
.ls-contact .ph { flex: none; width: 58px; height: 58px; border-radius: 34%; overflow: hidden; border: 2px solid var(--lp-a); display: grid; place-items: center; }
.ls-contact .ph img { width: 100%; height: 100%; object-fit: cover; }
.ls-contact .ph i { font-style: normal; font-size: 24px; font-weight: 800; }
.ls-contact .tx { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; white-space: nowrap; }
.ls-contact .tx > * { overflow: hidden; text-overflow: ellipsis; }
.ls-contact small { font-size: 10px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #aab0be; }
.ls-contact b { font-size: 14px; font-weight: 700; }
.ls-contact .tx > span { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
.ls-light .ls-contact small { color: #4b5160; }
/* Phone, beside the model name: smaller, and a long seller name takes a second line. The number is never cut. */
.ls-contact.side { gap: 8px; }
.ls-contact.side .ph { width: 44px; height: 44px; }
.ls-contact.side .ph i { font-size: 19px; }
.ls-contact.side .tx { max-width: 134px; }
.ls-contact.side small { font-size: 9px; letter-spacing: .12em; }
.ls-contact.side b { font-size: 12.5px; white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: anywhere; }
.ls-contact.side .tx > span { font-size: 16px; text-overflow: clip; overflow: visible; }
/* on the Budget screen it sits small in the strip above the list */
.ls-contact.bud .ph { width: 40px; height: 40px; }
.ls-contact.bud small { display: none; }
.ls-contact.bud .tx > span { font-size: 15px; }
/* scene overlay */
.ls-ov { position: absolute; z-index: 5; border-radius: 18px; background: rgba(8,10,16,.97); border: 1px solid rgba(255,255,255,.12); backdrop-filter: blur(10px); padding: 22px 28px; overflow: hidden; animation: ls-ov .3s ease-out both; }
@keyframes ls-ov { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.ls-ov small { color: #aab0be; font-size: 12px; letter-spacing: .12em; font-weight: 700; }
.ls-ov h2 { margin: 2px 0 6px; font-size: 30px; font-weight: 900; line-height: 1.1; }
.ls-ov .row { display: flex; justify-content: space-between; gap: 30px; padding: 11px 4px; border-bottom: 1px solid rgba(255,255,255,.08); font-size: 16px; font-weight: 600; }
.ls-ov .row span:first-child { color: #aab0be; flex: none; }
.ls-ov .row span:last-child { text-align: right; font-weight: 800; }
/* Variant comparison: the screen brings its own colours (LiveCompare), the box only scrolls. */
.ls-ov.ls-ov-cmp { display: flex; flex-direction: column; padding: 14px 10px; background: #22252d; } .ls-light .ls-ov.ls-ov-cmp { background: #fff; }
.ls-ov-cmp .lvc { min-height: 0; overflow-y: auto; }
.ls-ov-cmp .lvc > * { flex-shrink: 0; }
.ls-ov-cmp .lvc-head { padding: 0 48px 0 0; }
.ls-ov table { border-collapse: collapse; width: 100%; margin-top: 12px; font-size: 17px; }
.ls-ov td, .ls-ov th { padding: 12px 6px; text-align: center; border-bottom: 1px solid rgba(255,255,255,.08); font-weight: 700; font-variant-numeric: tabular-nums; }
.ls-ov th { color: #aab0be; font-size: 12px; letter-spacing: .08em; }
.ls-ov td.sel { background: rgba(var(--lp-rgb),.28); color: #fff; border-radius: 6px; }
.ls-ov .gift { display: flex; gap: 14px; margin-top: 18px; }
.ls-ov .g { flex: 1; border-radius: 14px; padding: 18px; background: linear-gradient(#1c212c, #12161f); border: 1px solid rgba(255,255,255,.1); }
.ls-ov .g b { display: block; font-size: 30px; font-weight: 900; color: color-mix(in srgb, var(--lp-a) 62%, #fff); margin-bottom: 6px; overflow-wrap: anywhere; }
.ls-ov .g span { font-size: 13px; color: #cfd3de; }
.ls-ov .note { margin: 14px 0 0; font-size: 11px; color: #8b92a1; line-height: 1.4; }
.ls-dk { display: flex; gap: 8px; margin: 6px 0 10px; }
.ls-dk button { flex: 1; height: 34px; border-radius: 10px !important; background: #1a1f2b !important; font-weight: 700; font-size: 13px; }
.ls-dk button[aria-pressed="true"] { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; }
.ls-priv { margin: 0 0 10px; padding: 8px 12px; border-radius: 10px; background: rgba(255,255,255,.08); font-size: 13px; font-weight: 700; }
.ls-ov ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
.ls-ov li { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 10px; background: #171b24; font-size: 15px; font-weight: 700; }
.ls-ov li i { flex: none; width: 24px; height: 24px; border-radius: 50%; background: var(--lp-a); display: grid; place-items: center; font-style: normal; font-size: 12px; }
/* budget audience */
.ls-bscr { position: absolute; z-index: 2; background: linear-gradient(180deg, #141824 0, #0d1018 38%, #0a0d14 100%); overflow: hidden; display: flex; flex-direction: column; }
.ls-bscr > * { flex: none; }
.ls-bscr > .ls-bcols { flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.25) transparent; align-items: start; padding-right: 4px; }
.ls-eyb { font-size: 12px; letter-spacing: .34em; font-weight: 700; color: #aeb4c2; }
.ls-bk { margin-top: 10px; font-size: 13px; font-weight: 800; letter-spacing: .22em; color: #9aa1b0; }
.ls-bkind { display: flex; gap: 6px; margin: 10px 0 2px; }
.ls-bkind button { height: 28px; padding: 0 12px !important; border-radius: 14px; background: #1a1f2b !important; font-size: 12px; font-weight: 700; color: #aab0be !important; }
.ls-bkind button.on { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; color: #fff !important; }
.ls-ain { min-width: 2ch; max-width: 100%; padding: 0 4px; border: 0; border-bottom: 2px dashed rgba(255,255,255,.35); outline: 0; background: transparent; color: #fff; font: inherit; font-size: 1em !important; font-weight: 800; }
.ls-ain:focus { border-bottom-color: var(--lp-a); }
.ls-ain::placeholder { color: rgba(255,255,255,.35); }
.ls-bcom { display: inline-flex; align-items: center; gap: 6px; margin: 2px 0 4px; padding: 0 10px; height: 34px; border-radius: 10px; background: #171b24; font-size: 12px; color: #aab0be; font-weight: 700; }
.ls-bcom b { color: #8e95a5; font-size: 11px; }
.ls-bcom input { width: 90px; border: 0; outline: 0; background: transparent; color: #fff; font: inherit; font-size: 16px; font-weight: 800; }
.ls-bbig { display: flex; align-items: baseline; gap: 4px; font-size: 56px; font-weight: 800; line-height: 1.1; text-shadow: 0 3px 14px rgba(0,0,0,.5); white-space: nowrap; font-variant-numeric: tabular-nums; }
.ls-bbig .rm { font-size: 24px; } .ls-bbig small { font-size: 19px; font-weight: 600; color: #b8bdc9; margin-left: 8px; }
.ls-bsub { font-size: 12px; color: #c9cdd8; } .ls-bsub b { color: #fff; }
.ls-bset { position: absolute; right: 30px; top: 12px; font-size: 11px; color: #aab0be; text-align: right; line-height: 1.5; }
.ls-bset b { color: #d5d9e3; }
.ls-bcols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; margin-top: 14px; }
.ls-bcols > div, .ls-rv > div { min-width: 0; }
.ls-bh { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 800; letter-spacing: .04em; margin-bottom: 8px; }
.ls-bh em { font-style: normal; color: #7f8696; font-weight: 600; }
.ls-bh i, .ls-lad i { width: 9px; height: 9px; border-radius: 50%; display: block; flex: none; }
.st-fit { background: #6ccf93; } .st-near { background: #e0b04a; } .st-over { background: #e06a62; }
.ls-bh .st-over { margin-left: 8px; }
.ls-brow { width: 100%; min-height: 86px; margin-bottom: 8px; border-radius: 12px; background: linear-gradient(#1a1f2b, #13171f) !important; border: 1px solid rgba(255,255,255,.09) !important; display: flex; align-items: center; gap: 11px; padding: 7px 12px 7px 7px !important; text-align: left; }
.ls-brow.dim { opacity: .8; }
.ls-brow .ls-dsr { display: inline-block; align-self: flex-start; margin-top: 4px; padding: 3px 9px; border-radius: 999px; font-size: 12px; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ls-brow .ls-dsr.st-fit { background: rgba(108,207,147,.16); color: #6ccf93; } .ls-brow .ls-dsr.st-near { background: rgba(224,176,74,.16); color: #e0b04a; } .ls-brow .ls-dsr.st-over { background: rgba(224,106,98,.16); color: #ee7f78; }
.ls-brow .lg { width: 96px; height: 70px; border-radius: 10px; background: #1b202b; position: relative; overflow: hidden; flex: none; }
.ls-brow .lg img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ls-best .lg { width: 64px; height: 44px; border-radius: 9px; background: #1b202b; position: relative; overflow: hidden; flex: none; }
.ls-best .lg img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ls-brow .nm { flex: 1; min-width: 0; line-height: 1.2; display: flex; flex-direction: column; align-items: flex-start; }
.ls-brow .nm b { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; font-size: 14.5px; font-weight: 700; white-space: normal; overflow: hidden; }
.ls-brow .nm .fx { display: block; margin-top: 2px; font-size: 11px; color: #e0b04a; font-weight: 700; }
.ls-brow .nm > span:not(.ls-dsr) { font-size: 12px; color: #9aa1b0; font-weight: 500; }
.ls-brow .mo { text-align: right; line-height: 1.15; flex: none; }
.ls-brow .mo b { display: block; font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.ls-brow .mo > span { font-size: 10.5px; color: #aab0be; font-weight: 600; }
.bn { font-size: 10px; background: #252a36; border-radius: 6px; padding: 1px 5px; margin-right: 6px; font-weight: 800; color: #d5d9e3; }
.ls-bnote { margin-top: 10px; font-size: 9.5px; line-height: 1.35; color: #7f8696; font-weight: 500; }
.ls-bempty { margin: 24px 0 0; max-width: 560px; font-size: 16px; color: #aab0be; font-weight: 600; line-height: 1.4; }
.ls-mute { font-size: 12px; color: #7f8696; line-height: 1.4; }
.ls-vh { margin-top: 12px; font-size: 22px; font-weight: 800; line-height: 1.2; }
.ls-rv { display: grid; grid-template-columns: 340px 1fr; gap: 24px; margin-top: 14px; }
.ls-eh { font-size: 11px; letter-spacing: .2em; font-weight: 800; color: #9aa1b0; margin: 4px 0 8px; }
.ls-best { width: 100%; display: grid !important; grid-template-columns: 84px 1fr; gap: 6px 12px; align-items: center; padding: 14px 16px !important; margin-bottom: 14px; border-radius: 16px; background: linear-gradient(color-mix(in srgb, var(--lp-a) 70%, #000), color-mix(in srgb, var(--lp-a) 42%, #000)) !important; border: 1.5px solid color-mix(in srgb, var(--lp-a) 62%, #fff) !important; box-shadow: 0 0 18px rgba(var(--lp-rgb),.4); text-align: left; }
.ls-best .lg { width: 84px; height: 60px; background: rgba(0,0,0,.28); }
.ls-best .t { font-size: 14px; font-weight: 700; line-height: 1.25; } .ls-best .t small { font-size: 11px; color: #f0c9c6; font-weight: 500; }
.ls-best .m { grid-column: 1 / -1; font-size: 34px; font-weight: 800; } .ls-best .m small { font-size: 12px; color: #f0c9c6; font-weight: 600; font-style: normal; }
.ls-best.none { display: flex !important; align-items: center; justify-content: center; min-height: 110px; background: #171b24 !important; border: 0 !important; box-shadow: none; color: #aab0be; font-weight: 700; }
.ls-lad { height: 30px; margin-bottom: 4px; display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: #c9cdd8; }
.ls-lad.on { color: #fff; font-weight: 800; }
.ls-lad .bn { margin: 0; } .ls-lad .nm { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ls-lad > span:last-child { font-variant-numeric: tabular-nums; }
/* ---------- desktop board ---------- */
.ls-board { position: absolute; left: 50%; top: 50%; width: 1080px; height: 628px; background: #0a0d14; transform-origin: center; }
.ls-desk .ls-card { position: absolute; left: 9px; top: 10px; width: var(--cw); height: 610px; border-radius: 22px; overflow: hidden; border: 1.5px solid rgba(255,255,255,.14); background: linear-gradient(180deg, #1b2030 0%, #12161f 40%, #0b0e15 100%); }
.ls-desk .ls-spot { left: 150px; top: -40px; width: 640px; height: 420px; }
.ls-desk .ls-floor { left: 250px; top: 298px; width: 470px; height: 40px; }
.ls-desk .ls-hero { left: 168px; top: -20px; width: 600px; height: 450px; }
.ls-desk .ls-hero.ls-photo { left: 250px; top: 46px; width: 470px; height: 280px; }
.ls-desk.ls-gifts .ls-hero.ls-photo { height: 190px; }
.ls-desk .ls-brand { left: 37px; }
.ls-desk .ls-hrv { left: 37px; }
.ls-hrv2 { display: inline-block; } .ls-hrv2 > span { display: block; }
.ls-desk .ls-tagl { left: 37px; font-size: 14px; letter-spacing: .42em; }
.ls-desk .ls-uline { left: 37px; width: 52px; }
.ls-desk .ls-lbl { font-size: 13.5px; letter-spacing: .11em; }
.ls-desk .ls-big { right: 30px; }
.ls-desk .ls-big .rm { font-size: 24px; } .ls-desk .ls-big .n { font-size: 56px; } .ls-desk .ls-big small { font-size: 19px; }
.ls-desk .ls-cd { width: 20px; height: 20px; }
.ls-desk .ls-cx { font-size: 11.5px; white-space: nowrap; margin-left: 4px; }
.ls-pstage .ls-cols { left: 20px; top: 424px; width: calc(var(--pw) - 40px); margin-top: 0; }
.ls-desk .ls-opts { position: absolute; width: 285px; transform: translateY(-100%); display: flex; flex-direction: column; align-items: flex-end; gap: 8px; z-index: 3; }
.ls-desk .ls-opts .ls-cols, .ls-desk .ls-opts .ls-vars { position: static; width: auto; margin: 0; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.ls-desk .ls-opts .ls-vc { height: 28px; padding: 0 11px !important; font-size: 12px; }
/* Variants: 3 a row, so 6 is two rows (owner, 2026-12-08: the S70's six stacked three deep). A long name
wraps inside its pill. The block reaches further left (it was 440..725) so three pills fit. */
.ls-desk .ls-opts { width: 345px; }
.ls-desk .ls-opts .ls-vars { grid-template-columns: repeat(var(--vcols, 3), minmax(0, 112px)); }
.ls-desk .ls-opts .ls-vc { height: auto; min-height: 28px; padding: 4px 8px !important; line-height: 1.15; text-align: center; overflow-wrap: anywhere; }
.ls-desk .ls-opts .ls-cols { flex-wrap: nowrap; }
.ls-desk .ls-opts .ls-cx { width: 118px; flex: none; white-space: normal; line-height: 1.15; flex-direction: column; align-items: flex-start; gap: 1px; }
.ls-ratebox { display: flex; gap: 8px; align-items: center; margin-top: 5px; }
.ls-ratebox .ls-in { flex: 1; margin-top: 0; } .ls-in-rate input { padding: 0 30px 0 12px; } .ls-in-rate .pc { left: auto; right: 12px; }
.ls-sw2 { display: flex; border-radius: 10px; background: #171b24; padding: 3px; gap: 3px; }
.ls-sw2 button { height: 28px; padding: 0 12px; border-radius: 8px; font-size: 12px; font-weight: 800; color: #aeb4c2; }
.ls-sw2 button.on { background: var(--lp-a); color: #fff; }
.ls-warn { margin-top: 5px; font-size: 11px; line-height: 1.3; color: #fcd34d; }
.ls-ncd { display: flex; gap: 4px; align-items: center; margin-top: 6px; flex-wrap: wrap; }
.ls-ncd span { font-size: 11px; font-weight: 800; color: #8e95a5; margin-right: 2px; }
.ls-ncd button { height: 28px; padding: 0 9px; border-radius: 8px; background: #171b24; font-size: 12px; font-weight: 700; color: #cfd3de; }
.ls-ncd button.on { background: var(--lp-a); color: #fff; }
.ls-desk .ls-tiles { height: 52px; }
.ls-desk .ls-book { top: 570px; }
.ls-desk .ls-ov { left: 12px; top: 64px; width: calc(var(--cw) - 24px); height: 470px; }
.ls-desk .ls-bscr { left: 0; top: 56px; width: var(--cw); height: 554px; padding: 8px 30px; }
.ls-panel { position: absolute; right: 9px; top: 10px; width: 340px; height: 610px; border-radius: 20px; border: 1.5px solid rgba(255,255,255,.14); background: linear-gradient(#10141c, #0b0e15); overflow: hidden; display: flex; flex-direction: column; }
.ls-head { display: flex; align-items: center; gap: 8px; padding: 14px 14px 0 16px; font-size: 13px; flex: none; }
.ls-head .mk { width: 11px; height: 19px; background: var(--lp-a); transform: skew(-20deg); flex: none; }
.ls-head > b { font-weight: 600; white-space: nowrap; }
.ls-head .conn { height: 23px; padding: 0 8px; border-radius: 12px; background: #0e3a1d; border: 1px solid #1d6b36; color: #6ee08b; font-size: 9.5px; font-weight: 700; display: flex; align-items: center; gap: 4px; white-space: nowrap; }
.ls-head .acts { margin-left: auto; display: flex; gap: 4px; }
.ls-head .acts button { height: 26px; min-width: 26px; padding: 0 4px; border-radius: 8px; display: grid; place-items: center; font-size: 11px; font-weight: 800; }
.ls-head .acts button:hover { background: rgba(255,255,255,.08); }
/* Close: its own 44px red key, apart from the other icons (iPad: a 26px bare icon was missed, owner 2026-12-10) */
.ls .acts .ls-x { width: 44px; height: 44px; min-width: 44px; margin-left: 8px; border-radius: 12px; background: rgba(var(--lp-rgb),.2); border: 1px solid rgba(var(--lp-rgb),.65); touch-action: manipulation; }
.ls .acts .ls-x:hover, .ls .acts .ls-x:active { background: var(--lp-a); }
.ls .acts .ls-x svg { width: 20px; height: 20px; }
.ls-head .conn em { display: none; font-style: normal; }
.ls-head { padding-top: 8px; }
.ls-head .acts { align-items: center; }
.ls-tabs { display: grid; grid-template-columns: repeat(3, 1fr); margin: 14px 15px 0; padding: 0; border-radius: 10px; background: #191d27; flex: none; }
.ls-tabs button { height: 33px; font-weight: 600 !important; border-radius: 10px; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 12px; color: #a9afbd; font-weight: 500; position: relative; }
.ls-tabs button.on { background: #252a36; color: #fff; font-weight: 600; }
.ls-tabs button.on::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: 0; height: 2px; border-radius: 1px; background: #9097a6; }
.ls-pbody { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; padding: 0 15px 14px; }
.ls-pbody::-webkit-scrollbar { display: none; }
.ls-sec { display: flex; flex-direction: column; }
.ls-h { font-size: 13.5px; font-weight: 600; margin: 12px 0 6px; }
.ls-sec > .ls-g2:first-child { margin-top: 14px; }
.ls-veh { display: flex; align-items: center; height: 58px; border-radius: 10px; background: #171b24; }
.ls-veh-main { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: 12px; padding: 0 0 0 12px !important; text-align: left; }
.ls-veh .im { width: 84px; height: 42px; overflow: hidden; position: relative; flex: none; border-radius: 6px; }
.ls-veh .im img { width: 100%; height: 100%; object-fit: cover; }
.ls-veh .tx { min-width: 0; line-height: 1.25; }
.ls-veh .tx b { display: block; font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ls-veh .tx span { font-size: 10.5px; color: #9aa1b0; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ls-veh-go { height: 100%; padding: 0 12px !important; }
.ls-g { display: grid; gap: 4px; }
.ls-g2 { grid-template-columns: 1fr 1fr; } .ls-g3 { grid-template-columns: repeat(3, 1fr); } .ls-g4 { grid-template-columns: repeat(4, 1fr); }
.ls-box { min-height: 46px; border-radius: 10px; background: linear-gradient(#1c212c, #161a23) !important; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; font-weight: 700; line-height: 1.15; font-size: 13px; padding: 4px !important; }
.ls-box b { font-size: 15.5px; font-weight: 800; font-variant-numeric: tabular-nums; } .ls-box b small { font-size: 11px; }
.ls-box.row { min-height: 34px; flex-direction: row; font-size: 12.5px; }
.ls-box.on, .ls-chip.on { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; border: 1.5px solid color-mix(in srgb, var(--lp-a) 62%, #fff) !important; box-shadow: 0 0 10px rgba(var(--lp-rgb),.6), 0 0 22px rgba(var(--lp-rgb),.32), inset 0 0 0 1px rgba(255,255,255,.1); }
.ls-chip { height: 34px; border-radius: 9px; background: linear-gradient(#1c212c, #161a23) !important; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 800; }
.ls-chip.sm { font-size: 13px; height: 32px; }
.ls-in { position: relative; display: flex; align-items: center; height: 40px; margin-top: 5px; border-radius: 10px; background: #171b24; border: 1.5px solid transparent; }
.ls-in.on, .ls-in:focus-within { border-color: var(--lp-a); box-shadow: 0 0 0 3px rgba(var(--lp-rgb),.18); }
.ls-in > span { position: absolute; left: 12px; font-size: 12px; font-weight: 800; color: #8e95a5; pointer-events: none; }
.ls-in input { width: 100%; height: 100%; padding: 0 12px 0 42px; border: 0; outline: 0; background: transparent; color: #fff; font-family: inherit; font-weight: 800; font-variant-numeric: tabular-nums; }
.ls-in input::placeholder { color: #6b7280; font-weight: 600; }
.ls-in-sm { height: 34px; }
.ls-in-dep { margin-top: 8px; }
.ls-in-sm input { font-size: max(16px, 14px); }
.ls-cols { position: absolute; z-index: 3; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
.ls-cd { width: 24px; height: 24px; padding: 0 !important; border-radius: 50%; border: 2px solid rgba(255,255,255,.28) !important; flex: none; }
.ls-cd.on { border-color: #fff !important; box-shadow: 0 0 0 2px rgba(var(--lp-rgb),.9), 0 0 12px rgba(var(--lp-rgb),.6); }
.ls-cx { font-size: 12.5px; color: #d5d9e3; display: inline-flex; gap: 6px; align-items: center; }
.ls-cx em { font-style: normal; font-weight: 800; color: #ffd24a; }
.ls-tg { width: 100%; height: 38px; display: flex !important; align-items: center; gap: 12px; padding: 0 10px !important; border-radius: 10px; background: #171b24 !important; font-size: 12.5px; font-weight: 500; text-align: left; }
.ls-tg.card { height: 46px; margin-top: 8px; }
.ls-tg > span { flex: 1; }
.sw { width: 31px; height: 17px; border-radius: 9px; background: var(--lp-a); position: relative; transition: .2s; flex: none; }
.sw > i { position: absolute; top: 2px; left: 16px; width: 13px; height: 13px; border-radius: 50%; background: #fff; transition: .2s; }
.sw.off { background: #3a4050; } .sw.off > i { left: 2px; }
.ls-btn { display: flex !important; align-items: center; justify-content: center; gap: 10px; width: 100%; font-weight: 700; font-size: 13.5px; margin-top: 7px; }
.ls-btn.red { height: 35px; border-radius: 18px; margin-top: 10px; background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; box-shadow: 0 3px 14px rgba(var(--lp-rgb),.4); }
.ls-btn.out { height: 33px; border-radius: 17px; border: 1.5px solid rgba(255,255,255,.55) !important; }
.ls-btn.sm { width: auto; flex: none; margin: 0; padding: 0 14px !important; height: 34px; font-size: 12px; }
.ls-qs { display: flex; gap: 3px; align-items: flex-start; }
.ls-q { flex: 1; min-width: 0; text-align: center; font-size: 8px; line-height: 1.1; font-weight: 700; color: #e7e9ef; }
.ls-q .t { height: 37px; margin-bottom: 4px; border-radius: 9px; overflow: hidden; border: 1px solid rgba(255,255,255,.1); background: #141925; display: flex; align-items: center; justify-content: center; }
.ls-q .t img { width: 100%; height: 100%; object-fit: cover; }
.ls-q .t-compare { background: linear-gradient(135deg, #2a3a5a, #141925); }
.ls-q.on .t { border: 1.5px solid color-mix(in srgb, var(--lp-a) 62%, #fff); box-shadow: 0 0 10px rgba(var(--lp-rgb),.5); }
.ls-sc { width: 100%; height: 62px; margin-top: 10px; border-radius: 12px; background: #171b24 !important; display: flex !important; align-items: center; gap: 12px; padding: 0 12px !important; text-align: left; }
.ls-sc.on { outline: 1.5px solid color-mix(in srgb, var(--lp-a) 62%, #fff); background: #201317 !important; }
.ls-sc .ic { width: 44px; height: 38px; border-radius: 8px; background: #232938; display: grid; place-items: center; flex: none; }
.ls-sc b { display: block; font-size: 13px; font-weight: 700; } .ls-sc em { display: block; font-style: normal; font-size: 10px; color: #9aa1b0; font-weight: 500; margin-top: 2px; }
.ls-who { display: flex; gap: 8px; align-items: center; margin-top: 10px; }
.ls-who .ls-in { flex: 1; margin: 0; } .ls-who .ls-in input { padding-left: 12px; }
/* ---------- phone ---------- */
.ls-pstage { --pw: 390px; position: absolute; left: 50%; top: 50%; width: 390px; height: 844px; overflow: hidden; background: linear-gradient(180deg, #1b2030 0, #10141d 45%, #0a0d14 100%); }
.ls-pstage .ls-spot { left: calc((var(--pw) - 470px) / 2); top: 130px; width: 470px; height: 420px; }
.ls-pstage .ls-floor { left: calc((var(--pw) - 300px) / 2); top: 440px; width: 300px; height: 36px; }
.ls-pstage .ls-hero { left: calc((var(--pw) - 446px) / 2); top: 178px; width: 446px; height: 335px; }
.ls-pstage .ls-hero.ls-photo { left: 20px; top: 220px; width: calc(var(--pw) - 40px); height: 250px; }
.ls-gifts .ls-pstage .ls-hero { height: 240px; }
.ls-gifts .ls-pstage .ls-hero.ls-photo { height: 180px; }
.ls-pstage .ls-brand { font-size: 13px; }
.ls-pstage .ls-hrv { left: 20px; }
.ls-pstage .ls-tagl { font-size: 12px; letter-spacing: .42em; }
.ls-pstage .ls-uline { width: 44px; }
.ls-pstage .ls-lbl { font-size: 12px; letter-spacing: .1em; }
.ls-pstage .ls-big .rm { font-size: 22px; } .ls-pstage .ls-big small { font-size: 17px; }
.ls-pstage .ls-opts { position: absolute; left: 20px; right: 20px; display: flex; flex-direction: column; gap: 8px; z-index: 3; }
.ls-pstage .ls-opts .ls-cols, .ls-pstage .ls-opts .ls-vars { position: static; width: auto; margin: 0; flex-wrap: wrap; gap: 6px; padding: 0; overflow: visible; }
.ls-pstage .ls-opts .ls-vc { height: 28px; padding: 0 11px !important; font-size: 12px; }
.ls-pstage .ls-opts .ls-vars { grid-template-columns: repeat(var(--vcols, 3), minmax(0, 1fr)); }
.ls-pstage .ls-opts .ls-vc { height: auto; min-height: 28px; padding: 4px 8px !important; line-height: 1.15; text-align: center; overflow-wrap: anywhere; }
.ls-pstage .ls-opts .ls-cols { flex-wrap: nowrap; }
.ls-pstage .ls-opts .ls-cx { flex: 1 1 auto; min-width: 0; white-space: normal; line-height: 1.15; }
.ls-pstage .ls-opts .ls-cd { width: 22px; height: 22px; }
.ls-pstage .ls-tiles { left: 20px; width: calc(var(--pw) - 40px); height: 56px; gap: 7px; }
.ls-pstage .ls-tile .y { font-size: 11px; } .ls-pstage .ls-tile .p { font-size: 19px; } .ls-pstage .ls-tile .p s { font-size: 12px; }
/* Adjustable figures: dashed edge + pencil, tap and retype in place. */
.ls-pstage .ls-book { font-size: 13px; }
.ls-pstage .ls-book::before, .ls-pstage .ls-book::after { width: 60px; }
.ls-pstage .ls-book small { display: none; }
.ls-pstage .ls-ov { left: 14px; top: 100px; width: calc(var(--pw) - 28px); max-height: 690px; padding: 22px 20px; }
.ls-pstage .ls-ov h2 { font-size: 26px; } .ls-pstage .ls-ov .row { font-size: 14px; gap: 20px; }
.ls-pstage .ls-ov table { font-size: 12px; } .ls-pstage .ls-ov th { font-size: 9px; } .ls-pstage .ls-ov td { padding: 12px 2px; }
.ls-pstage .ls-ov .gift { flex-direction: column; }
.ls-pstage .ls-bscr { left: 0; top: 56px; width: var(--pw); height: 788px; padding: 6px 20px; }
.ls-pstage .ls-bbig { font-size: 52px; } .ls-pstage .ls-bset { position: static; text-align: left; margin-top: 6px; }
.ls-pstage .ls-bcols { grid-template-columns: 1fr; gap: 4px; }
.ls-pstage .ls-rv { grid-template-columns: 1fr; }
.ls-parea { position: relative; flex: 1; min-height: 0; overflow: hidden; }
.ls-mctl { display: flex; flex-direction: column; background: #0a0d14; }
.ls-mctl .ls-head { padding: 12px 12px 0 16px; height: 54px; }
.ls-mbody { flex: 1; min-height: 0; overflow-y: auto; padding: 0 14px 16px; scrollbar-width: none; }
.ls-mbody::-webkit-scrollbar { display: none; }
.ls-mbody .ls-h { font-size: 13px; margin: 14px 0 8px; }
.ls-mbody .ls-g { gap: 8px; }
.ls-mbody .ls-box { min-height: 44px; border-radius: 11px; }
.ls-mbody .ls-box.row { min-height: 42px; font-size: 14px; }
.ls-mbody .ls-chip { height: 42px; border-radius: 11px; }
.ls-mbody .ls-veh { height: 66px; border-radius: 12px; }
.ls-mbody .ls-in { height: 50px; border-radius: 12px; } .ls-mbody .ls-in input { font-size: 22px; }
.ls-mbody .ls-in-sm { height: 42px; } .ls-mbody .ls-in-sm input { font-size: 16px; }
.ls-mbody .ls-tg { height: 46px; font-size: 13px; padding: 0 14px !important; }
.ls-mbody .sw { width: 42px; height: 24px; border-radius: 12px; } .ls-mbody .sw > i { width: 18px; height: 18px; top: 3px; left: 21px; } .ls-mbody .sw.off > i { left: 3px; }
.ls-mbody .ls-btn.red { height: 46px; border-radius: 23px; margin-top: 16px; font-size: 14px; }
.ls-mbody .ls-btn.out { height: 46px; border-radius: 23px; margin-top: 10px; font-size: 14px; }
.ls-mbody .ls-btn.sm { height: 42px; margin: 0; }
.ls-mbody .ls-qs { gap: 8px; overflow-x: auto; }
.ls-mbody .ls-q { flex: none; width: 76px; font-size: 9.5px; }
.ls-mbody .ls-q .t { height: 50px; border-radius: 10px; margin-bottom: 5px; }
.ls-nav { flex: none; height: calc(70px + env(safe-area-inset-bottom)); padding-bottom: calc(10px + env(safe-area-inset-bottom)); display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; background: linear-gradient(#0d1018, #090b11); border-top: 1px solid rgba(255,255,255,.08); }
.ls-nav button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 10px; font-weight: 600; color: #8e95a5 !important; position: relative; }
.ls-nav button.on { color: #fff !important; }
.ls-nav button.on::before { content: ""; position: absolute; top: 0; width: 34px; height: 3px; border-radius: 2px; background: var(--lp-a); }
.ls-nav button.go { color: #fff !important; flex-direction: row; gap: 6px; font-size: 15px; font-weight: 800; margin: 10px 10px 4px; border-radius: 14px; background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; box-shadow: 0 3px 14px rgba(var(--lp-rgb),.4); }
.ls-nav button:first-child { flex-direction: row; gap: 6px; font-size: 15px; font-weight: 800; color: #fff !important; margin: 10px 10px 4px; border-radius: 14px; background: #1a1f2b !important; }
.ls-nav button:disabled { opacity: .35; pointer-events: none; }
/* Phone top bar: Car | Budget | Docs (Classic's three screens) + language, settings, end. */
.ls-ptop { flex: none; display: flex; align-items: center; gap: 8px; height: 52px; padding: 0 8px 0 14px; background: #0a0d14; border-bottom: 1px solid rgba(255,255,255,.06); }
.ls-ptop .mk { width: 10px; height: 18px; background: var(--lp-a); transform: skew(-20deg); flex: none; }
.ls-seg { display: flex; flex: 1; min-width: 0; padding: 3px; border-radius: 12px; background: #191d27; }
.ls-seg button { flex: 1; min-width: 0; height: 32px; border-radius: 9px; font-size: 13px; font-weight: 700; color: #a9afbd !important; white-space: nowrap; }
.ls-seg button.on { background: linear-gradient(var(--lp-a), var(--lp-a2)) !important; color: #fff !important; }
.ls-ptop .acts { display: flex; gap: 2px; flex: none; }
.ls-ptop .acts .ls-x { height: 40px; min-width: 40px; width: 40px; margin-left: 4px; }
.ls-ptop .acts button { height: 36px; min-width: 34px; border-radius: 9px; display: grid; place-items: center; font-size: 12px; font-weight: 800; }
/* Phone controls: a panel that slides up UNDER the stage; the stage shrinks above it. */
.ls-sheet { flex: none; height: 52%; display: flex; flex-direction: column; background: #0d1018; border-top: 1px solid rgba(255,255,255,.12); border-radius: 18px 18px 0 0; box-shadow: 0 -10px 30px rgba(0,0,0,.5); animation: ls-up .22s ease-out both; }
@keyframes ls-up { from { transform: translateY(30px); opacity: 0; } to { transform: none; opacity: 1; } }
.ls-shh { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 12px 12px 2px 16px; }
.ls-shh b { font-size: 15px; font-weight: 800; }
.ls-shx { display: flex !important; align-items: center; gap: 6px; height: 34px; padding: 0 12px !important; border-radius: 17px; background: #1f2430 !important; font-size: 13px; font-weight: 700; }
.ls-shx svg { width: 13px; height: 13px; }
/* Close on every scene over the stage. */
.ls-ovx { position: absolute; top: 14px; right: 14px; z-index: 2; width: 38px; height: 38px; border-radius: 50%; background: #262b38 !important; display: grid !important; place-items: center; }
.ls-ov h2 { padding-right: 44px; }
/* The rebate: a bright sticker beside the model name, the one loud thing on the stage. */
.ls-rbadge { position: absolute; z-index: 4; display: flex; flex-direction: column; align-items: flex-start; padding: 5px 13px 6px; border-radius: 12px; background: linear-gradient(160deg, #fff25a, #ffc400); color: #111; transform: rotate(-4deg); box-shadow: 0 0 0 3px rgba(255,214,0,.28), 0 0 26px rgba(255,200,0,.55), 0 6px 14px rgba(0,0,0,.4); line-height: 1; white-space: nowrap; animation: ls-pop .5s cubic-bezier(.2,1.6,.4,1) both; }
.ls-rbadge small { font-size: 10px; font-weight: 900; letter-spacing: .18em; }
.ls-rbadge b { font-size: 26px; font-weight: 900; letter-spacing: -.01em; font-variant-numeric: tabular-nums; margin-top: 2px; }
.ls-rbadge b s { text-decoration: none; font-size: 14px; margin-right: 3px; }
@keyframes ls-pop { from { transform: rotate(-4deg) scale(.6); opacity: 0; } to { transform: rotate(-4deg) scale(1); opacity: 1; } }
.ls-desk .ls-rbadge { padding: 7px 16px 8px; } .ls-desk .ls-rbadge small { font-size: 12px; } .ls-desk .ls-rbadge b { font-size: 34px; } .ls-desk .ls-rbadge b s { font-size: 17px; }
.ls-pstage .ls-bset { cursor: pointer; text-decoration: underline dotted rgba(255,255,255,.35); text-underline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .ls-hero, .ls-carcrop, .ls-ov, .ls-rbadge, .ls-sheet { animation: none; } }
/* ── LIVE-LEAN (owner, 2026-12-31): the audience screen keeps the car, the rebate, the gifts, the monthly and
   the years. One left edge, even gaps. Interest and insurance sit behind the (i). Positions are board pixels. ── */
.ls-pstage .ls-opts .ls-vc, .ls-desk .ls-opts .ls-vc { border-radius: 10px; }
.ls-pstage .ls-vc.on, .ls-desk .ls-vc.on { box-shadow: none; }
.ls-pstage .ls-brand { left: 20px; top: 24px; } .ls-pstage .ls-hrv { top: 50px; } .ls-pstage .ls-tagl { left: 20px; top: 122px; } .ls-pstage .ls-uline { left: 20px; top: 146px; }
.ls-pstage .ls-opts { bottom: 256px; }
.ls-pstage .ls-lbl { left: 20px; top: 608px; }
.ls-pstage .ls-big { left: 20px; top: 629px; } .ls-pstage .ls-big .n { font-size: 68px; }
.ls-pstage .ls-tiles { top: 707px; }
.ls-pstage .ls-book { top: 813px; }
.ls-pstage .ls-opts .ls-vars { display: flex; flex-wrap: nowrap; overflow: hidden; }
.ls-pstage .ls-opts .ls-vc { flex: 0 0 30%; white-space: nowrap; }
.ls-pstage .ls-rbadge small { font-size: 11px; } .ls-pstage .ls-rbadge b { font-size: 34px; } .ls-pstage .ls-rbadge b s { font-size: 17px; }
.ls-desk .ls-brand { top: 37px; } .ls-desk .ls-hrv { top: 66px; } .ls-desk .ls-tagl { top: 141px; } .ls-desk .ls-uline { top: 172px; }
.ls-desk .ls-opts { left: 367px; top: 458px; width: calc(var(--cw) - 404px); align-items: flex-end; }
.ls-desk .ls-opts .ls-vars { display: flex; flex-wrap: nowrap; justify-content: flex-start; overflow: hidden; width: calc(var(--cw) - 404px); }
.ls-desk .ls-opts .ls-vc { flex: 0 0 auto; white-space: nowrap; padding: 4px 14px !important; }
.ls-desk .ls-lbl { left: 37px; top: 379px; } .ls-desk .ls-big { left: 37px; top: 402px; }
.ls-desk .ls-tiles { left: 37px; width: calc(var(--cw) - 74px); top: 470px; }
/* price · deposit · total on one line, then the (i) */
.ls-line { position: absolute; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 8px; white-space: nowrap; font-size: 12px; font-weight: 500; color: #9aa1b0; font-variant-numeric: tabular-nums; }
.ls-line b { color: #fff; font-weight: 800; font-size: 13.5px; margin-left: 3px; }
.ls-pstage .ls-line { left: 20px; width: calc(var(--pw) - 40px); top: 773px; height: 20px; }
.ls-desk .ls-line { left: 37px; width: calc(var(--cw) - 74px); top: 534px; height: 22px; font-size: 13px; }
.ls-desk .ls-line b { font-size: 15px; }
.ls-why { position: relative; flex: none; display: flex; }
.ls-why > button { width: 19px; height: 19px; padding: 0; border-radius: 50%; border: 1px solid #9aa1b0; background: transparent; color: inherit; font-size: 11px; font-weight: 700; display: grid; place-items: center; cursor: pointer; }
.ls-why .pop { display: none; position: absolute; right: -6px; bottom: calc(100% + 8px); min-width: 220px; padding: 10px 14px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,.2); background: linear-gradient(#1a1f2b, #12161f); box-shadow: 0 10px 24px rgba(0,0,0,.5); text-align: left; font-size: 12px; }
.ls-why .pop > span { display: flex; justify-content: space-between; gap: 16px; padding: 3px 0; }
.ls-why .pop em { display: block; max-width: 240px; margin-top: 5px; font-style: normal; font-size: 10.5px; line-height: 1.35; white-space: normal; }
.ls-why.open .pop, .ls-why:hover .pop, .ls-why:focus-within .pop { display: block; }
.ls-light .ls-line { color: #4b5160; } .ls-light .ls-line b { color: #0f1115; } .ls-light .ls-why > button { border-color: #4b5160; }
.ls-light .ls-why .pop { background: #fff; border-color: rgba(15,17,21,.2); box-shadow: 0 10px 24px rgba(15,17,21,.16); }
/* ── LIVE-QUICK (phone): insurance, deposit and rebate, tapped and typed on the stage. Everything under the
   car sits 52 board px higher (QUICK_LIFT) to make the room. ── */
.ls-quickon .ls-pstage .ls-opts { bottom: 308px; }
.ls-quickon .ls-pstage .ls-lbl { top: 556px; }
.ls-quickon .ls-pstage .ls-big { top: 577px; }
.ls-quickon .ls-pstage .ls-tiles { top: 655px; }
.ls-quickon .ls-pstage .ls-line { top: 721px; }
.ls-quickon .ls-pstage .ls-book { top: 759px; }
.ls-quick { position: absolute; z-index: 5; left: 20px; width: calc(var(--pw) - 40px); top: 784px; height: 52px; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 7px; }
.ls-qbox { min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,.28); background: linear-gradient(#1a1f2b, #12161f); cursor: text; }
.ls-qbox .cap { display: flex; align-items: baseline; gap: 4px; max-width: 100%; padding: 0 4px; overflow: hidden; white-space: nowrap; font-size: 10px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: #aab0be; }
.ls-qbox .cap small { font-size: 9px; font-weight: 700; color: #8e95a5; }
.ls-qbox .val { display: flex; align-items: baseline; justify-content: center; gap: 4px; max-width: 100%; }
.ls-qbox .val s { text-decoration: none; font-size: 12px; font-weight: 800; color: #c9cdd8; }
.ls-qbox input { min-width: 0; max-width: 100%; border: 0; outline: 0; background: transparent; padding: 0; color: #fff; font-family: inherit; font-size: 20px; font-weight: 800; line-height: 1.1; font-variant-numeric: tabular-nums; }
.ls-qbox input::placeholder { color: #fff; opacity: 1; }
.ls-qbox input:focus::placeholder { color: #6b7280; }
.ls-qbox.k-reb { border-color: #ffc400; } .ls-qbox.k-reb input, .ls-qbox.k-reb input::placeholder, .ls-qbox.k-reb .val s { color: #ffd24a; }
.ls-qbox:focus-within { border-color: color-mix(in srgb, var(--lp-a) 62%, #fff); box-shadow: 0 0 0 2px var(--lp-a); }
.ls-light .ls-qbox { background: #fff; border-color: rgba(15,17,21,.24); }
.ls-light .ls-qbox .cap, .ls-light .ls-qbox .val s { color: #4b5160; }
.ls-light .ls-qbox input, .ls-light .ls-qbox input::placeholder { color: #0f1115; }
.ls-light .ls-qbox input:focus::placeholder { color: #8e95a5; }
.ls-light .ls-qbox.k-reb { border-color: #c98a06; } .ls-light .ls-qbox.k-reb input, .ls-light .ls-qbox.k-reb input::placeholder, .ls-light .ls-qbox.k-reb .val s { color: #9a6700; }
.ls-light .ls-qbox:focus-within { border-color: var(--lp-a); }
/* ── controls (sidebar + phone sheet): per-viewer picks stay open, set-once figures are four boxes,
   the screen buttons stay pinned at the foot ── */
.ls-pbody:has(.ls-ctl), .ls-mbody:has(.ls-ctl) { display: flex; flex-direction: column; padding-bottom: 0; }
.ls-sec.ls-ctl { flex: 1 0 auto; }
.ls-ctl .ls-h { margin: 9px 0 5px; font-size: 12.5px; color: #aab0be; }
.ls-car { display: flex; gap: 5px; margin-top: 10px; }
.ls-car .ls-veh { flex: 1; min-width: 0; height: 54px; }
.ls-car .ls-veh .im { width: 54px; height: 34px; }
.ls-car .ls-veh .ls-veh-main { gap: 8px; padding-left: 8px !important; }
.ls-car .ls-veh .ls-veh-go { padding: 0 6px !important; }
.ls-nv { flex: none; width: 36px; height: 54px; border-radius: 10px; background: #171b24; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 10px; font-weight: 800; }
.ls-nv.red { background: var(--lp-a); }
.ls-deprow { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)) minmax(0, 2fr); gap: 4px; align-items: center; }
.ls-deprow .ls-chip { font-size: 13px; }
.ls-deprow .ls-in { margin: 0; }
.ls-deprow .ls-in input { padding: 0 6px 0 32px; }
.ls-deprow .ls-in > span { left: 9px; }
.ls-colh { display: flex; justify-content: space-between; gap: 8px; }
.ls-colh em { font-style: normal; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ls-swatches { display: flex; gap: 10px; flex-wrap: wrap; padding: 2px; }
.ls-swatches button { width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.3) !important; }
.ls-swatches button.on { outline: 2px solid color-mix(in srgb, var(--lp-a) 62%, #fff); outline-offset: 2px; }
.ls-figs { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 11px; }
.ls-fig { min-width: 0; min-height: 66px; padding: 8px !important; display: flex !important; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,.12) !important; background: linear-gradient(#1a1f2b, #12161f) !important; text-align: center; }
.ls-fig span { font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #c9cdd8; white-space: nowrap; display: flex; align-items: baseline; gap: 5px; }
.ls-fig span small { font-size: 9.5px; font-weight: 700; color: #8e95a5; letter-spacing: .03em; }
.ls-fig b { font-size: 21px; font-weight: 800; color: #fff; white-space: nowrap; line-height: 1; font-variant-numeric: tabular-nums; }
.ls-ctl .ls-fig.k-reb { border-color: #ffc400 !important; } .ls-fig.k-reb b { color: #ffd24a; }
.ls-ctl .ls-fig.k-gift { border-color: var(--lp-a) !important; } .ls-fig.k-gift b { color: color-mix(in srgb, var(--lp-a) 62%, #fff); }
.ls-ctl .ls-fig.open { background: linear-gradient(color-mix(in srgb, var(--lp-a) 70%, #000), color-mix(in srgb, var(--lp-a) 42%, #000)) !important; border-color: color-mix(in srgb, var(--lp-a) 62%, #fff) !important; box-shadow: 0 0 16px rgba(var(--lp-rgb),.45), inset 0 0 14px rgba(var(--lp-rgb),.18); }
.ls-ctl .ls-fig.open span, .ls-ctl .ls-fig.open b, .ls-ctl .ls-fig.open small { color: #fff; }
.ls-light .ls-fig { background: #fff !important; border-color: rgba(15,17,21,.2) !important; } .ls-light .ls-fig b { color: #0f1115; } .ls-light .ls-fig span { color: #4b5160; }
.ls-light .ls-ctl .ls-fig.k-reb { border-color: #c98a06 !important; } .ls-light .ls-fig.k-reb b { color: #9a6700; }
.ls-light .ls-ctl .ls-fig.k-gift { border-color: var(--lp-a) !important; } .ls-light .ls-fig.k-gift b { color: var(--lp-a2); }
.ls-light .ls-ctl .ls-fig.open { background: #fff !important; border-color: var(--lp-a) !important; }
.ls-ctlfoot .ls-q .t { background: linear-gradient(#1a1f2b, #12161f); border: 1.5px solid rgba(255,255,255,.12); }
.ls-ctlfoot .ls-q .t svg { stroke: #fff; }
.ls-ctlfoot .ls-q.on .t { background: linear-gradient(color-mix(in srgb, var(--lp-a) 70%, #000), color-mix(in srgb, var(--lp-a) 42%, #000)); border-color: color-mix(in srgb, var(--lp-a) 62%, #fff); }
.ls-light .ls-ctlfoot .ls-q .t { background: #fff; border-color: rgba(15,17,21,.2); } .ls-light .ls-ctlfoot .ls-q .t svg { stroke: #0f1115; }
.ls-ctlfoot { position: sticky; bottom: 0; margin-top: auto; padding: 8px 0 8px; background: #0b0e15; }
.ls-ctlfoot .ls-q .t svg { width: 17px; height: 17px; }
.ls-sheet .ls-ctlfoot .ls-q .t { height: 36px; }
.ls-sheet .ls-ctl .ls-veh { height: 56px; }
.ls-sheet .ls-ctlfoot { background: #0d1018; }
.ls-light .ls-ctlfoot, .ls-light .ls-sheet .ls-ctlfoot { background: #fff; }
.ls-light .ls-nv { background: #eef0f4; color: #0f1115; } .ls-light .ls-nv.red { background: var(--lp-a); color: #fff; }
.ls-light .ls-colh em { color: #0f1115; }
/* ── the controller's pop-ups: nothing under them moves ── */
.ls-popbg { position: absolute; inset: 0; z-index: 6; }
.ls-ctl { position: relative; }
.ls-pop { position: absolute; z-index: 8; left: 0; right: 0; bottom: 0; padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 8px; text-align: left; border-radius: 14px; background: #171b24; border: 1.5px solid var(--lp-a); box-shadow: 0 14px 36px rgba(0,0,0,.6); animation: ls-ov .18s ease-out both; }
.ls-poph { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ls-poph b { font-size: 14px; font-weight: 800; }
.ls-poph button { width: 32px; height: 32px; border-radius: 9px; background: #262b38; display: grid; place-items: center; }
.ls-pop .ls-in { height: 52px; margin: 0; background: #0f1219; }
.ls-pop .ls-in input { font-size: 24px; }
.ls-pop .xgp-h { display: none; }
.ls-pop .xgp-studio .xgp-t, .ls-pop .xgp-studio .xgp-o input { background: #222734; }
.ls-pop .xgp-studio .xgp-t { min-height: 38px; }
.ls-ratebox { display: flex; gap: 8px; align-items: center; }
.ls-in-rate { flex: 1; min-width: 0; }
.ls-in-rate input { padding: 0 34px 0 14px; }
.ls-in .pc { position: absolute; right: 14px; left: auto; font-size: 18px; font-weight: 800; color: #8e95a5; }
.ls-sw2 { display: flex; gap: 3px; padding: 3px; border-radius: 10px; background: #0f1219; }
.ls-sw2 button { height: 44px; min-width: 52px; padding: 0 10px; border-radius: 8px; font-weight: 800; font-size: 13px; color: #c9cdd8; }
.ls-sw2 button.on { background: var(--lp-a); color: #fff; }
.ls-warn { font-size: 12px; font-weight: 700; color: #ffd24a; line-height: 1.35; }
.ls-ncd { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
.ls-ncd span { grid-column: 1 / -1; font-size: 11px; font-weight: 800; letter-spacing: .08em; color: #aab0be; }
.ls-ncd button { height: 38px; border-radius: 9px; background: #222734; font-weight: 800; font-size: 14px; }
.ls-ncd button.on { background: var(--lp-a); color: #fff; }
.ls-pbody:has(.ls-pop), .ls-mbody:has(.ls-pop) { overflow: visible; }
.ls-light .ls-pop { background: #fff; border-color: var(--lp-a); box-shadow: 0 14px 36px rgba(15,17,21,.22); color: #0f1115; }
.ls-light .ls-poph button, .ls-light .ls-ncd button:not(.on), .ls-light .ls-pop .xgp-studio .xgp-t, .ls-light .ls-pop .xgp-studio .xgp-o input { background: #eef0f4; color: #0f1115; }
.ls-light .ls-pop .ls-in, .ls-light .ls-sw2 { background: #eef0f4; }
.ls-light .ls-warn { color: #9a6700; }
/* Save lead takes the theme: the Live colour on the border, never a white key. */
.ls .ls-btn.out { border-color: var(--lp-a) !important; color: #fff; }
.ls.ls-light .ls-btn.out { color: var(--lp-a2); }
.ls-desk .ls-ctl .ls-btn.out { height: 38px; border-radius: 10px; }
.ls-ctl .ls-h { margin-top: 12px; }
.ls-desk .ls-figs { margin-top: 14px; }
.ls-desk .ls-q { font-size: 9.5px; }
/* Phone sheet: only as tall as its content, so nothing in it scrolls and the screen above keeps the room. */
.ls-sheet { position: relative; z-index: 9; height: auto; max-height: 62%; }
.ls-sheet:has(.ls-ctl) { max-height: 76%; }
.ls-sheet:has(.ls-ctl) .ls-shh { padding-bottom: 4px; }
.ls-shh .ls-btn.out { width: auto; flex: none; height: 34px; margin: 0 8px 0 auto; padding: 0 14px !important; border-radius: 10px; font-size: 13px; }
.ls-mbody .ls-ctl .ls-h { margin: 6px 0 6px; }
.ls-mbody .ls-fig { min-height: 58px; gap: 4px; }
.ls-mbody .ls-figs { margin-top: 10px; }
.ls-mbody .ls-fig b { font-size: 19px; }
.ls-mbody .ls-qs { gap: 8px; overflow: visible; }
.ls-mbody .ls-q { flex: 1; width: auto; }
.ls-mbody .ls-q .t { height: 38px; }
.ls-sheet .ls-ctlfoot { padding-bottom: 6px; }
`;
