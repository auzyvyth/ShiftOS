import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck } from "lucide-react";
import { publicClient } from "../../supabaseClient.js";
import { priceBasis, payWarning, rm, colourSwatch } from "../../utils/newCars.js";
import { colourDot } from "../../utils/modelColours.js";
import { offerPrice, offerWords } from "../../utils/offerPrice.js";
import { urgencyWords, urgencyLine } from "../../utils/offerUrgency.js";
import OfferUrgency from "../offers/OfferUrgency.js";
import OfferNote from '../offers/OfferNote.js';
import { malaysiaDate } from "../../utils/myDay.js";
import { useTranslation } from 'react-i18next';
// NEWCAR-1: what the car page shows under a new-car advisor's CARD
// (car_listings.new_car_model_id). One read, get_new_car_listing_info, which
// only answers for a car the public can already see. Renders nothing for any
// other car, or when the read fails: the page above still works.
//
// Wording rule (CLAUDE.md "Agent page trust signals"): "advisor" is the
// seller's own stated role. Only advisor_verified (profiles.is_verified,
// granted by a person) may be called verified. We do not check employment
// with the brand, so nothing here says "authorised" or "official agent".
const STEPS = [
    ["Pick the variant and colour", "Ask which colours are in stock and how long the wait is."],
    ["Pay the booking fee", "Only into the brand's company account or at the showroom counter."],
    ["Loan approval", "The advisor sends your papers to the banks. The bank decides."],
    ["Registration and insurance", "Plate number, road tax and insurance are done before delivery."],
    ["Collect your car", "At the showroom, with a handover of the car and its warranty book."],
];
// CarDetailPage mounts this twice (mobile + desktop blocks, one CSS-hidden),
// so both share one request per listing. A failed read REJECTS and is dropped
// at once (2026-10-31): it used to settle as null and be kept for 60s, so one
// slow moment (a statement timeout) left a Live presenter card with no
// variants, no insurance estimate and no NCD for the rest of the live.
const pending = new Map();
// The last good answer per card, in memory AND on the device (VARIANTS-KEEP, 2026-11-14). A seller
// in a live flips between cars; the presenter used to blank a card's variants on every flip and
// wait on the database again, so a slow database (11:2x that day) left the chips empty mid-live
// and a Perodua advisor ended his stream. Public catalogue data only (prices, specs): no buyer or
// seller detail, so a device copy is safe. Shown at once, refreshed behind it; never cleared by
// a failed read.
const KEEP_KEY = "xd_ncinfo_";
const KEEP_MS = 7 * 86400000;
const lastGood = new Map();
function keptInfo(id) {
    if (!id)
        return null;
    if (lastGood.has(id))
        return lastGood.get(id);
    try {
        const raw = localStorage.getItem(KEEP_KEY + id);
        if (!raw)
            return null;
        const { at, data } = JSON.parse(raw);
        if (!data || Date.now() - at > KEEP_MS)
            return null;
        lastGood.set(id, data);
        return data;
    }
    catch {
        return null;
    }
}
function keepInfo(id, data) {
    if (!data)
        return;
    lastGood.set(id, data);
    try {
        localStorage.setItem(KEEP_KEY + id, JSON.stringify({ at: Date.now(), data }));
    }
    catch { /* full or blocked */ }
}
function loadInfo(id) {
    if (!pending.has(id)) {
        const p = publicClient.rpc("get_new_car_listing_info", { p_listing_id: id }).maybeSingle()
            .then(({ data, error }) => { if (error)
            throw error; if (data)
            keepInfo(id, data); return data || null; });
        pending.set(id, p);
        p.then(() => setTimeout(() => pending.delete(id), 60000), () => pending.delete(id));
    }
    return pending.get(id);
}
// specs = new_car_models.specs (migration 20261008f): per-variant figures from a
// published spec sheet, with spec_source + specs_checked. Anything a sheet did not
// state is simply absent, so every row is optional.
const n = (v) => Number(v).toLocaleString("en-MY");
export function specRows(i) {
    const s = i.specs || {};
    const dims = s.length_mm && s.width_mm && s.height_mm
        ? `${n(s.length_mm)} x ${n(s.width_mm)} x ${n(s.height_mm)} mm` : null;
    return [
        ["Body", i.body_type],
        ["Fuel", i.fuel_type],
        ["Gearbox", i.transmission],
        ["Drive", s.drive],
        ["Engine", s.engine_cc ? `${s.engine || ""} ${s.engine ? "(" : ""}${n(s.engine_cc)} cc${s.engine ? ")" : ""}`.trim() : s.engine],
        ["Power", s.power_ps ? `${s.power_ps} PS` : null],
        ["Torque", s.torque_nm ? `${s.torque_nm} Nm` : null],
        ["0-100 km/h", s.zero_100_s ? `${s.zero_100_s} s` : null],
        ["Economy", s.fuel_kml ? `${s.fuel_kml} km/L` : null],
        ["Battery", s.battery_kwh ? `${s.battery_kwh} kWh` : null],
        ["Range", s.range_km ? `${s.range_km} km` : s.ev_range_km ? `${s.ev_range_km} km EV` : null],
        ["Charging", s.dc_kw ? `${s.ac_kw ? `${s.ac_kw} kW AC, ` : ""}${s.dc_kw} kW DC` : null],
        ["Seats", s.seats ? String(s.seats) : null],
        ["Airbags", s.airbags ? String(s.airbags) : null],
        ["Safety rating", s.ncap],
        ["Size (L x W x H)", dims],
        ["Wheelbase", s.wheelbase_mm ? `${n(s.wheelbase_mm)} mm` : null],
        ["Weight", s.weight_kg ? `${n(s.weight_kg)} kg` : null],
        ["Boot", s.boot_l ? `${s.boot_l} L` : null],
        ["Fuel tank", s.fuel_tank_l ? `${s.fuel_tank_l} L` : null],
        ["Wheels", s.wheels],
        ["Tyres", s.tyres],
        ["Warranty", s.warranty],
        ["Battery warranty", s.battery_warranty],
    ].filter(([, v]) => v);
}
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : []);
const sourceHost = (u) => { try {
    return new URL(u).hostname.replace(/^www\./, "");
}
catch {
    return null;
} };
// The car page's tiles read the same row (Engine, Seats, Economy for a new car),
// through the same cached request, so the page and this panel cost one read.
export function useNewCarInfo(listingId) {
    const [state, setState] = useState(() => ({ id: listingId, info: keptInfo(listingId) }));
    // A new car paints its kept copy in the SAME render, never an empty frame.
    const info = state.id === listingId ? state.info : keptInfo(listingId);
    useEffect(() => {
        let alive = true;
        setState({ id: listingId, info: keptInfo(listingId) });
        if (!listingId)
            return undefined;
        // Keep trying while this car is on screen (1.5s, 3s, ... then every 8s). A kept copy stays
        // up the whole time; a failure never blanks it.
        let timer;
        const attempt = (n) => loadInfo(listingId).then((d) => { if (alive && d)
            setState({ id: listingId, info: d }); }, () => { if (alive)
            timer = setTimeout(() => attempt(n + 1), Math.min(1500 * (n + 1), 8000)); });
        attempt(0);
        return () => { alive = false; clearTimeout(timer); };
    }, [listingId]);
    return info;
}
// Load every model card's details once, in the background, so flipping cars in a live never
// waits on the database (LivePresenter calls it with its model cards when it opens).
export function preloadNewCarInfos(ids) {
    (ids || []).filter((id) => id && !lastGood.has(id)).forEach((id, i) => {
        setTimeout(() => { loadInfo(id).catch(() => { }); }, i * 150);
    });
}
// Several cards at once (the Live presenter's Budget tab prices every variant
// of every model card). ONE call for the whole list, get_new_car_variants_batch
// (migration 20261021f): it used to be one get_new_car_listing_info per card.
// Returns { [listingId]: { variants } } for the ones that answered. If the batch
// call fails (e.g. before that migration is applied), falls back to per card.
export function useNewCarInfos(listingIds) {
    const key = (listingIds || []).join(",");
    const [fresh, setFresh] = useState({});
    // Kept copies first (VARIANTS-KEEP), the latest answer on top: a failed or slow batch read
    // never leaves Budget or Adjust > Rebates without a card's variants.
    const infos = {};
    for (const id of key ? key.split(",") : []) {
        const kept = keptInfo(id);
        if (kept?.variants)
            infos[id] = { variants: kept.variants };
        if (fresh[id])
            infos[id] = fresh[id];
    }
    const setInfos = (m) => setFresh((prev) => ({ ...prev, ...m }));
    useEffect(() => {
        let alive = true;
        const ids = key ? key.split(",") : [];
        if (!ids.length)
            return undefined;
        const perCard = () => Promise.all(ids.map((id) => loadInfo(id).then((d) => [id, d], () => [id, null])))
            .then((pairs) => Object.fromEntries(pairs.filter(([, d]) => d)));
        publicClient.rpc("get_new_car_variants_batch", { p_listing_ids: ids })
            .then(({ data, error }) => (error
            ? perCard()
            : Object.fromEntries((data || []).map((r) => [r.listing_id, { variants: r.variants }]))))
            .then((m) => { if (alive)
            setInfos(m); }, () => { });
        return () => { alive = false; };
    }, [key]);
    return infos;
}
// One card covers every variant of a model (20261017c); `info.variants` lists
// them priced for the seller's zone, cheapest first. The buyer's pick is shared
// by every reader of the same listing (this panel is mounted twice, and the
// page's price block follows it), so it lives in a tiny module store.
const picks = new Map(); // listingId -> model_id
const pickSubs = new Set();
export function useNewCarVariant(listingId, info) {
    const [, bump] = useState(0);
    useEffect(() => {
        const f = () => bump((n) => n + 1);
        pickSubs.add(f);
        return () => { pickSubs.delete(f); };
    }, []);
    const variants = Array.isArray(info?.variants) ? info.variants.filter((v) => v.price != null) : [];
    const current = variants.find((v) => v.model_id === picks.get(listingId)) || variants[0] || null;
    const choose = (modelId) => pickNewCarVariant(listingId, modelId);
    return { variants, current, choose };
}
// Pick a variant for a card from outside its own screen (Budget -> Cars).
export function pickNewCarVariant(listingId, modelId) {
    picks.set(listingId, modelId);
    pickSubs.forEach((f) => f());
}
// The colour dots, under the variant chips on the car page (COLOUR-PHOTO, owner 2026-12-08). Names come
// from the picked variant's spec sheet; dot colour and photo from new_car_colours (colourRows). The page
// puts the picked colour's photo first. No colours = nothing.
export function ColourChips({ colours, picked, onPick, colourRows, th }) {
    const { t: tr } = useTranslation();
    if (!Array.isArray(colours) || colours.length === 0)
        return null;
    return (_jsxs("div", { style: { margin: "10px 0 4px" }, children: [_jsxs("p", { style: { margin: "0 0 8px", fontSize: 12, color: th.textSec }, children: [tr("newCarInfo.colour"), ": ", _jsx("strong", { style: { color: th.text, fontWeight: 600 }, children: picked || tr("newCarInfo.chooseColour") })] }), _jsx("div", { role: "radiogroup", "aria-label": tr("newCarInfo.colour"), style: { display: "flex", flexWrap: "wrap", gap: 8 }, children: colours.map((c) => {
                    const on = c === picked;
                    return (_jsx("button", { type: "button", role: "radio", "aria-checked": on, "aria-label": c, title: c, onClick: () => onPick(on ? null : c), style: { width: 34, height: 34, padding: 3, borderRadius: 999, cursor: "pointer", background: "none",
                            border: `2px solid ${on ? "var(--sp-accent,#dc2626)" : "transparent"}` }, children: _jsx("i", { style: { display: "block", width: "100%", height: "100%", borderRadius: 999, background: colourDot(colourRows, c, colourSwatch(c)),
                                boxShadow: `inset 0 0 0 1px ${th.border}` } }) }, c));
                }) })] }));
}
// OFFER-PRICE (owner 2026-12-21): the seller's live offer under the price on the car page, for the picked variant:
// "Rebat sehingga RM X" and "Serendah RM Y dengan rebat penuh". `offer` is the get_deals row for this card
// (hooks/useLiveOffers.js useOfferForCard). The words and the maths are utils/offerPrice.js. No offer = nothing.
// Owner design rules: no tint, no pill, no badge, so the colour is on the border only.
// OFFER-UNITS (owner 2026-12-21): the box opens with the urgency line in red text ("Unit terhad: baki 3 unit · Tamat dalam
// 4 hari", utils/offerUrgency.js), from the same get_deals row (units, units_at, until). It also shows with no rebate.
// OFFER-FROM (owner 2026-12-21: "add 'from - seller' after the offer, that way buyers won't come in and assume every models is
// the same, make that seller a link to their page"): "Daripada <seller>" under the offer, the name linking to /s/<slug>.
// Name and slug come from the same get_deals row (public_seller_name, no phone).
export function OfferPriceLine({ offer, variantId, price, th, align = "left" }) {
    const { t: tr, i18n: i } = useTranslation();
    const lang = String(i.language || "").startsWith("ms") ? "ms" : "en";
    const words = offerWords(offerPrice(offer, variantId, price), lang);
    const urgent = urgencyLine(urgencyWords(offer, malaysiaDate(), lang));
    if (!words && !urgent)
        return null;
    return (_jsxs("div", { style: { marginTop: 10, padding: "10px 12px", border: "1px solid var(--sp-accent,#dc2626)", borderRadius: 10, background: "transparent",
            textAlign: align, display: "inline-block", maxWidth: "100%" }, children: [urgent && _jsx(OfferUrgency, { offer: offer, today: malaysiaDate(), lang: lang, style: { margin: words ? "0 0 8px" : 0 } }), words && _jsx("p", { style: { margin: 0, fontSize: 14, fontWeight: 700, color: th.text, fontVariantNumeric: "tabular-nums" }, children: words.rebate }), words?.net && _jsx("p", { style: { margin: "3px 0 0", fontSize: 13.5, color: th.text, fontVariantNumeric: "tabular-nums" }, children: words.net }), offer?.slug && offer?.full_name && (_jsxs("p", { style: { margin: "4px 0 0", fontSize: 13.5, color: th.text }, children: [tr("newCarInfo.offerFrom"), " ", _jsx(Link, { to: `/s/${encodeURIComponent(offer.slug)}`, style: { color: "var(--sp-accent,#dc2626)", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }, children: offer.full_name })] })), words && _jsx("p", { style: { margin: "4px 0 0", fontSize: 12, color: th.textMuted, lineHeight: 1.5 }, children: tr("newCarInfo.offerFine") }), _jsx(OfferNote, { until: offer?.until, lang: lang, style: { color: th.text } })] }));
}
// The variant switch, under the PRICE on the car page (owner, 2026-10-17): it
// sat in this panel below the description, so a buyer saw the cheapest price
// with no variant name and nothing to tap. One picker only; this panel's specs
// follow it through the shared store above.
export function VariantChips({ variants, current, onPick, th }) {
    const { t: tr } = useTranslation();
    if (!variants || variants.length < 2)
        return null;
    return (_jsx("div", { role: "radiogroup", "aria-label": tr("newCarInfo.variant"), style: { display: "flex", flexWrap: "wrap", gap: 8, margin: "12px 0 4px" }, children: variants.map((v) => {
            const on = v.model_id === current?.model_id;
            return (_jsxs("button", { type: "button", role: "radio", "aria-checked": on, onClick: () => onPick(v.model_id), style: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, padding: "8px 12px", borderRadius: 10,
                    minWidth: 0, maxWidth: "100%", cursor: "pointer", fontFamily: "inherit", textAlign: "left",
                    border: `1px solid ${on ? "var(--sp-accent,#dc2626)" : th.border}`, background: on ? "rgba(220,38,38,0.06)" : th.card }, children: [_jsx("span", { style: { fontSize: 13, fontWeight: on ? 700 : 500, color: th.text, overflowWrap: "anywhere" }, children: v.variant }), _jsx("span", { style: { fontSize: 12, color: th.textSec, fontVariantNumeric: "tabular-nums" }, children: rm(v.price) })] }, v.model_id));
        }) }));
}
export default function NewCarListingInfo({ listingId, sellerName, th }) {
    const { t: tr } = useTranslation();
    const raw = useNewCarInfo(listingId);
    const { current } = useNewCarVariant(listingId, raw);
    if (!raw)
        return null;
    // Specs, body, fuel and gearbox follow the picked variant; before 20261017c
    // there is no `variants` and the card's own variant is shown, as before.
    const info = current ? { ...raw, ...current, specs: current.specs || {} } : raw;
    const first = (sellerName || "").trim().split(/\s+/)[0] || "This advisor";
    const specs = specRows(info);
    const safety = list(info.specs?.safety);
    const equipment = list(info.specs?.features);
    const srcHost = sourceHost(info.specs?.spec_source);
    const checked = info.specs?.specs_checked
        ? new Date(info.specs.specs_checked).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })
        : null;
    const others = Array.isArray(info.other_cards) ? info.other_cards : [];
    const label = { fontSize: 10, textTransform: "uppercase", letterSpacing: "0.18em", color: th.textMuted, fontWeight: 700, margin: "0 0 14px" };
    const box = { background: th.card, border: `1px solid ${th.border}`, borderRadius: 12 };
    return (_jsxs("div", { style: { marginTop: 32, paddingTop: 28, borderTop: `1px solid ${th.border}` }, children: [_jsx("p", { style: label, children: tr("newCarInfo.newBrand", { brand: info.brand }) }), _jsxs("div", { style: { ...box, padding: "16px 18px" }, children: [_jsxs("p", { style: { margin: 0, fontSize: 15, fontWeight: 700, color: th.text, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }, children: [tr("newCarInfo.isAdvisor", { name: sellerName || tr("newCarInfo.thisSeller"), brand: info.brand }), info.advisor_verified && (_jsxs("span", { style: { display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, color: "#15803d" }, children: [_jsx(BadgeCheck, { size: 14 }), " ", tr("newCarInfo.verifiedByDrevo")] }))] }), _jsxs("p", { style: { margin: "8px 0 0", fontSize: 13, color: th.textSec, lineHeight: 1.6 }, children: [tr("newCarInfo.priceNote", { brand: info.brand, first }), " ", priceBasis(info.price_zone, info.effective_from)] })] }), specs.length > 0 && (_jsxs(_Fragment, { children: [_jsxs("p", { style: { ...label, marginTop: 24 }, children: [info.model, " ", info.variant, " specs"] }), _jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 1, ...box, overflow: "hidden", background: th.border }, children: specs.map(([k, v]) => (_jsxs("div", { style: { padding: "12px 14px", background: th.card, minWidth: 0 }, children: [_jsx("p", { style: { margin: "0 0 4px", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.14em", color: th.textMuted, fontWeight: 700 }, children: k }), _jsx("p", { style: { margin: 0, fontSize: 14, color: th.text, fontWeight: 500, overflowWrap: "anywhere" }, children: v })] }, k))) })] })), [["Safety and driver assist", safety], ["Equipment", equipment]].map(([title, items]) => items.length > 0 && (_jsxs(React.Fragment, { children: [_jsx("p", { style: { ...label, marginTop: 24 }, children: title }), _jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 7 }, children: items.map((t) => (_jsx("span", { style: { padding: "5px 12px", border: `1px solid ${th.border}`, borderRadius: 6, fontSize: 12, color: th.textSec, background: th.card2 }, children: t }, t))) })] }, title))), (specs.length > 0 || safety.length > 0) && (_jsxs("p", { style: { margin: "10px 0 0", fontSize: 12, color: th.textMuted, lineHeight: 1.6 }, children: [tr("newCarInfo.specsAsPublished", { source: srcHost ? tr("newCarInfo.specsSource", { host: srcHost, checked: checked ? tr("newCarInfo.specsChecked", { date: checked }) : "" }) : "" }), " ", tr("newCarInfo.equipNote", { brand: info.brand, first })] })), _jsx("p", { style: { ...label, marginTop: 24 }, children: tr("newCarInfo.howBuyingNewWorks") }), _jsx("ol", { style: { ...box, margin: 0, padding: "6px 18px", listStyle: "none" }, children: STEPS.map(([h, d], i) => (_jsxs("li", { style: { display: "flex", gap: 12, padding: "10px 0", borderTop: i ? `1px solid ${th.borderSec}` : "none" }, children: [_jsx("span", { style: { flexShrink: 0, width: 22, height: 22, borderRadius: 11, background: th.card2, color: th.text, fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", fontVariantNumeric: "tabular-nums" }, children: i + 1 }), _jsxs("span", { style: { minWidth: 0 }, children: [_jsx("span", { style: { display: "block", fontSize: 13.5, fontWeight: 600, color: th.text }, children: h }), _jsx("span", { style: { display: "block", fontSize: 12.5, color: th.textSec, lineHeight: 1.5, marginTop: 2 }, children: d })] })] }, h))) }), _jsx("p", { style: { margin: "10px 0 0", fontSize: 12, color: th.textMuted, lineHeight: 1.6 }, children: payWarning(info.brand) }), others.length > 0 && (_jsxs(_Fragment, { children: [_jsx("p", { style: { ...label, marginTop: 24 }, children: tr("newCarInfo.moreFrom", { first }) }), _jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: others.map((o) => (_jsxs(Link, { to: `/showroom/${o.slug || o.id}`, style: { ...box, display: "flex", alignItems: "center", gap: 12, padding: 8, textDecoration: "none", minWidth: 0 }, children: [_jsx("span", { style: { flexShrink: 0, width: 64, height: 44, borderRadius: 8, overflow: "hidden", background: th.card2 }, children: o.image && _jsx("img", { src: o.image, alt: "", loading: "lazy", style: { width: "100%", height: "100%", objectFit: "cover", display: "block" } }) }), _jsxs("span", { style: { flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600, color: th.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [o.brand ? `${o.brand} ` : "", o.model, " ", o.variant] }), _jsx("span", { style: { flexShrink: 0, fontSize: 13.5, fontWeight: 600, color: th.text, fontVariantNumeric: "tabular-nums", paddingRight: 6 }, children: rm(o.price) })] }, o.id))) })] }))] }));
}
