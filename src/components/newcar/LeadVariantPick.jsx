import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Loader2 } from "lucide-react";
import { useModalHistory } from "../../hooks/useModalHistory";
import useVisualViewport from "../../hooks/useVisualViewport";
import { useNewCarInfo } from "./NewCarListingInfo";
import { rm } from "../../utils/newCars";

// LEAD-VARIANT (owner, 2026-12-12): a lead on a new-car MODEL card (one card
// covers every variant) must say which variant the buyer wants, so the loan
// check prices the right car. Required, but only where the price list
// (new_car_models) has 2+ priced variants for that model: a used car, or a
// model with one variant, never asks. Saved on leads.new_car_model_id, the
// same column the Won confirm (WonVariantPick) and new_car_unit_on_won use,
// so the win starts on what was picked here. loan_check_link_create checks it
// again on the server ('pick_variant').

// True for a model card (not a sold unit). `car` is a myListings row.
export const isModelCard = (car) => !!(car?.new_car_model_id && !car?.new_car_unit);

// { loading, variants, needs, model, picked } for one model card.
export function useCardVariants(listingId, value) {
  const info = useNewCarInfo(listingId || null);
  const variants = Array.isArray(info?.variants) ? info.variants.filter((v) => v.price != null) : [];
  return {
    loading: !!listingId && !info,
    variants,
    model: info?.model || "",
    needs: variants.length >= 2,
    picked: variants.find((v) => v.model_id === value) || null,
  };
}

// The list itself: one row per variant, cheapest first, the price for the
// seller's zone. No default is ticked: "required" means the seller chooses.
export function VariantRows({ variants, value, onChange, PD, disabled }) {
  return (
    <div role="radiogroup" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {variants.map((v) => {
        const on = v.model_id === value;
        return (
          <button key={v.model_id} type="button" role="radio" aria-checked={on} disabled={disabled}
            onClick={() => onChange(v.model_id, v)}
            style={{
              display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left",
              padding: "11px 12px", borderRadius: PD.radius.row, border: "none", cursor: disabled ? "default" : "pointer",
              fontFamily: "inherit", background: on ? PD.text : PD.raised, color: on ? PD.card : PD.text,
            }}>
            <span style={{ width: 16, height: 16, borderRadius: 8, flexShrink: 0, boxSizing: "border-box",
              border: `2px solid ${on ? PD.card : PD.textMuted}`, background: on ? PD.card : "transparent",
              boxShadow: on ? `inset 0 0 0 3px ${PD.text}` : "none" }} />
            <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.variant}</span>
            <span style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{rm(v.price)}</span>
          </button>
        );
      })}
    </div>
  );
}

