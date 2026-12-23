import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, Info } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { getDealerIdFromProfile } from "../../hooks/useProfile";
import { groupByModel, rm, priceBasis, addCardsArgs } from "../../utils/newCars";
import { useTranslation } from 'react-i18next';
import ModelYearPick from "./ModelYearPick";

// NEWCAR-1: the add-car form for a new-car advisor (Proton / Perodua / Toyota / BYD / Honda).
// Rendered by CarForm in place of the used-car form when
// profile.seller_type === 'new_car' (owner, 2026-10-08).
//
// A card is a normal car_listings row with new_car_model_id set, so it gets the
// same card, copy tools and performance stats as a used car. What the advisor
// does NOT type: brand, model, variant, price. The DB trigger new_car_card_fill
// copies them from new_car_models, priced for the advisor's zone, and re-prices
// the card whenever the console price changes. The advisor adds colour and words.
// PHOTOS = the console's, always (owner, 2026-12-13: "standardize everything"):
// new_car_model_media is the one photo set per model, the card follows it
// (new_car_media_sync), and this form never uploads or changes a card's photos.
//
// One card per MODEL (owner, 2026-10-17; it was one per variant): the seller
// picks "e.MAS 7", the card shows "from" the cheapest variant, and the buyer
// switches Prime / Premium / Premium Plus on the car page. The DB anchors the
// card on the cheapest variant for the seller's zone (new_car_card_fill,
// 20261017c), so the form just sends the model's cheapest priced variant.
//
// MODEL-YEAR (owner, 2026-12-21): the advisor picks the card's model year (this year or last year,
// ModelYearPick.jsx) and it is saved to car_listings.year with colour and description. The trigger
// keeps a set year; price and specs still follow new_car_models whatever the year.

const themes = {
  light: { fg: "#111827", sub: "var(--sp-muted,#6b7280)", line: "var(--sp-soft,#e5e7eb)", card: "#fff", soft: "#f9fafb", input: "#fff", on: "rgba(220,38,38,0.06)", onLine: "var(--sp-accent,#dc2626)" },
  dark:  { fg: "var(--sp-text,#f1f5f9)", sub: "var(--sp-sec,#9ca3af)", line: "rgba(255,255,255,0.1)", card: "rgba(255,255,255,0.03)", soft: "rgba(255,255,255,0.04)", input: "rgba(255,255,255,0.05)", on: "rgba(220,38,38,0.12)", onLine: "rgba(220,38,38,0.5)" },
};

// DB exception -> a reason key (words in i18n newCarForm.err.*). A new code needs a line
// here AND in en.json + ms.json. `info` = a plan/limit fact, shown as a calm note, not red.
const SAVE_REASONS = [
  ["new_car_no_price_for_zone", "noPrice"], ["no_price_for_area", "noPrice"],
  ["new_car_wrong_brand", "wrongBrand"], ["new_car_no_brand", "wrongBrand"],
  ["new_car_model_unavailable", "unavailable"], ["add_cards_unavailable", "unavailable"],
  ["add_cards_no_photos", "noPhotos"],
  ["add_cards_already_listed", "already"], ["23505", "already"], ["one_card_per", "already"],
  ["listing_cap_exceeded", "cap", true],
  ["subscription_inactive", "plan", true],
  ["not_signed_in", "signIn"],
];
function saveError(e) {
  const m = `${e?.message || ""} ${e?.code || ""}`;
  const hit = SAVE_REASONS.find(([code]) => m.includes(code));
  return hit ? { key: hit[1], info: !!hit[2] } : { key: "generic", info: false };
}

