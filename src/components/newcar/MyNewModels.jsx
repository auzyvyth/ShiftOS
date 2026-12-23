import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";
import { NEW_CAR_BRANDS, MAX_SELLER_BRANDS, rm, groupByModel, priceBasis, addCardsArgs } from "../../utils/newCars";
import useSellerBrands from "../../hooks/useSellerBrands";
import { premiumDark as PD } from "../../theme/tokens";
import StarterModelPicker, { useStarterModels, addCardsSummary } from "./StarterModelPicker";
import { useTranslation } from 'react-i18next';

// NEWCAR-1: a new-car advisor's models. Rendered by BOTH
// Salesman Lite and Premium settings (one implementation, like ReferralCard).
//
// Prices are never typed here: they come from new_car_models (platform-run,
// console > Marketplace > New car prices) through get_my_new_car_catalogue,
// which also resolves the caller's price zone from their own state/city. So a
// Sabah advisor sees the Sabah price, and a zone with no price says so instead
// of quietly showing the Peninsular number.
//
// The price list is READ-ONLY. Since NEWCAR-2 (owner, 2026-10-22) the advisor
// can also tick models here to get a card each with the platform's photos
// (new_car_add_cards): the same picker signup shows, for accounts made in the
// console and advisors who signed up before it. Add car still makes a card
// with their own photos.
//
// MULTI-BRAND (owner, 2026-12-21): the brand buttons are a list, up to 4
// (profiles.new_car_brands, hooks/useSellerBrands.js). Tap = add or take off;
// the last brand can't be taken off here. The seller is listed on every new-car
// page of every brand ticked (get_new_model_advisors, migration 20261227a).
// With 2 or more brands, a second row picks which brand's models and prices
// are shown below. A broker keeps seller_type 'broker'.
//
// Design rules (owner): no tint and no pill shapes. A ticked brand is the card's
// own colour with a red border, not a filled chip.

