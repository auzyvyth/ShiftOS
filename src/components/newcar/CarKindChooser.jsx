import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { NEW_CAR_BRANDS, MAX_SELLER_BRANDS } from "../../utils/newCars";
import useSellerBrands from "../../hooks/useSellerBrands";
import NewCarForm from "./NewCarForm";

// The first screen of Add car for a salesman: Used, Recon or New. Used and
// Recon open the used-car form with the condition already set; New asks the
// brand (the price-list brands, NEW_CAR_BRANDS) and opens NewCarForm, or
// "Other brand" opens the used-car form with the condition set to new. Owner's call
// (2026-10-17): one Add car for everyone, because many new-car advisors also
// broker used and recon cars for other dealers.
//
// MULTI-BRAND (owner, 2026-12-21): a seller holds up to 4 new-car brands
// (profiles.new_car_brands, read with hooks/useSellerBrands.js; new_car_card_fill
// checks every card against that list). Picking one of their brands goes straight
// to the form. Picking a brand they don't sell yet asks first, then ADDS it to the
// list (nothing is replaced, so they keep showing on their other brands' pages).
// The fifth brand is refused here; Settings > New cars removes one.
//
// Rendered by CarForm; `renderUsed(defaults)` is the caller's
// own used-car form so each keeps its layout.
//
// `dark` MUST match the sheet it sits in: Lite's add-car sheet is white
// (CarFormModal), Premium's is #0d1117 (ListingFormModal). Drawn for white on
// the dark sheet, the headings went dark-on-dark and the tiles glared white.
// Every text node sets its colour explicitly; nothing inherits from the sheet.
// Words: `carKind.*` in src/i18n/locales/{en,ms}.json.
export default function CarKindChooser({ profile, dark = false, onCreate, onOpenNewCars, renderUsed }) {
  const { t } = useTranslation();
  const tr = (k, o) => t(`carKind.${k}`, o);
  const th = dark
    ? { fg: "var(--sp-text,#f1f5f9)", sub: "var(--sp-sec,#9ca3af)", line: "rgba(255,255,255,0.1)", tile: "rgba(255,255,255,0.04)", on: "rgba(255,255,255,0.04)", onLine: "var(--sp-accent,#dc2626)" }
    : { fg: "#111827", sub: "var(--sp-muted,#6b7280)", line: "var(--sp-soft,#e5e7eb)", tile: "#fff", on: "#fff", onLine: "var(--sp-accent,#dc2626)" }; // no tint: white, colour on the border
  const [kind, setKind] = useState(null); // null | used | recon | new | newOther
  const [brand, setBrand] = useState(null); // brand confirmed for this listing
  const [switchTo, setSwitchTo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [mine, setMine] = useSellerBrands(profile);
  // A private seller sells their own car; a price-list card is not theirs to make.
  const canNew = profile?.seller_type !== "private";

  const back = () => { setKind(null); setBrand(null); setSwitchTo(null); setError(""); };

  const pickBrand = async (b) => {
    setError("");
    if (mine.includes(b)) { setBrand(b); return; }
    if (mine.length >= MAX_SELLER_BRANDS) { setSwitchTo(null); setError(tr("tooMany", { max: MAX_SELLER_BRANDS })); return; }
    if (mine.length && switchTo !== b) { setSwitchTo(b); return; }
    setSaving(true);
    // Only the brands. seller_type stays as it is, so a broker who also sells
    // new stays a broker. A first brand is the main brand (new_car_brand); a further
    // one joins the list (needs migration 20261227a, else the save fails and says so).
    const next = [...mine, b];
    const patch = mine.length ? { new_car_brands: next } : { new_car_brand: b };
    const { error: e } = await supabase.from("profiles").update(patch).eq("id", profile.id);
    setSaving(false);
    if (e) { setError(tr("saveErr")); return; }
    setMine(next);
    setSwitchTo(null);
    setBrand(b);
  };

  const tile = (on) => ({
    display: "block", width: "100%", textAlign: "left", padding: "14px 14px", borderRadius: 12,
    cursor: "pointer", fontFamily: "inherit", color: th.fg,
    background: on ? th.on : th.tile, border: `1px solid ${on ? th.onLine : th.line}`,
  });
  const title = { margin: 0, fontSize: 15, fontWeight: 700, color: th.fg };
  const sub = { margin: "3px 0 0", fontSize: 12.5, color: th.sub, lineHeight: 1.5 };
  const backBtn = (
    <button type="button" onClick={back}
      style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", color: th.sub, fontSize: 13, cursor: "pointer", fontFamily: "inherit", padding: "0 0 10px" }}>
      <ChevronLeft size={15} /> {tr("back")}
    </button>
  );

  if (kind === "used" || kind === "recon") {
    return (
      <>
        {backBtn}
        {renderUsed(kind === "recon" ? { condition: "recon", isRecon: true } : { condition: "used", isRecon: false })}
      </>
    );
  }

  // OTHER-BRAND (owner, 2026-12-17): a new car of a brand with no price list
  // (Hyundai, Jetour...). It goes through the seller's own form with the
  // condition set to new, so mileage and paperwork are skipped and the seller
  // types the brand, model, variant and price. No new_car_model_id, so the
  // database leaves it alone (no price fill, no one-brand check) and the
  // profile's new_car_brand is not touched.
  if (kind === "newOther") {
    return (
      <>
        {backBtn}
        {renderUsed({ condition: "new", isRecon: false, mileage: "0", year: String(new Date().getFullYear()) })}
      </>
    );
  }

  if (kind === "new" && brand) {
    return (
      <>
        {backBtn}
        <NewCarForm dark={dark} profile={profile} brand={brand} onCreate={onCreate}
          onOpenNewCars={onOpenNewCars} onUseUsedForm={back} />
      </>
    );
  }

  if (kind === "new") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10, color: th.fg }}>
        {backBtn}
        <p style={title}>{tr("which")}</p>
        <p style={{ ...sub, marginTop: -6 }}>{tr("whichHint")}</p>
        {NEW_CAR_BRANDS.map((b) => (
          <button key={b} type="button" disabled={saving} onClick={() => pickBrand(b)} style={tile(mine.includes(b) || b === switchTo)}>
            <p style={title}>{b}</p>
            {mine.includes(b) && <p style={sub}>{tr("yours")}</p>}
          </button>
        ))}
        {switchTo && (
          <div style={{ padding: 12, borderRadius: 12, border: `1px solid ${th.line}`, background: th.tile }}>
            <p style={{ ...sub, marginTop: 0, color: th.fg }}>{tr("addBody", { mine: mine.join(", "), to: switchTo })}</p>
            <button type="button" disabled={saving} onClick={() => pickBrand(switchTo)}
              style={{ ...tile(true), marginTop: 10, textAlign: "center", fontWeight: 700, padding: "10px 12px" }}>
              {saving ? tr("saving") : tr("addBtn", { to: switchTo })}
            </button>
          </div>
        )}
        {error && <p style={{ ...sub, color: "#ef4444" }}>{error}</p>}
        <button type="button" disabled={saving} onClick={() => { setSwitchTo(null); setError(""); setKind("newOther"); }}
          style={{ ...tile(false), marginTop: 6, borderStyle: "dashed" }}>
          <p style={title}>{tr("otherBrand")}</p>
          <p style={sub}>{tr("otherBrandHint")}</p>
        </button>
      </div>
    );
  }

  const kinds = [
    { key: "used", label: tr("used"), hint: tr("usedHint") },
    { key: "recon", label: tr("recon"), hint: tr("reconHint") },
    ...(canNew ? [{ key: "new", label: tr("new"), hint: tr("newHint") }] : []),
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, color: th.fg }}>
      <p style={title}>{tr("what")}</p>
      {kinds.map((k) => (
        <button key={k.key} type="button" onClick={() => setKind(k.key)} style={tile(false)}>
          <p style={title}>{k.label}</p>
          <p style={sub}>{k.hint}</p>
        </button>
      ))}
    </div>
  );
}
