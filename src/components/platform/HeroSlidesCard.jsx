// HERO-SLIDES (owner, 2026-12-26): console > Marketplace > Settings, "Home page hero". The owner picks which
// live offers show as slides on drevo.my's home page: one car, or all of one seller's offers on a brand.
// Saves only marketplace_settings.home_hero (its own Save; superadmin only by RLS). Figures, gifts and end
// dates are never typed here: the slide reads them from get_deals. Rules: utils/heroSlides.js.
import React, { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { platformClient as supabase } from "../../lib/platformClient";
import { loadLiveOffers } from "../../hooks/useLiveOffers";
import { invalidateMarketplaceSettingsCache } from "../../hooks/useMarketplaceSettings";
import { rebateTerms } from "../../pages/deals/useDeals";
import { STAGING_HOST } from "../../config/site";
import {
  MAX_SLIDES, NOTE_MAX, liveOnly, noteFor, normalizeHero, pickFacts, pickKey, previewQuery, rowsFor, todayMY,
} from "../../utils/heroSlides";
import Select from '../popups/Select';

const MKT_ID = "00000000-0000-0000-0000-000000000001";
const rm = (n) => `RM${Number(n).toLocaleString("en-MY")}`;
const figure = (rows) => {
  const f = pickFacts(rows);
  return [f.rebate ? `up to ${rm(f.rebate)}` : "gifts only", f.until ? `ends ${f.until}` : null].filter(Boolean).join(" · ");
};
const muted = { fontSize: 11, color: "#6b7280", margin: 0 };
const iconBtn = { background: "none", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, color: "#9ca3af", width: 30, height: 30, display: "grid", placeItems: "center", cursor: "pointer" };

export default function HeroSlidesCard() {
  const [hero, setHero] = useState(null);
  const [offers, setOffers] = useState(null);
  const [needsColumn, setNeedsColumn] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setFailed(false);
    const [row, live] = await Promise.all([
      supabase.from("marketplace_settings").select("*").eq("id", MKT_ID).maybeSingle(),
      loadLiveOffers(),
    ]);
    if (row.error || live.error) { setFailed(true); return; }
    setNeedsColumn(!row.data || !("home_hero" in row.data));
    setHero(normalizeHero(row.data?.home_hero));
    setOffers(liveOnly(live.data, todayMY()));
  }, []);
  useEffect(() => { load(); }, [load]);

  const change = (next) => { setHero(next); setDirty(true); setMessage(""); };
  const setSlides = (slides) => change({ ...hero, slides });
  const move = (i, by) => {
    const slides = [...hero.slides];
    [slides[i], slides[i + by]] = [slides[i + by], slides[i]];
    setSlides(slides);
  };

  const add = (value) => {
    if (!value) return;
    const [kind, a, b] = value.split("|");
    const pick = kind === "model" ? { kind, card: a } : { kind, seller: a, brand: b };
    if (hero.slides.some((p) => pickKey(p) === pickKey(pick))) return;
    setSlides([...hero.slides, pick]);
  };

  // A note is stamped with the figure and end date it was written for (see noteFor).
  const setNote = (i, note, rows) => {
    const { note: _n, rebate: _r, until: _u, ...pick } = hero.slides[i];
    setSlides(hero.slides.map((p, j) => (j !== i ? p : note ? { ...pick, note, ...pickFacts(rows) } : pick)));
  };

  const save = async () => {
    setSaving(true);
    setMessage("");
    const { data: { user } } = await supabase.auth.getUser();
    const value = { headline: hero.headline, slides: normalizeHero(hero).slides };
    const { data, error } = await supabase.from("marketplace_settings")
      .update({ home_hero: value, updated_at: new Date().toISOString(), updated_by: user?.id || null })
      .eq("id", MKT_ID)
      .select("id");
    setSaving(false);
    if (error || !data?.length) { setMessage(error?.message || "Not saved. Only a superadmin can change this."); return; }
    invalidateMarketplaceSettingsCache();
    setDirty(false);
    setMessage("Saved. The home page shows it from the next visit.");
  };

  const cars = [...(offers || [])].sort((a, b) => `${a.brand} ${a.model} ${a.slug}`.localeCompare(`${b.brand} ${b.model} ${b.slug}`));
  const brands = new Map();
  for (const d of cars) {
    const key = `${d.slug}|${d.brand}`;
    if (!brands.has(key)) brands.set(key, []);
    brands.get(key).push(d);
  }
  const full = (hero?.slides.length || 0) >= MAX_SLIDES;
  const onStaging = window.location.hostname === STAGING_HOST;

  return (
    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: "20px 24px", marginBottom: 28 }}>
      <p style={{ fontSize: 18, fontWeight: 700, color: "#f1f5f9", margin: "0 0 4px" }}>Home page hero</p>
      <p style={{ ...muted, fontSize: 12, marginBottom: 16 }}>
        Pick the live offers to show as slides. Figures, gifts and end dates come from each seller's offer, so an ended offer
        hides itself (and comes back if the seller renews it). With no slides, the home page shows the normal headline. Slides show on computers only; phones always show the headline.
      </p>

      {failed ? (
        <div style={{ fontSize: 13, color: "#f87171" }}>
          Could not load the offers. <button type="button" className="adm-btn" onClick={load}>Try again</button>
        </div>
      ) : !hero || !offers ? (
        <p style={{ ...muted, fontSize: 13 }}>Loading offers…</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {needsColumn && (
            <p style={{ fontSize: 12, color: "#fbbf24", margin: 0 }}>
              Saving needs a database change that has not been applied yet. You can still pick slides
              {onStaging ? " and preview them" : ""}.
            </p>
          )}

          {hero.slides.map((pick, i) => {
            const rows = rowsFor(pick, offers);
            const d = rows[0];
            const name = !d
              ? (pick.kind === "brand" ? `All ${pick.brand} offers · ${pick.seller}` : "A car offer")
              : pick.kind === "brand" ? `All ${pick.brand} offers · ${d.slug} (${rows.length})` : `${d.brand} ${d.model} · ${d.slug}`;
            return (
              <div key={pickKey(pick)} style={{ border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13, color: "#f1f5f9", fontWeight: 600, margin: 0 }}>{i + 1}. {name}</p>
                    <p style={{ ...muted, color: d ? "#6b7280" : "#fbbf24" }}>{d ? figure(rows) : "Ended or removed: not shown on the home page."}</p>
                  </div>
                  <button type="button" style={iconBtn} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
                  <button type="button" style={iconBtn} aria-label="Move down" disabled={i === hero.slides.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
                  <button type="button" style={iconBtn} aria-label="Remove slide" onClick={() => setSlides(hero.slides.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
                </div>
                {d && (
                  <>
                    <input
                      className="adm-input"
                      style={{ width: "100%", marginTop: 8, boxSizing: "border-box" }}
                      maxLength={NOTE_MAX}
                      value={pick.note || ""}
                      onChange={(e) => setNote(i, e.target.value, rows)}
                      aria-label="Conditions shown on this slide"
                      placeholder={(pick.kind === "model" && rebateTerms(d)) || "Conditions to show, e.g. for 2025 units only (optional)"}
                    />
                    {pick.note && !noteFor(pick, rows) && (
                      <p style={{ ...muted, color: "#fbbf24", marginTop: 4 }}>The offer changed since you wrote this, so it is hidden. Edit it to show it again.</p>
                    )}
                  </>
                )}
              </div>
            );
          })}

          <Select className="adm-input" value="" disabled={full} onChange={(e) => add(e.target.value)} aria-label="Add a slide">
            <option value="">{full ? `${MAX_SLIDES} slides is the most` : "Add a slide…"}</option>
            <optgroup label="One car">
              {cars.filter((d) => d.card_id).map((d) => (
                <option key={`${d.card_id}`} value={`model|${d.card_id}`}>{d.brand} {d.model} · {figure([d])} · {d.slug}</option>
              ))}
            </optgroup>
            <optgroup label="All of one seller's offers on a brand">
              {[...brands.entries()].map(([key, rows]) => (
                <option key={key} value={`brand|${key}`}>{rows[0].brand} ({rows.length} {rows.length === 1 ? "model" : "models"}) · {figure(rows)} · {rows[0].slug}</option>
              ))}
            </optgroup>
          </Select>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#9ca3af", cursor: "pointer" }}>
            <input type="checkbox" checked={hero.headline} onChange={(e) => change({ ...hero, headline: e.target.checked })} />
            Also show the normal headline as the last slide
          </label>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <button
              type="button"
              className="adm-btn"
              onClick={save}
              disabled={saving || needsColumn || !dirty}
              style={{ fontSize: 13, padding: "9px 22px", background: "rgba(220,38,38,0.15)", border: "1px solid rgba(220,38,38,0.35)", color: "#f87171", opacity: saving || needsColumn || !dirty ? 0.5 : 1, cursor: saving || needsColumn || !dirty ? "not-allowed" : "pointer" }}
            >
              {saving ? "Saving…" : "Save hero"}
            </button>
            {onStaging && hero.slides.length > 0 && (
              <a href={`/${previewQuery(hero)}`} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: "#f87171" }}>
                Preview these slides
              </a>
            )}
            {message && <span style={{ fontSize: 12, color: message.startsWith("Saved") ? "#4ade80" : "#f87171" }}>{message}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
