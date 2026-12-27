import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { platformClient as supabase } from "../../lib/platformClient";
import { MY_STATES, cityOptionsFor } from "../../utils/locations";
import { PLAN_CONFIG } from "../../utils/planConfig";
import { NEW_CAR_BRANDS } from "../../utils/newCars";
import { SELLS_OPTIONS, sellsToDb, toggleSells } from "../../utils/sellsHow";
import { useModalHistory } from '../../hooks/useModalHistory';
import PhoneInput from '../ui/PhoneInput';
import { toPlus60, isValidMyPhone } from '../../lib/phone';
import { SET_UP_BY_ME_TAG } from './AccountNotes';
import Select from '../popups/Select';

// "I'll set your page up for you" (outreach playbook, 2026-10-12). The owner
// collects a seller's name, email and cars over chat, makes the account here,
// signs in as them to add the cars, then sends the setup email. The seller
// sets their own password and IC on /salesman-setup (which signs every other
// session out). The ID check only earns the Verified badge; cars go live
// without it (20261017b removed the 20261011b gate).
//
// Always the seller's OWN email: the account, its leads and its buyers' chats
// belong to whoever owns the address. Lite or Premium (owner, 2026-10-18).
// Premium here is the one free trial, granted by create-salesman the same way
// start_premium_trial() does: it starts when the account is made, and no
// payment is asked for. 7 days like a signup, or 1 month for a prospect who
// was promised a month before the trial was cut (owner, 2026-10-25).
//
// The form asks what signup asks (how they sell, which brand) plus what the
// seller would otherwise type into Settings later (shop address; job title
// and bio on Premium, the only plan whose page shows them). The account then
// matches an organic signup, and the setup email lists every field so the
// seller can see what was set up for them (2026-10-19).

function slugify(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20);
}

const ERRORS = {
  email_taken: "That email already has an account. Find it in Accounts instead.",
  // An empty buyer account is turned into the seller by the server; these say why it was not.
  "email_taken:seller": "That email is already a seller or dealer account. Find it in Accounts instead.",
  "email_taken:active": "That email is a buyer who has used Drevo (chats, saved cars or posts). Use another email, or ask them.",
  "email_taken:deleted": "That email belongs to a deleted account. Restore it in Accounts, or use another email.",
  // The server also answers invalid_input for a plan, how-they-sell or brand value it does not
  // accept (a stale deploy refused the new Jaecoo brand, 2026-11-24), so do not blame name/email.
  invalid_input: "The server refused one of the answers (name, email, plan, how they sell or brand). Check them and try again.",
  forbidden: "Only a platform admin can do this.",
  profile_creation_failed: "The account could not be saved. Check that the page link is free and try again.",
};