// theme="premium" (Salesman Premium, premiumDark): no outlines, the picked
// brand is a solid red chip, no amber, and no heading (the Settings section
// above it is "New Cars"). Lite passes nothing and keeps LEGACY.
const LEGACY = {
  card: { padding: 16, background: "var(--sp-card,#0d1117)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12 },
  text: "var(--sp-text,#f1f5f9)", sec: "var(--sp-sec,#9ca3af)", muted: "var(--sp-muted,#6b7280)", row: "var(--sp-soft,#e5e7eb)",
  pillOn: { background: "transparent", border: "1px solid var(--sp-accent,#dc2626)", color: "var(--sp-text,#f1f5f9)" },
  pillOff: { background: "transparent", border: "1px solid rgba(255,255,255,0.12)", color: "#d1d5db" },
  group: { border: "1px solid rgba(255,255,255,0.07)" }, groupHead: "rgba(255,255,255,0.02)", line: "rgba(255,255,255,0.05)",
  idle: { background: "rgba(255,255,255,0.06)", color: "var(--sp-muted,#6b7280)" }, warn: "#fbbf24", ok: "#86efac",
};
const PREMIUM = {
  card: { padding: 18, background: PD.card, borderRadius: PD.radius.card },
  text: PD.text, sec: PD.textSec, muted: PD.textMuted, row: PD.text,
  pillOn: { background: "transparent", border: `1px solid ${PD.accent}`, color: PD.text },
  pillOff: { background: "transparent", border: `1px solid ${PD.line}`, color: PD.textSec },
  group: { background: PD.raised }, groupHead: "transparent", line: PD.line,
  idle: { background: PD.raised, color: PD.textMuted }, warn: PD.accentText, ok: PD.up,
};
const pill = (K, on) => ({
  flex: "1 1 72px", minWidth: 0, padding: "8px 10px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit",
  fontSize: 12.5, fontWeight: 700,
  ...(on ? K.pillOn : K.pillOff),
});

export default function MyNewModels({ profile, onProfileChange, onCardsAdded, theme }) {
  const { t } = useTranslation();
  const prem = theme === "premium";
  const K = prem ? PREMIUM : LEGACY;
  const [brands, setBrands] = useSellerBrands(profile); // every brand they sell
  const [brand, setBrand] = useState(profile?.new_car_brand || ""); // the one shown below
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);

  // The brand shown below is always one they sell (the main one first).
  useEffect(() => {
    setBrand((cur) => (brands.includes(cur) ? cur : brands[0] || ""));
  }, [brands]);

  const load = useCallback(async (b) => {
    if (!b) { setRows([]); return; }
    setLoading(true);
    setError("");
    const { data, error: e } = await supabase.rpc("get_my_new_car_catalogue", { p_brand: b });
    if (e) setError("Couldn't load the price list. Try again in a moment.");
    else setRows(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(brand); }, [brand, load]);

  const groups = useMemo(() => groupByModel(rows), [rows]);

  // Models this seller already has a live card for: not offered again.
  const starterModels = useStarterModels(brand);
  const [listed, setListed] = useState(null);
  const [ticked, setTicked] = useState([]);
  const [added, setAdded] = useState("");
  const loadListed = useCallback(async () => {
    if (!profile?.id || !brand) { setListed(new Set()); return; }
    const { data } = await supabase.from("car_listings").select("model")
      .eq("assigned_to", profile.id).eq("brand", brand).eq("new_car_unit", false)
      .not("new_car_model_id", "is", null).not("status", "in", "(sold,archived)");
    setListed(new Set((data || []).map((r) => r.model)));
  }, [profile?.id, brand]);
  useEffect(() => { setTicked([]); setAdded(""); loadListed(); }, [loadListed]);

  const addCards = async () => {
    if (!ticked.length) return;
    setBusy("cards");
    setError("");
    const { data, error: e } = await supabase.rpc("new_car_add_cards", addCardsArgs(ticked, brand, profile));
    if (e) { setBusy(null); setError("Couldn't add them. Try again in a moment."); return; }
    const names = (data || []).filter((r) => r.result === "added").map((r) => r.model);
    if (names.length && onCardsAdded) {
      const { data: cars } = await supabase.from("car_listings").select("*")
        .eq("assigned_to", profile.id).eq("brand", brand).eq("stock_photos", true).in("model", names);
      if (cars?.length) onCardsAdded(cars);
    }
    setAdded(addCardsSummary(data));
    setTicked([]);
    setBusy(null);
    loadListed();
  };
  const zone = rows[0]?.price_zone || "peninsular";

  // Tap a brand: add it, or take it off. The database keeps new_car_brand = the first of
  // the list (trg_profile_brands_sync), so the patch below mirrors that for the screen.
  const toggleBrand = async (b) => {
    if (!profile?.id || busy === "brand") return;
    setError("");
    const on = brands.includes(b);
    if (on && brands.length === 1) { setError(t("myModels.keepOneBrand")); return; }
    if (!on && brands.length >= MAX_SELLER_BRANDS) { setError(t("myModels.maxBrands", { max: MAX_SELLER_BRANDS })); return; }
    const next = on ? brands.filter((x) => x !== b) : [...brands, b];
    setBusy("brand");
    // A broker who also sells new stays a broker (owner, 2026-10-17).
    const sellerType = profile.seller_type === "broker" ? "broker" : "new_car";
    // A first brand only sets new_car_brand (works before migration 20261227a too).
    const patch = brands.length
      ? { seller_type: sellerType, new_car_brands: next }
      : { seller_type: sellerType, new_car_brand: b };
    const { error: e } = await supabase.from("profiles").update(patch).eq("id", profile.id);
    setBusy(null);
    if (e) { setError(t("myModels.brandSaveErr")); return; }
    setBrands(next);
    if (!on) setBrand(b);
    onProfileChange?.({ seller_type: sellerType, new_car_brand: next[0], new_car_brands: next });
  };

  return (
    <div style={K.card}>
      {!prem && <p style={{ margin: "0 0 6px", fontSize: 14, fontWeight: 600, color: K.text }}>{t("myModels.newCarsYouSell")}</p>}
      <p style={{ margin: 0, fontSize: 12.5, color: K.sec, lineHeight: 1.6 }}>
        {brands.length
          ? t("myModels.yourPageShowsTheModels")
          : t("myModels.sellNewProtonPeroduaToyota")}
      </p>

      <p style={{ margin: "14px 0 0", fontSize: 12.5, fontWeight: 600, color: K.text }}>{t("myModels.brandsYouSell", { max: MAX_SELLER_BRANDS })}</p>
      <p style={{ margin: "3px 0 0", fontSize: 12, color: K.muted, lineHeight: 1.55 }}>{t("myModels.brandsHint")}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        {NEW_CAR_BRANDS.map((b) => (
          <button key={b} type="button" aria-pressed={brands.includes(b)} disabled={busy === "brand"} onClick={() => toggleBrand(b)} style={pill(K, brands.includes(b))}>{b}</button>
        ))}
      </div>

      {brands.length > 1 && (
        <>
          <p style={{ margin: "16px 0 0", fontSize: 12.5, fontWeight: 600, color: K.text }}>{t("myModels.showModelsFor")}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            {brands.map((b) => (
              <button key={b} type="button" aria-pressed={b === brand} onClick={() => setBrand(b)}
                style={{ ...pill(K, b === brand), flex: "0 1 auto", padding: "7px 12px" }}>{b}</button>
            ))}
          </div>
        </>
      )}

      {error && <p role="alert" style={{ margin: "12px 0 0", fontSize: 12, color: K.warn }}>{error}</p>}

      {brand && listed && starterModels?.some((m) => !listed.has(m.model)) && (
        <div style={{ marginTop: 16 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 600, color: K.text }}>{t("myModels.putModelsOnYourPage")}</p>
          <StarterModelPicker brand={brand} models={starterModels} value={ticked} onChange={setTicked} exclude={listed} />
          <button type="button" disabled={!ticked.length || busy === "cards"} onClick={addCards}
            style={{ marginTop: 10, width: "100%", padding: "10px 12px", borderRadius: 9, border: "none", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
              cursor: ticked.length ? "pointer" : "default", ...(ticked.length ? { background: "var(--sp-accent,#dc2626)", color: "#fff" } : K.idle) }}>
            {busy === "cards" ? t("myModels.adding") : ticked.length ? t("myModels.putN", { count: ticked.length }) : t("myModels.tickTheModelsYouSell")}
          </button>
        </div>
      )}
      {added && <p role="status" style={{ margin: "10px 0 0", fontSize: 12.5, color: K.ok, lineHeight: 1.55 }}>{added}</p>}

      {brand && (
        loading ? (
          <p style={{ margin: "14px 0 0", fontSize: 12.5, color: K.muted }}>{t("myModels.loadingPrices", { brand })}</p>
        ) : rows.length === 0 ? (
          <p style={{ margin: "14px 0 0", fontSize: 12.5, color: K.sec, lineHeight: 1.6 }}>
            {t("myModels.addingPriceList", { brand })}
          </p>
        ) : (
          <>
            <p style={{ margin: "14px 0 8px", fontSize: 11.5, color: K.muted }}>
              {t("myModels.officialPriceList")} {priceBasis(zone)}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {groups.map((g) => {
                return (
                  <div key={g.model} style={{ ...K.group, borderRadius: prem ? PD.radius.row : 10, overflow: "hidden" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "9px 12px", background: K.groupHead }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: K.text, minWidth: 0 }}>{brand} {g.model}</span>
                    </div>
                    {g.variants.map((v) => (
                      <div key={v.model_id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderTop: `1px solid ${K.line}` }}>
                        <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: K.row }}>{v.variant}</span>
                        <span style={{ fontSize: 12.5, color: v.price == null ? K.muted : K.row, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                          {rm(v.price) || t("myModels.notSetForYourArea")}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </>
        )
      )}
    </div>
  );
}
