import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
// OFFERS-1 (IDEA-64): what an advisor can give on top of the brand's price, and the fine-line
// icon for each. Drawn here (owner, 2026-12-13: "not typical icons, fine ones that look good"):
// 24px box, 1.3 stroke in the text colour, ONE small detail in the accent (--oi-a), so a list of
// them reads as a set. A gift the seller picks is a KEY from GIFTS; anything else goes in "other"
// as their own words. Keys are stored, so never rename one.
import React from "react";
const A = "var(--oi-a, #de1c3e)";
const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round" };
const ICONS = {
    // Cash rebate: a tag with a fine string, the hole in accent.
    rebate: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M3.5 12.6V5.2c0-.9.7-1.7 1.7-1.7h7.4c.5 0 .9.2 1.2.5l6.7 6.7c.7.7.7 1.7 0 2.4l-7.4 7.4c-.7.7-1.7.7-2.4 0L4 13.8c-.3-.3-.5-.8-.5-1.2Z" }), _jsx("circle", { cx: "8.3", cy: "8.3", r: "1.5", fill: A }), _jsx("path", { ...S, d: "M10.2 14.6l4.4-4.4M12 16.4l2.6-2.6", opacity: ".55" })] })),
    // Window tint: a side window, shaded by three fine diagonals in accent.
    tint: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M3 16.5h18M5 16.5l2.6-6.4c.4-.9 1.2-1.5 2.2-1.5h5.1c.8 0 1.6.4 2.1 1.1l4 6.8" }), _jsx("path", { d: "M9.4 16.5l3.4-7.9M12.6 16.5l3.1-7.2M15.8 16.5l2.4-5.2", fill: "none", stroke: A, strokeWidth: "1.1", strokeLinecap: "round", opacity: ".85" })] })),
    // Dashcam: hangs from the windscreen line, lens in accent.
    dashcam: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M4 4.5h16M12 4.5v3.2" }), _jsx("rect", { ...S, x: "6", y: "7.7", width: "12", height: "8.6", rx: "2.4" }), _jsx("circle", { ...S, cx: "12", cy: "12", r: "2.6" }), _jsx("circle", { cx: "12", cy: "12", r: "1.1", fill: A }), _jsx("path", { ...S, d: "M8.2 19.5h7.6", opacity: ".55" })] })),
    // Full tank: a slim pump with its hose, the drop in accent.
    fuel: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M5 20V5.6C5 4.7 5.7 4 6.6 4h5.8c.9 0 1.6.7 1.6 1.6V20M3.5 20h12" }), _jsx("path", { ...S, d: "M7 7.5h5v3.2H7z" }), _jsx("path", { ...S, d: "M14 9h1.6c.9 0 1.6.7 1.6 1.6v5.2c0 .7.5 1.2 1.2 1.2s1.2-.5 1.2-1.2V8.6L17.4 6.4" }), _jsx("path", { d: "M9.5 13.2c.9 1.1 1.4 1.9 1.4 2.6a1.4 1.4 0 0 1-2.8 0c0-.7.5-1.5 1.4-2.6Z", fill: A })] })),
    // Free service: an oil drop held in a fine ring, like a service sticker.
    service: (_jsxs(_Fragment, { children: [_jsx("circle", { ...S, cx: "12", cy: "12", r: "8.5" }), _jsx("path", { ...S, d: "M12 6.6c2.2 2.6 3.3 4.4 3.3 5.9a3.3 3.3 0 0 1-6.6 0c0-1.5 1.1-3.3 3.3-5.9Z" }), _jsx("path", { d: "M10.6 13.1a1.5 1.5 0 0 0 1.4 1.3", fill: "none", stroke: A, strokeWidth: "1.3", strokeLinecap: "round" })] })),
    // Car cover: a draped curve over a low roofline.
    cover: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M3.5 16v-2c0-.8.5-1.4 1.2-1.6l2.3-.6 2.4-2.7c.4-.4.9-.6 1.4-.6h4.1c.6 0 1.1.3 1.5.7l2.3 2.6 2 .5c.7.2 1.3.8 1.3 1.6V16" }), _jsx("path", { d: "M4.6 12.3 7 11.6l2.4-2.7c.4-.4.9-.6 1.4-.6h4.1c.6 0 1.1.3 1.5.7l2.3 2.6 1.8.5v1.5c-.8.6-1.6.6-2.4 0-.8-.6-1.6-.6-2.4 0-.8.6-1.6.6-2.4 0-.8-.6-1.6-.6-2.4 0-.8.6-1.6.6-2.4 0-.8-.6-1.6-.6-2.4 0Z", fill: A, fillOpacity: ".14", stroke: A, strokeWidth: "1.1", strokeLinejoin: "round" }), _jsx("circle", { ...S, cx: "7.6", cy: "16.4", r: "1.6" }), _jsx("circle", { ...S, cx: "16.4", cy: "16.4", r: "1.6" })] })),
    // Floor mats: one mat with fine grooves, the heel pad in accent.
    mats: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M7.6 4h8.8c.5 0 .9.4 1 .9l1.9 14.2c.1.9-.6 1.7-1.5 1.7H6.2c-.9 0-1.6-.8-1.5-1.7L6.6 4.9c.1-.5.5-.9 1-.9Z" }), _jsx("path", { ...S, d: "M8.7 7.4h6.6M8.4 9.9h7.2M8.1 12.4h7.8", opacity: ".5" }), _jsx("rect", { x: "8.4", y: "15", width: "7.2", height: "3", rx: "1", fill: A, opacity: ".9" })] })),
    // Coating: a bead of water on a panel, with a small glint.
    coating: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M3.5 18.5h17" }), _jsx("path", { ...S, d: "M12 5.5c2.8 3.2 4.2 5.5 4.2 7.4a4.2 4.2 0 0 1-8.4 0c0-1.9 1.4-4.2 4.2-7.4Z" }), _jsx("path", { d: "M18.6 4.2v2.6M17.3 5.5h2.6", fill: "none", stroke: A, strokeWidth: "1.3", strokeLinecap: "round" }), _jsx("path", { d: "M10.3 13.4a1.8 1.8 0 0 0 1.5 1.6", fill: "none", stroke: A, strokeWidth: "1.3", strokeLinecap: "round" })] })),
    // Insurance: a fine shield, the tick in accent.
    insurance: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M12 3.6l6.8 2.5v5.3c0 4.1-2.8 7.4-6.8 9-4-1.6-6.8-4.9-6.8-9V6.1L12 3.6Z" }), _jsx("path", { d: "M9.2 12.1l2 2 3.7-4", fill: "none", stroke: A, strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round" })] })),
    // Road tax: a round disc with a fine inner ring, the year mark in accent.
    roadtax: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M3.8 18.5 6.2 7.3c.2-.8.9-1.3 1.7-1.3h8.2c.8 0 1.5.5 1.7 1.3l2.4 11.2Z" }), _jsx("path", { ...S, d: "M11 18.5 15.4 9", opacity: ".4" }), _jsx("circle", { cx: "8.6", cy: "15", r: "2.1", fill: "none", stroke: A, strokeWidth: "1.3" }), _jsx("circle", { cx: "8.6", cy: "15", r: ".8", fill: A })] })),
    // Extended warranty: a rosette seal with two ribbons.
    warranty: (_jsxs(_Fragment, { children: [_jsx("circle", { ...S, cx: "12", cy: "9.5", r: "5.6" }), _jsx("path", { ...S, d: "M9 14.3l-1.6 6 2.8-1.4 1.8 2.3M15 14.3l1.6 6-2.8-1.4-1.8 2.3" }), _jsx("circle", { cx: "12", cy: "9.5", r: "2.2", fill: A })] })),
    // Anything else the seller typed.
    other: (_jsxs(_Fragment, { children: [_jsx("path", { ...S, d: "M12 3.8l1.7 4.6 4.6 1.7-4.6 1.7L12 16.4l-1.7-4.6-4.6-1.7 4.6-1.7L12 3.8Z" }), _jsx("path", { d: "M18.2 15.6l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6Z", fill: A })] })),
};
export function OfferIcon({ name, size = 22, className = "" }) {
    return (_jsx("svg", { viewBox: "0 0 24 24", width: size, height: size, className: className, "aria-hidden": "true", focusable: "false", children: ICONS[name] || ICONS.other }));
}
// The fixed list a seller picks from, in the order a buyer reads them. en + ms.
export const GIFTS = [
    { key: "tint", en: "Tinted glass", short: "Tinted Glass", ms: "Cermin tinted" },
    { key: "dashcam", en: "Dashcam", short: "Dashcam", ms: "Dashcam" },
    { key: "fuel", en: "Full tank", short: "Full Tank", ms: "Tangki penuh" },
    { key: "service", en: "Free service (labour)", short: "Free Service", ms: "Servis percuma (upah)" },
    { key: "coating", en: "Coating", short: "Coating", ms: "Coating" },
    { key: "cover", en: "Car cover", short: "Car Cover", ms: "Car cover" },
    { key: "mats", en: "Floor mats", short: "Floor Mats", ms: "Karpet kereta" },
    { key: "insurance", en: "Insurance help", short: "Insurance", ms: "Bantuan insurans" },
    { key: "roadtax", en: "Road tax", short: "Road Tax", ms: "Cukai jalan" },
    { key: "warranty", en: "Extended warranty", short: "Warranty", ms: "Waranti lanjutan" },
];
export const giftLabel = (key, lang = "en") => (GIFTS.find((g) => g.key === key) || {})[lang === "ms" ? "ms" : "en"] || key;
// Two words at most, for the icon grid on an offer card.
export const giftShort = (key) => (GIFTS.find((g) => g.key === key) || {}).short || key;