export default function CreateSellerModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", slug: "", state: "", city: "", dealership: "", plan: "salesman_lite", trial_days: 7,
    sells: ["broker"], new_car_brand: "", location: "", job_title: "", bio: "" });
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugFree, setSlugFree] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useModalHistory(true, onClose, { isDirty: () => Object.entries(form).some(([k, v]) => k !== "plan" && k !== "sells" && k !== "trial_days" && String(v || "").trim()) });
  const [created, setCreated] = useState(null);
  const [mailState, setMailState] = useState(null); // null | sending | sent | failed

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  useEffect(() => {
    if (!slugEdited) set("slug", slugify(form.dealership || form.full_name));
  }, [form.full_name, form.dealership, slugEdited]);

  // is_slug_available is SECURITY DEFINER; a plain select can't see other sellers' rows.
  useEffect(() => {
    if (form.slug.length < 3) { setSlugFree(null); return undefined; }
    let alive = true;
    const t = setTimeout(async () => {
      const { data, error: e } = await supabase.rpc("is_slug_available", { p_slug: form.slug });
      if (alive) setSlugFree(e ? null : data !== false);
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [form.slug]);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const premium = form.plan === "salesman_full";
  const brandOk = !form.sells.includes("new_car") || !!form.new_car_brand;
  const phoneOk = !form.phone || isValidMyPhone(form.phone, { mobileOnly: true });
  const canSubmit = form.full_name.trim().length >= 2 && emailOk && phoneOk && brandOk && form.slug.length >= 3 && slugFree !== false && !busy;

  const submit = async () => {
    setBusy(true); setError("");
    const { data, error: e } = await supabase.functions.invoke("create-salesman", {
      body: {
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: toPlus60(form.phone) || null,
        slug: form.slug,
        state: form.state || null,
        city: form.city || null,
        dealership: form.dealership.trim() || null,
        plan: form.plan,
        trial_days: form.trial_days,
        ...sellsToDb(form.sells, form.new_car_brand),
        location: form.location.trim() || null,
        // Premium-page fields; a Lite page never shows them, so don't store
        // something the seller can't see or edit in Lite settings.
        job_title: premium ? form.job_title.trim() || null : null,
        bio: premium ? form.bio.trim() || null : null,
        dealer_id: null,
        send_email: false,
      },
    });
    setBusy(false);
    // functions.invoke puts a non-2xx body on error.context; read the code out of it.
    let code = data?.error;
    let holder = data?.holder;
    if (e && !code) {
      try { const b = await e.context?.json(); code = b?.error; holder = b?.holder; } catch { /* keep generic */ }
      code = code || e.message;
    }
    if (code === "email_taken" && holder && ERRORS[`email_taken:${holder}`]) code = `email_taken:${holder}`;
    if (code || !data?.user_id) { setError(ERRORS[code] || `Could not create the account: ${code || "no reply"}`); return; }
    // Auto-tag: every account made here is one the owner set up by hand (shows under Your notes).
    // Best effort: a failed tag never undoes a made account.
    supabase.from("platform_account_notes")
      .upsert({ user_id: data.user_id, note: "", tags: [SET_UP_BY_ME_TAG], updated_at: new Date().toISOString() })
      .then(() => {}, () => {});
    setCreated({ ...data, email: form.email.trim().toLowerCase(), slug: form.slug, plan: form.plan, trial_days: form.trial_days });
    onCreated?.(data.profile);
  };

  const sendSetupEmail = async () => {
    setMailState("sending");
    const { data, error: e } = await supabase.functions.invoke("create-salesman", {
      body: { action: "resend_setup", email: created.email, link: "set_password" },
    });
    setMailState(!e && data?.email_sent ? "sent" : "failed");
  };

  const input = {
    width: "100%", boxSizing: "border-box", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 8, color: "#e5e7eb", fontSize: 16, padding: "10px 12px", outline: "none", fontFamily: "inherit",
  };
  const label = { display: "block", fontSize: 11, color: "#6b7280", margin: "0 0 5px" };
  const primary = (on) => ({
    padding: "11px 16px", borderRadius: 8, border: "none", background: "#dc2626", color: "#fff", fontSize: 13,
    fontWeight: 600, fontFamily: "inherit", cursor: on ? "pointer" : "not-allowed", opacity: on ? 1 : 0.5,
  });
  const ghost = { padding: "11px 16px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.12)", background: "transparent", color: "#9ca3af", fontSize: 13, fontWeight: 600, fontFamily: "inherit", cursor: "pointer" };
  const step = { margin: 0, fontSize: 13, color: "#d1d5db", lineHeight: 1.6 };

  return createPortal(
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 950, background: "rgba(0,0,0,0.72)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: "min(460px, 100%)", maxHeight: "calc(100dvh - 32px)", overflowY: "auto", background: "#0b0f16", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#f1f5f9" }}>{created ? (created.took_over ? "Account ready" : "Account created") : "Set up a seller's page"}</p>
            {created?.took_over && (
              <p style={{ margin: "4px 0 0", fontSize: 12, color: "#9ca3af", lineHeight: 1.5 }}>
                They had signed in once as a buyer and never used it, so that account is now their seller account. Google sign-in still works for them.
              </p>
            )}
            <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6b7280", lineHeight: 1.5 }}>
              {created
                ? `${created.plan === "salesman_full" ? `Premium, ${created.trial_days === 30 ? "1 month" : "7 days"} free started.` : "Lite."} Nothing has been emailed yet.`
                : "Under the seller's own email. Nothing is emailed until you press Send setup email."}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", color: "#6b7280", fontSize: 20, lineHeight: 1, cursor: "pointer", padding: 0 }}>×</button>
        </div>

        {!created ? (
          <form onSubmit={(e) => { e.preventDefault(); if (canSubmit) submit(); }} style={{ display: "grid", gap: 12 }}>
            <div><label style={label}>Plan</label>
              <div role="radiogroup" aria-label="Plan" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {[
                  { key: "salesman_lite", name: "Lite", note: "Free" },
                  { key: "salesman_full", name: "Premium", note: `Free trial, then RM${PLAN_CONFIG.salesman_full.price}` },
                ].map((p) => {
                  const on = form.plan === p.key;
                  return (
                    <button key={p.key} type="button" role="radio" aria-checked={on} onClick={() => set("plan", p.key)}
                      style={{ textAlign: "left", padding: "9px 12px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", minWidth: 0,
                        background: on ? "rgba(220,38,38,0.1)" : "rgba(255,255,255,0.04)",
                        border: `1px solid ${on ? "rgba(220,38,38,0.55)" : "rgba(255,255,255,0.1)"}` }}>
                      <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: on ? "#f1f5f9" : "#d1d5db" }}>{p.name}</span>
                      <span style={{ display: "block", fontSize: 11, color: "#6b7280", marginTop: 2 }}>{p.note}</span>
                    </button>
                  );
                })}
              </div>
              {form.plan === "salesman_full" && (
                <div role="radiogroup" aria-label="Free trial" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 }}>
                  {[
                    { days: 7, name: "7 days free", note: "Same as signup" },
                    { days: 30, name: "1 month free", note: "Promised a month" },
                  ].map((t) => {
                    const on = form.trial_days === t.days;
                    return (
                      <button key={t.days} type="button" role="radio" aria-checked={on} onClick={() => set("trial_days", t.days)}
                        style={{ textAlign: "left", padding: "9px 12px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", minWidth: 0,
                          background: on ? "rgba(220,38,38,0.1)" : "rgba(255,255,255,0.04)",
                          border: `1px solid ${on ? "rgba(220,38,38,0.55)" : "rgba(255,255,255,0.1)"}` }}>
                        <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: on ? "#f1f5f9" : "#d1d5db" }}>{t.name}</span>
                        <span style={{ display: "block", fontSize: 11, color: "#6b7280", marginTop: 2 }}>{t.note}</span>
                      </button>
                    );
                  })}
                </div>
              )}</div>
            <div><label style={label}>Full name</label>
              <input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} style={input} autoComplete="off" /></div>
            <div><label style={label}>Their email (not yours)</label>
              <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} style={input} autoComplete="off" inputMode="email" /></div>
            <div><label style={label}>WhatsApp number</label>
              <PhoneInput mobileOnly value={form.phone} onChange={(v) => set("phone", v)} style={input} autoComplete="off" /></div>
            <div><label style={label}>Business name (optional)</label>
              <input value={form.dealership} onChange={(e) => set("dealership", e.target.value)} placeholder="e.g. Ali Auto" style={input} autoComplete="off" /></div>
            <div><label style={label}>How do they sell? Pick one or two</label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                {SELLS_OPTIONS.map((o) => {
                  const on = form.sells.includes(o.key);
                  return (
                    <button key={o.key} type="button" aria-pressed={on} onClick={() => set("sells", toggleSells(form.sells, o.key))}
                      style={{ textAlign: "left", padding: "9px 10px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", minWidth: 0,
                        background: on ? "rgba(220,38,38,0.1)" : "rgba(255,255,255,0.04)",
                        border: `1px solid ${on ? "rgba(220,38,38,0.55)" : "rgba(255,255,255,0.1)"}` }}>
                      <span style={{ display: "block", fontSize: 12, fontWeight: 600, color: on ? "#f1f5f9" : "#d1d5db" }}>{o.title}</span>
                    </button>
                  );
                })}
              </div>
              {form.sells.includes("new_car") && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(80px, 1fr))", gap: 8, marginTop: 8 }}>
                  {NEW_CAR_BRANDS.map((b) => {
                    const on = form.new_car_brand === b;
                    return (
                      <button key={b} type="button" aria-pressed={on} onClick={() => set("new_car_brand", b)}
                        style={{ padding: "8px 6px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", minWidth: 0, fontSize: 12, fontWeight: 600,
                          color: on ? "#f1f5f9" : "#d1d5db",
                          background: on ? "rgba(220,38,38,0.1)" : "rgba(255,255,255,0.04)",
                          border: `1px solid ${on ? "rgba(220,38,38,0.55)" : "rgba(255,255,255,0.1)"}` }}>{b}</button>
                    );
                  })}
                </div>
              )}
              {!brandOk && <p style={{ margin: "5px 0 0", fontSize: 11, color: "#6b7280" }}>Pick the brand they sell.</p>}
            </div>
            <div><label style={label}>Page link</label>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 13, color: "#6b7280", flexShrink: 0 }}>drevo.my/s/</span>
                <input value={form.slug} onChange={(e) => { setSlugEdited(true); set("slug", slugify(e.target.value)); }} style={{ ...input, minWidth: 0 }} autoComplete="off" />
              </div>
              <p style={{ margin: "5px 0 0", fontSize: 11, color: slugFree === false ? "#f87171" : "#6b7280" }}>
                {form.slug.length < 3 ? "At least 3 letters or numbers." : slugFree === false ? "Taken. Pick another." : slugFree ? "Free. It is locked once they finish setup." : "Checking..."}
              </p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div style={{ minWidth: 0 }}><label style={label}>State where they sell</label>
                <Select value={form.state} onChange={(e) => { set("state", e.target.value); set("city", ""); }} style={input}>
                  <option value="">Choose</option>
                  {MY_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select></div>
              <div style={{ minWidth: 0 }}><label style={label}>Area where they sell</label>
                <Select value={form.city} onChange={(e) => set("city", e.target.value)} style={input} disabled={!form.state}>
                  <option value="">Choose</option>
                  {cityOptionsFor(form.state, form.city).map((c) => <option key={c} value={c}>{c}</option>)}
                </Select></div>
            </div>
            <div><label style={label}>Shop address (optional, public: never a home)</label>
              <input value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="e.g. 12, Jalan Ampang, 50450 Kuala Lumpur" style={input} autoComplete="off" maxLength={200} /></div>
            {premium && (
              <>
                <div><label style={label}>Job title (optional)</label>
                  <input value={form.job_title} onChange={(e) => set("job_title", e.target.value)} placeholder="e.g. Senior sales advisor" style={input} autoComplete="off" maxLength={60} /></div>
                <div><label style={label}>Bio (optional)</label>
                  <textarea value={form.bio} onChange={(e) => set("bio", e.target.value)} rows={4} maxLength={2000}
                    placeholder="A few lines about them, in their words" style={{ ...input, resize: "vertical" }} /></div>
              </>
            )}
            {error && <p role="alert" style={{ margin: 0, fontSize: 12, color: "#f87171", lineHeight: 1.5 }}>{error}</p>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" disabled={!canSubmit} style={primary(canSubmit)}>{busy ? "Creating..." : "Create account"}</button>
              <button type="button" onClick={onClose} style={ghost}>Cancel</button>
            </div>
          </form>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p style={{ margin: "0 0 4px", fontSize: 11, color: "#6b7280" }}>Temporary password (shown once)</p>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <code style={{ flex: 1, minWidth: 0, fontSize: 16, color: "#f1f5f9", letterSpacing: "0.08em", overflowWrap: "anywhere" }}>{created.temp_password}</code>
                <button type="button" onClick={() => navigator.clipboard?.writeText(created.temp_password)} style={ghost}>Copy</button>
              </div>
            </div>
            <p style={step}>1. Open a private window and sign in at drevo.my/login as <b style={{ color: "#f1f5f9" }}>{created.email}</b> with that password.</p>
            <p style={step}>2. Add their cars. They go live straight away; the Verified badge comes after the seller's ID is checked. Skip any tour or checklist you see: they all come back for the seller once they set their password.</p>
            <p style={step}>3. Sign out and close the private window.</p>
            <p style={step}>4. Send the setup email. They set their own password and IC, and every other session is signed out.</p>
            {mailState === "sent" && <p style={{ margin: 0, fontSize: 12, color: "#4ade80" }}>Setup email sent to {created.email}.</p>}
            {mailState === "failed" && <p role="alert" style={{ margin: 0, fontSize: 12, color: "#f87171" }}>The email did not send. Try again, or use Send setup email on their account later.</p>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" onClick={sendSetupEmail} disabled={mailState === "sending" || mailState === "sent"}
                style={primary(mailState !== "sending" && mailState !== "sent")}>
                {mailState === "sending" ? "Sending..." : mailState === "sent" ? "Sent" : "Send setup email"}
              </button>
              <button type="button" onClick={onClose} style={ghost}>{mailState === "sent" ? "Done" : "Later"}</button>
            </div>
            <p style={{ margin: 0, fontSize: 11, color: "#6b7280", lineHeight: 1.5 }}>Later is fine: the account record has the same button until they finish setup.</p>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