export default function NewCarForm({ profile, brand: brandProp, listing, onCreate, onUpdate, onUseUsedForm, onOpenNewCars, dark = false }) {
  const { t } = useTranslation();
  const th = dark ? themes.dark : themes.light;
  // MULTI-BRAND: CarKindChooser passes the brand picked for this card (any of the seller's
  // brands); without it the main brand, as before.
  const brand = brandProp || profile?.new_car_brand || "";
  const editing = !!listing;
  const [rows, setRows] = useState(null);
  const [taken, setTaken] = useState(new Set());
  const [loadErr, setLoadErr] = useState("");
  const [model, setModel] = useState(editing ? listing.model : "");
  const [colour, setColour] = useState(editing ? listing.colour || "" : "");
  const [desc, setDesc] = useState(editing ? listing.description || "" : "");
  const [year, setYear] = useState(editing ? Number(listing.year) || new Date().getFullYear() : new Date().getFullYear());
  const [saving, setSaving] = useState(false);
  const [editLoaded, setEditLoaded] = useState(!editing);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!brand || editing) return;
    let alive = true;
    const dealerId = getDealerIdFromProfile(profile);
    Promise.all([
      supabase.rpc("get_my_new_car_catalogue", { p_brand: brand }),
      supabase.from("car_listings").select("new_car_model_id")
        .eq("dealer_id", dealerId).not("new_car_model_id", "is", null)
        .eq("new_car_unit", false).not("status", "in", "(sold,archived)"),
    ]).then(([cat, mine]) => {
      if (!alive) return;
      if (cat.error) { setLoadErr("Couldn't load the price list. Try again in a moment."); setRows([]); return; }
      setRows(cat.data || []);
      // Before tonight's migration the column does not exist: no cards yet.
      if (!mine.error) setTaken(new Set((mine.data || []).map((r) => r.new_car_model_id)));
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand, editing, profile?.id]);

  // Editing: read the card's own fields fresh. The panels' listing selects do
  // not all carry description, and saving a blank would wipe it.
  useEffect(() => {
    if (!editing) return;
    let alive = true;
    supabase.from("car_listings").select("colour, description, year").eq("id", listing.id).maybeSingle()
      .then(({ data }) => {
        if (!alive || !data) return;
        setEditLoaded(true);
        setColour(data.colour || "");
        setDesc(data.description || "");
        if (data.year) setYear(Number(data.year));
      });
    return () => { alive = false; };
  }, [editing, listing?.id]);

  const groups = useMemo(() => groupByModel(rows || []), [rows]);
  const variants = groups.find((g) => g.model === model)?.variants || [];
  // Models already on this seller's page (any variant of it = the model's card).
  const takenModels = useMemo(
    () => new Set((rows || []).filter((r) => taken.has(r.model_id)).map((r) => r.model)),
    [rows, taken]);
  const cheapest = (vs) => vs.filter((v) => v.price != null).sort((a, b) => a.price - b.price)[0] || null;
  const chosen = model && !takenModels.has(model) ? cheapest(variants) : null;

  // The platform's photos for this model (new_car_model_media, set in the console).
  // Every card shows these, new or edited (null = still loading).
  const photoBrand = editing ? listing.brand : brand;
  const photoModel = editing ? listing.model : model;
  const [stock, setStock] = useState(null);
  useEffect(() => {
    if (!photoBrand || !photoModel) { setStock(null); return undefined; }
    let alive = true;
    setStock(null);
    supabase.from("new_car_model_media").select("images").eq("brand", photoBrand).eq("model", photoModel).maybeSingle()
      .then(({ data }) => { if (alive) setStock((data?.images || []).filter(Boolean)); });
    return () => { alive = false; };
  }, [photoBrand, photoModel]);
  const hasStock = !!stock?.length;

  const canSave = (editing ? editLoaded : chosen?.price != null && hasStock) && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setError("");
    const fields = { colour: colour.trim() || null, description: desc.trim() || null, year };
    try {
      if (!editing) {
        // new_car_add_cards is the only thing allowed to mark a card as stock-photo
        // (it follows later console photo changes). It makes the card; we add the words.
        const { data: res, error: re } = await supabase.rpc("new_car_add_cards", addCardsArgs([model], brand, profile));
        if (re) throw re;
        const result = res?.[0]?.result;
        if (result === "no_price_for_area") throw new Error("new_car_no_price_for_zone");
        if (result !== "added") throw new Error(`add_cards_${result || "failed"}`);
        let q = supabase.from("car_listings")
          .update({ colour: fields.colour, description: fields.description, year: fields.year })
          .eq("dealer_id", getDealerIdFromProfile(profile)).eq("brand", brand).eq("model", model)
          .eq("new_car_unit", false).not("new_car_model_id", "is", null).not("status", "in", "(sold,archived)");
        const { data: card, error: ce } = await q.select("*").limit(1);
        if (ce) throw ce;
        onCreate?.(card?.[0]);
      } else if (editing) {
        const { data, error: e } = await supabase.from("car_listings").update(fields).eq("id", listing.id).select("*").single();
        if (e) throw e;
        onUpdate?.(data);
      }
    } catch (e) {
      setError(saveError(e));
    }
    setSaving(false);
  };

  const box = { background: th.card, border: `1px solid ${th.line}`, borderRadius: 12 };
  const h = { margin: "0 0 8px", fontSize: 13, fontWeight: 700, color: th.fg };
  const sub = { margin: 0, fontSize: 12.5, color: th.sub, lineHeight: 1.55 };
  const tile = (on, off) => ({
    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, width: "100%",
    padding: "11px 12px", borderRadius: 10, cursor: off ? "default" : "pointer", fontFamily: "inherit", textAlign: "left",
    background: on ? th.on : th.input, border: `1px solid ${on ? th.onLine : th.line}`, color: th.fg, opacity: off ? 0.55 : 1,
  });
  const input = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, border: `1px solid ${th.line}`, background: th.input, color: th.fg, fontSize: 14, fontFamily: "inherit" };

  if (!brand) {
    return (
      <div style={{ ...box, padding: 16 }}>
        <p style={h}>{t("newCarForm.pickYourBrandFirst")}</p>
        <p style={sub}>{t("newCarForm.chooseProtonPeroduaToyotaByd")}</p>
        {onOpenNewCars && <button type="button" onClick={onOpenNewCars} style={{ ...tile(true), marginTop: 12, justifyContent: "center", fontWeight: 600 }}>{t("newCarForm.openNewCarsSettings")}</button>}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, color: th.fg }}>
      {/* 1. Which car. Locked when editing: changing the variant is a new card. */}
      <div style={{ ...box, padding: 14 }}>
        {editing ? (
          <>
            <p style={h}>{listing.brand} {listing.model}</p>
            <p style={sub}>{t("newCarForm.fromPriceEvery", { price: rm(listing.selling_price) })}</p>
          </>
        ) : rows === null ? (
          <p style={sub}>{t("newCarForm.loadingModels", { brand })}</p>
        ) : loadErr ? (
          <p style={{ ...sub, color: "#f59e0b" }}>{loadErr}</p>
        ) : rows.length === 0 ? (
          <p style={sub}>{t("newCarForm.addingPriceList", { brand })}</p>
        ) : !model ? (
          <>
            <p style={h}>{t("newCarForm.whichModel", { brand })}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 140px), 1fr))", gap: 8 }}>
              {groups.map((g) => {
                const has = takenModels.has(g.model);
                const from = cheapest(g.variants);
                return (
                  <button key={g.model} type="button" disabled={has || !from} style={tile(false, has || !from)} onClick={() => setModel(g.model)}>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: "block", fontWeight: 700 }}>{g.model}</span>
                      <span style={{ fontSize: 11.5, color: th.sub }}>
                        {has ? t("newCarForm.onYourPage") : from ? t("newCarForm.fromPrice", { price: rm(from.price) }) : t("newCarForm.noPriceForYourArea")}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setModel("")}
              style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", padding: 0, marginBottom: 8, color: th.sub, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>
              <ChevronLeft size={14} /> {t("newCarForm.allModels")}
            </button>
            <p style={h}>{brand} {model}</p>
            <p style={{ ...sub, marginBottom: 8 }}>{t("newCarForm.oneCardCoversEveryVariant")}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {variants.map((v) => (
                <div key={v.model_id} style={{ ...tile(false, v.price == null), cursor: "default" }}>
                  <span style={{ minWidth: 0, fontWeight: 600 }}>{v.variant}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0, fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>
                    {rm(v.price) || t("newCarForm.noPriceYet")}
                  </span>
                </div>
              ))}
            </div>
            <p style={{ ...sub, fontSize: 11.5, marginTop: 8 }}>{t("newCarForm.priceBasisNote", { basis: priceBasis(rows[0]?.price_zone), brand })}</p>
          </>
        )}
      </div>

      {/* 2. Photos: the console's, view only (one photo set per model for every seller). */}
      {(editing || chosen) && (
        <div style={{ ...box, padding: 14 }}>
          <p style={h}>{t("newCarForm.photos")}</p>
          <p style={{ ...sub, marginBottom: 10 }}>
            {stock === null ? t("newCarForm.loadingPhotos") : hasStock ? t("newCarForm.drevoSPhotosOfThis") : t("newCarForm.err.noPhotos")}
          </p>
          {hasStock && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(86px, 1fr))", gap: 8 }}>
              {stock.slice(0, 6).map((u, i) => (
                <div key={u} style={{ position: "relative", aspectRatio: "4 / 3", borderRadius: 8, overflow: "hidden", background: th.soft }}>
                  <img src={u} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {i === 0 && <span style={{ position: "absolute", left: 4, bottom: 4, fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 6, background: "rgba(0,0,0,0.6)", color: "#fff" }}>{t("newCarForm.cover")}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. The words. Optional: the card already has the official name and price. */}
      {(editing || chosen) && (
        <div style={{ ...box, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <ModelYearPick value={year} onChange={setYear} th={th} />
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, fontWeight: 600, color: th.sub }}>
            {t("newCarForm.coloursYouCanGetOptional")}
            <input style={input} value={colour} onChange={(e) => setColour(e.target.value)} placeholder={t("newCarForm.eGSnowWhiteArmour")} maxLength={120} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, fontWeight: 600, color: th.sub }}>
            {t("newCarForm.whatYouOfferOptional")}
            <textarea style={{ ...input, minHeight: 96, resize: "vertical" }} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={2000}
              placeholder={t("newCarForm.deliveryTimeTradeInHelp")} />
          </label>
        </div>
      )}

      {error && (typeof error === "string" ? (
        <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "#f87171" }}>{error}</p>
      ) : error.info ? (
        <div role="status" style={{ ...box, padding: "12px 14px", display: "flex", gap: 10, alignItems: "flex-start" }}>
          <Info size={16} style={{ flexShrink: 0, marginTop: 1, color: th.sub }} />
          <p style={{ ...sub, color: th.fg }}>{t(`newCarForm.err.${error.key}`)}</p>
        </div>
      ) : (
        <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "#f87171" }}>{t(`newCarForm.err.${error.key}`)}</p>
      ))}

      {(editing || chosen) && (
        <button type="button" onClick={save} disabled={!canSave}
          style={{ height: 46, borderRadius: 12, border: "none", background: canSave ? "var(--sp-accent,#dc2626)" : th.soft, color: canSave ? "#fff" : th.sub, fontSize: 15, fontWeight: 700, cursor: canSave ? "pointer" : "default", fontFamily: "inherit" }}>
          {saving ? t("newCarForm.saving") : editing ? t("newCarForm.saveChanges") : t("newCarForm.putItOnMyPage")}
        </button>
      )}

      {!editing && onUseUsedForm && (
        <button type="button" onClick={onUseUsedForm}
          style={{ background: "none", border: "none", color: th.sub, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline", alignSelf: "center" }}>
          {t("newCarForm.sellingAUsedOrRecon")}
        </button>
      )}
    </div>
  );
}
