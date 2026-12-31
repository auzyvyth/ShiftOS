import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { CalendarClock, Clock, Flame, Gem, Package, TrendingUp } from 'lucide-react';
import { urgencyParts } from '../../utils/offerUrgency.js';
// OFFER-LOOK (owner 2026-12-21: the offer labels should look "more exclusive" and carry "more urgency"). One look for the
// seller's offer label everywhere it shows: the label word in red capitals with its own icon, the units left beside it, and
// the end date in its own line with a clock, red when it ends today or tomorrow. Words and rules: utils/offerUrgency.js
// (urgencyParts). Design rules (owner): no tint, no fill, no pill, no badge. Colour sits on the text and on one red rule at
// the left edge only. The dot beside "Tamat ..." pulses in the last 3 days, and stays still for people who turn motion off.
// Used by: ModelPicker + PromoBoard (seller page), NewCarListingInfo (car page), NewCarModelPage, DealsPage.
//
// Props: offer (page_site promo or get_deals row), today (YYYY-MM-DD, Malaysia), lang ('ms' | 'en'),
// showEnding (false where the box already prints the end date), style (outer margin etc.).
const ICONS = { limited: Package, last: Flame, rare: Gem, demand: TrendingUp, yearend: CalendarClock };
const RED = 'var(--sp-accent,#dc2626)';
const INK = '#111827';
const CSS = `
.ou{display:flex;flex-direction:column;gap:3px;border-left:3px solid ${RED};padding:1px 0 1px 9px;background:none;text-align:left}
.ou-l{display:flex;align-items:center;flex-wrap:wrap;gap:2px 6px;color:${RED};line-height:1.3}
.ou-w{font-size:12px;font-weight:800;letter-spacing:.09em;text-transform:uppercase}
.ou-d{font-size:12.5px;font-weight:700;color:${INK}}
.ou-e{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:${INK};line-height:1.3}
.ou-e.now{color:${RED}}
.ou-dot{width:7px;height:7px;border-radius:50%;background:${RED};flex-shrink:0;animation:ou-pulse 1.6s ease-in-out infinite}
@keyframes ou-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.7)}}
@media (prefers-reduced-motion:reduce){.ou-dot{animation:none}}
`;
export default function OfferUrgency({ offer, today, lang = 'en', showEnding = true, style }) {
    const p = urgencyParts(offer, today, lang);
    if (!p)
        return null;
    const ending = showEnding ? p.ending : '';
    if (!p.word && !ending)
        return null;
    const Icon = ICONS[p.tag] || null;
    const now = p.daysLeft != null && p.daysLeft <= 1;
    const hot = p.daysLeft != null && p.daysLeft <= 3;
    return (_jsxs("div", { className: "ou", role: "note", style: style, children: [_jsx("style", { children: CSS }), p.word && (_jsxs("span", { className: "ou-l", children: [Icon && _jsx(Icon, { size: 14, strokeWidth: 2.6, "aria-hidden": "true" }), _jsx("span", { className: "ou-w", children: p.word }), p.detail && _jsxs("span", { className: "ou-d", children: ["\u00B7 ", p.detail] })] })), ending && (_jsxs("span", { className: `ou-e${now ? ' now' : ''}`, children: [hot ? _jsx("span", { className: "ou-dot", "aria-hidden": "true" }) : _jsx(Clock, { size: 13, strokeWidth: 2.4, color: RED, "aria-hidden": "true" }), ending] }))] }));
}