// After a model card is picked for a lead: "Which variant?" Nothing is linked
// until a variant is chosen (closing = no change). A model with under 2 priced
// variants never shows the list: it links straight away.
export function VariantSheet({ car, buyerName, PD, labels, onDone, onClose }) {
  const vv = useVisualViewport();
  const [value, setValue] = useState(null);
  const { loading, variants, needs, model } = useCardVariants(car.id, value);
  useModalHistory(true, onClose);
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);
  useEffect(() => {
    if (!loading && !needs) onDone(variants[0]?.model_id || null, variants[0] || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, needs]);
  // The price list never answered (a card not public yet, or offline): link the
  // car anyway; the side panel asks for the variant once the list loads.
  useEffect(() => {
    if (!loading) return undefined;
    const id = setTimeout(() => onDone(null), 8000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);
  const name = [car.year, car.brand, car.model].filter(Boolean).join(" ") || model;
  return createPortal(
    <div onClick={onClose} style={{ position: "fixed", left: 0, right: 0, top: vv.offsetTop, height: vv.height, zIndex: 1100, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={labels.title}
        style={{ width: "100%", maxWidth: 480, maxHeight: Math.max(260, vv.height - 24), display: "flex", flexDirection: "column", background: PD.card, borderRadius: `${PD.radius.card}px ${PD.radius.card}px 0 0`, overflow: "hidden", fontFamily: "inherit" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "16px 16px 12px", flexShrink: 0 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: PD.text }}>{labels.title}</p>
            <p style={{ margin: "2px 0 0", fontSize: 12.5, color: PD.textSec, lineHeight: 1.45 }}>{labels.sub(name, buyerName)}</p>
          </div>
          <button onClick={onClose} aria-label={labels.close} style={{ background: PD.raised, border: "none", cursor: "pointer", color: PD.textSec, borderRadius: 99, padding: 7, display: "flex" }}><X size={16} /></button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 16px 12px" }}>
          {loading || !needs
            ? <p style={{ margin: "8px 0 16px", display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: PD.textMuted }}><Loader2 size={14} className="animate-spin" /> {labels.loading}</p>
            : <VariantRows variants={variants} value={value} onChange={setValue} PD={PD} />}
        </div>
        <div style={{ padding: "10px 16px calc(14px + env(safe-area-inset-bottom))", flexShrink: 0 }}>
          <button type="button" disabled={!value} onClick={() => onDone(value, variants.find((v) => v.model_id === value) || null)} className={value ? "lk-red" : undefined}
            style={{ width: "100%", padding: "12px 14px", borderRadius: 99, border: "none", fontSize: 14, fontWeight: 700, fontFamily: "inherit",
              cursor: value ? "pointer" : "default", background: value ? PD.accent : PD.raised, color: value ? PD.onAccent : PD.textMuted }}>
            {value ? labels.confirm : labels.choose}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// The car card's name + price on a model card: the picked variant and ITS
// price; before a pick, the model and "From RM x" (the card's lowest).
export function ModelCarText({ listingId, value, name, fromPrice, fromLabel, PD }) {
  const { picked } = useCardVariants(listingId, value);
  return (
    <>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {name}{picked ? ` ${picked.variant}` : ""}
      </p>
      {(picked || fromPrice) && (
        <p style={{ margin: "2px 0 0", fontSize: 15, fontWeight: 700, color: PD.text }}>
          {picked ? rm(picked.price) : fromLabel(fromPrice)}
        </p>
      )}
    </>
  );
}

// In the lead's side panel, under the car. Picked: a small "Change variant"
// (the car card above already says which, at its price). Not picked: the
// list, marked as needed. Renders nothing for a used car or a one-variant model.
export function LeadVariantField({ listingId, value, onChange, PD, labels, saving }) {
  const { variants, needs, picked } = useCardVariants(listingId, value);
  const [open, setOpen] = useState(false);
  if (!needs) return null;
  if (picked && !open) {
    return (
      <button type="button" onClick={() => setOpen(true)} disabled={saving}
        style={{ marginTop: 8, fontSize: 11.5, padding: "5px 11px", borderRadius: 99, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" }}>
        {labels.change}
      </button>
    );
  }
  return (
    <div style={{ marginTop: 8 }}>
      <p style={{ margin: "0 0 6px", fontSize: 12, fontWeight: 600, color: picked ? PD.textSec : PD.accentText }}>{picked ? labels.variant : labels.needed}</p>
      <VariantRows variants={variants} value={value} disabled={saving} PD={PD}
        onChange={(id, v) => { setOpen(false); if (id !== value) onChange(id, v); }} />
    </div>
  );
}

// LEAD-REBATE (owner, 2026-12-12): the rebate on this deal, typed by the seller
// under the variant. Saved on leads.car_rebate; the buyer's loan form and its
// result use price minus rebate (_loan_link_car). Empty = no rebate. If the
// Live presenter has a rebate for this car / variant on this device
// (xd_live_rebates, keyed like rebateKey), it is offered as one tap, never
// saved by itself.
const liveRebateFor = (listingId, variantId) => {
  try {
    const saved = JSON.parse(localStorage.getItem("xd_live_rebates") || "null");
    const r = saved?.rebates || {};
    const n = Number(r[variantId ? `${listingId}:${variantId}` : listingId]);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  } catch { return null; }
};

export function LeadRebateField({ listingId, variantId, value, onSave, PD, labels, saving }) {
  const { variants, needs, picked, loading } = useCardVariants(listingId, variantId);
  // The price the rebate comes off: the picked variant, or the only one.
  const price = picked ? picked.price : !needs && variants.length === 1 ? variants[0].price : 0;
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => { setText(value ? String(value) : ""); }, [value]);
  const live = !value ? liveRebateFor(listingId, variantId) : null;
  const n = Math.round(Number(String(text).replace(/\D/g, "")) || 0);
  const tooBig = price > 0 && n >= price;
  const commit = (v) => {
    const next = Math.round(Number(String(v).replace(/\D/g, "")) || 0);
    if (price > 0 && next >= price) return;
    if ((next || null) !== (Number(value) || null)) onSave(next > 0 ? next : null, price);
  };
  if (loading || !(price > 0)) return null; // pick the variant first
  return (
    <div style={{ marginTop: 10 }}>
      <label style={{ display: "block", margin: "0 0 6px", fontSize: 12, fontWeight: 600, color: PD.textSec }}>
        {labels.title}
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 12px", borderRadius: PD.radius.row, background: PD.raised }}>
        <span style={{ fontSize: 13, color: PD.textMuted }}>RM</span>
        <input inputMode="numeric" value={text} disabled={saving} placeholder="0"
          onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 6))}
          onBlur={() => commit(text)}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          aria-label={labels.title}
          style={{ flex: 1, minWidth: 0, padding: "11px 0", border: "none", outline: "none", background: "transparent", color: PD.text, fontSize: 14, fontWeight: 600, fontFamily: "inherit", fontVariantNumeric: "tabular-nums" }} />
        {saving && <Loader2 size={14} className="animate-spin" color={PD.textMuted} />}
      </div>
      {tooBig
        ? <p style={{ margin: "5px 0 0", fontSize: 11.5, color: PD.accentText }}>{labels.tooBig}</p>
        : n > 0 && price > 0
          ? <p style={{ margin: "5px 0 0", fontSize: 11.5, color: PD.textMuted }}>{labels.after(rm(price - n))}</p>
          : <p style={{ margin: "5px 0 0", fontSize: 11.5, color: PD.textMuted }}>{labels.hint}</p>}
      {live && !text && (
        <button type="button" onClick={() => { setText(String(live)); commit(live); }} disabled={saving}
          style={{ marginTop: 6, fontSize: 11.5, padding: "5px 11px", borderRadius: 99, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" }}>
          {labels.useLive(rm(live))}
        </button>
      )}
    </div>
  );
}

// LEAD-REBATE (owner, 2026-12-12): before a loan check link goes out on a
// new-car lead with no rebate, ask once. "No rebate" carries on; a typed rebate
// is saved on the lead first, so the buyer's form already uses price minus it.
// The Live presenter's rebate for this car / variant (this device) is prefilled.
export function RebateAskSheet({ listingId, variantId, carLabel, price, PD, labels, onSend, onNone, onClose }) {
  const vv = useVisualViewport();
  const live = liveRebateFor(listingId, variantId);
  const [text, setText] = useState(live ? String(live) : "");
  useModalHistory(true, onClose);
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);
  const n = Math.round(Number(String(text).replace(/\D/g, "")) || 0);
  const tooBig = n >= price;
  const ok = n > 0 && !tooBig;
  return createPortal(
    <div onClick={onClose} style={{ position: "fixed", left: 0, right: 0, top: vv.offsetTop, height: vv.height, zIndex: 1100, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={labels.title}
        style={{ width: "100%", maxWidth: 480, background: PD.card, borderRadius: `${PD.radius.card}px ${PD.radius.card}px 0 0`, fontFamily: "inherit", padding: "16px 16px calc(14px + env(safe-area-inset-bottom))" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: PD.text }}>{labels.title}</p>
            <p style={{ margin: "2px 0 0", fontSize: 12.5, color: PD.textSec, lineHeight: 1.45 }}>{labels.sub(carLabel, rm(price))}</p>
          </div>
          <button onClick={onClose} aria-label={labels.close} style={{ background: PD.raised, border: "none", cursor: "pointer", color: PD.textSec, borderRadius: 99, padding: 7, display: "flex" }}><X size={16} /></button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 12px", borderRadius: PD.radius.row, background: PD.raised }}>
          <span style={{ fontSize: 13, color: PD.textMuted }}>RM</span>
          <input inputMode="numeric" value={text} placeholder="0" aria-label={labels.title}
            onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 6))}
            style={{ flex: 1, minWidth: 0, padding: "12px 0", border: "none", outline: "none", background: "transparent", color: PD.text, fontSize: 15, fontWeight: 600, fontFamily: "inherit", fontVariantNumeric: "tabular-nums" }} />
        </div>
        <p style={{ margin: "6px 0 12px", fontSize: 11.5, color: tooBig && n > 0 ? PD.accentText : PD.textMuted, minHeight: 16 }}>
          {n > 0 ? (tooBig ? labels.tooBig : labels.after(rm(price - n))) : ""}
        </p>
        <button type="button" disabled={!ok} onClick={() => onSend(n)} className={ok ? "lk-red" : undefined}
          style={{ width: "100%", padding: "12px 14px", borderRadius: 99, border: "none", fontSize: 14, fontWeight: 700, fontFamily: "inherit",
            background: ok ? PD.accent : PD.raised, color: ok ? "#fff" : PD.textMuted, cursor: ok ? "pointer" : "default" }}>
          {labels.save}
        </button>
        <button type="button" onClick={onNone}
          style={{ width: "100%", marginTop: 8, padding: "12px 14px", borderRadius: 99, border: "none", fontSize: 14, fontWeight: 600, fontFamily: "inherit", background: PD.raised, color: PD.text, cursor: "pointer" }}>
          {labels.none}
        </button>
      </div>
    </div>,
    document.body,
  );
}
