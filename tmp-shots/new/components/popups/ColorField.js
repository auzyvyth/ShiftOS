import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
// Drevo's own colour picker, a drop-in for <input type="color">: value '#rrggbb', onChange with
// e.target.value while dragging. The trigger is a swatch of the current colour.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PopupPanel from './PopupPanel.js';
import { fieldEvent, fieldTitle } from './popupLayer.js';
const SWATCHES = ['#dc2626', '#ea580c', '#f59e0b', '#16a34a', '#0d9488', '#2563eb', '#4f46e5', '#9333ea',
    '#db2777', '#B08D57', '#111827', '#374151', '#6b7280', '#d1d5db', '#f9fafb', '#000000'];
const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (n) => Math.max(0, Math.min(1, n));
function toHsv(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
    const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: v ? d / v : 0, v };
}
function toHex({ h, s, v }) {
    const f = (k) => {
        const x = (k + h / 60) % 6;
        return Math.round((v - v * s * Math.max(0, Math.min(x, 4 - x, 1))) * 255).toString(16).padStart(2, '0');
    };
    return `#${f(5)}${f(3)}${f(1)}`;
}
export default function ColorField({ value, defaultValue, onChange, onClick, name, id, style, className, disabled, title, 'aria-label': ariaLabel, ...rest }) {
    const { t } = useTranslation();
    const button = useRef(null);
    const [open, setOpen] = useState(false);
    const [own, setOwn] = useState(defaultValue || '#000000');
    const current = HEX.test(value ?? own) ? (value ?? own).toLowerCase() : '#000000';
    const set = (hex) => { setOwn(hex); onChange?.(fieldEvent(hex, { name, id, type: 'color' })); };
    return (_jsxs(_Fragment, { children: [_jsx("button", { ...rest, ref: button, type: "button", id: id, name: name, value: current, "data-colorfield": "", className: className, style: { ...style, backgroundColor: current }, disabled: disabled, title: title, "aria-label": ariaLabel || title || t('popups.pickColour'), "aria-haspopup": "dialog", "aria-expanded": open, onClick: (e) => { onClick?.(e); e.preventDefault(); e.stopPropagation(); if (!disabled)
                    setOpen(true); } }), _jsx(PopupPanel, { open: open, anchorRef: button, onDismiss: () => setOpen(false), width: 300, title: open ? fieldTitle(button.current, ariaLabel, title) || t('popups.pickColour') : '', children: _jsx(ColorBody, { value: current, onPick: set, onClose: () => setOpen(false) }) })] }));
}
function ColorBody({ value, onPick, onClose }) {
    const { t } = useTranslation();
    const [hsv, setHsv] = useState(() => toHsv(value));
    const [text, setText] = useState(value);
    const apply = (next) => { setHsv(next); const hex = toHex(next); setText(hex); onPick(hex); };
    const choose = (hex) => { setHsv(toHsv(hex)); setText(hex); onPick(hex); };
    const drag = (fn) => ({
        onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); fn(e); },
        onPointerMove: (e) => { if (e.currentTarget.hasPointerCapture(e.pointerId))
            fn(e); },
    });
    const at = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
    };
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "pp-color", children: [_jsx("div", { className: "pp-sv", style: { background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }, ...drag((e) => { const p = at(e); apply({ ...hsv, s: p.x, v: 1 - p.y }); }), children: _jsx("span", { className: "pp-dot", style: { left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: value } }) }), _jsx("div", { className: "pp-hue", ...drag((e) => apply({ ...hsv, h: Math.min(359.9, at(e).x * 360) })), children: _jsx("span", { className: "pp-dot", style: { left: `${(hsv.h / 360) * 100}%`, top: '50%', background: `hsl(${hsv.h} 100% 50%)` } }) }), _jsx("div", { className: "pp-swatches", children: SWATCHES.map((c) => _jsx("button", { type: "button", "aria-label": c, style: { background: c }, onClick: () => choose(c) }, c)) }), _jsxs("div", { className: "pp-hex", children: [_jsx("i", { style: { background: value } }), _jsx("input", { value: text, maxLength: 7, spellCheck: false, "aria-label": t('popups.hex'), onChange: (e) => {
                                    const typed = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`;
                                    setText(typed);
                                    if (HEX.test(typed)) {
                                        setHsv(toHsv(typed));
                                        onPick(typed.toLowerCase());
                                    }
                                } })] })] }), _jsx("div", { className: "pp-foot", children: _jsx("button", { type: "button", className: "pp-btn pp-btn--red", onClick: onClose, children: t('popups.done') }) })] }));
}
