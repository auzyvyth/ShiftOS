import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ChevronDown, MapPin } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { premiumDark as P } from "../../theme/tokens";
import { MY_STATES, cityOptionsFor, normalizeState } from "../../utils/locations";
import Select from '../popups/Select';

// LOCATION-GATE (owner, 2026-12-07: "make em fill it, unclosable unless filled, pop up once").
// A standalone seller with no state or town on their profile gets this over their own dashboard
// (Lite + Premium) until they pick both. Buyers are matched to sellers by place (the "Near" sort on
// /new-cars/:brand/:model, the state filter on /showroom), and a new-car advisor's state also picks
// their price list (new_car_price_zone). "Once": it never shows again after a good save, because the
// fields are then filled. No close button, Esc or Back on purpose; never mounted on a public page,
// so it can never cover a Live. It sets the page scroll lock, so tours and intros wait for it.
export function needsLocation(profile) {
  if (!profile || profile.role !== "salesman" || profile.dealer_id) return false;
  return !normalizeState(profile.state) || !String(profile.city || "").trim();
}

export default function LocationGate({ profile, onSaved }) {
  const { t } = useTranslation();
  const [state, setState] = useState(() => normalizeState(profile?.state) || "");
  const [city, setCity] = useState(profile?.city || "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const cities = cityOptionsFor(state, city);
  const ready = !!state && !!city.trim();

  const save = async () => {
    if (!ready || saving) return;
    setSaving(true); setErr("");
    const patch = { state, city: city.trim() };
    // RLS refuses as "0 rows, no error": check a row came back.
    const { data, error } = await supabase.from("profiles").update(patch).eq("id", profile.id).select("id, state, city");
    setSaving(false);
    if (error || !data?.length) { setErr(t("locationGate.saveError")); return; }
    onSaved?.({ state: data[0].state, city: data[0].city });
  };

  const field = { width: "100%", minWidth: 0, height: 48, padding: "0 14px", borderRadius: 14, border: "none", background: P.raised, color: P.text, fontSize: 16, fontFamily: "inherit", appearance: "none", WebkitAppearance: "none", paddingRight: 40 };
  // A select drawn without the browser's arrow needs its own, or it reads as plain text.
  const arrow = (dim) => <ChevronDown size={18} color={P.textSec} aria-hidden="true" style={{ position: "absolute", right: 14, top: 15, pointerEvents: "none", opacity: dim ? 0.5 : 1 }} />;
  const label = { display: "block", fontSize: 13, color: P.textSec, margin: "0 0 6px" };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="loc-gate-title" data-tour-layer
      style={{ position: "fixed", inset: 0, zIndex: 10050, background: "rgba(var(--sp-canvas-rgb,4,5,8),0.78)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ width: "100%", maxWidth: 420, background: P.card, borderRadius: P.radius.card, padding: 24, color: P.text, boxShadow: "0 24px 64px rgba(0,0,0,0.5)" }}>
        <span style={{ width: 44, height: 44, borderRadius: 14, background: P.raised, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
          <MapPin size={20} color={P.text} />
        </span>
        <h2 id="loc-gate-title" style={{ margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: "-0.01em" }}>{t("locationGate.title")}</h2>
        <p style={{ margin: "6px 0 18px", fontSize: 14, color: P.textSec, lineHeight: 1.5 }}>
          {t(profile?.new_car_brand ? "locationGate.bodyAdvisor" : "locationGate.body")}
        </p>

        <label style={label} htmlFor="loc-gate-state">{t("locationGate.state")}</label>
        <span style={{ position: "relative", display: "block" }}>
          <Select id="loc-gate-state" value={state} onChange={(e) => { setState(e.target.value); setCity(""); }} style={field}>
            <option value="" disabled>{t("locationGate.pickState")}</option>
            {MY_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          {arrow(false)}
        </span>

        <label style={{ ...label, marginTop: 14 }} htmlFor="loc-gate-city">{t("locationGate.city")}</label>
        <span style={{ position: "relative", display: "block" }}>
          <Select id="loc-gate-city" value={city} disabled={!state} onChange={(e) => setCity(e.target.value)}
            style={{ ...field, opacity: state ? 1 : 0.5 }}>
            <option value="" disabled>{t(state ? "locationGate.pickCity" : "locationGate.stateFirst")}</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          {arrow(!state)}
        </span>

        {err && <p role="alert" style={{ margin: "12px 0 0", fontSize: 13, color: P.accentText }}>{err}</p>}

        <button type="button" className="lk-red" onClick={save} disabled={!ready || saving}
          style={{ marginTop: 20, width: "100%", height: 50, borderRadius: 14, border: "none", color: P.onAccent, fontSize: 15, fontWeight: 600,
            fontFamily: "inherit", cursor: ready && !saving ? "pointer" : "not-allowed", opacity: ready ? 1 : 0.45 }}>
          {saving ? t("locationGate.saving") : t("locationGate.save")}
        </button>
        <p style={{ margin: "10px 0 0", fontSize: 12, color: P.textMuted, textAlign: "center" }}>{t("locationGate.note")}</p>
      </div>
    </div>,
    document.body,
  );
}
