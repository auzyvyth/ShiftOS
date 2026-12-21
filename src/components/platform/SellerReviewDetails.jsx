import React, { useEffect, useState } from "react";
import { platformClient as supabase } from "../../lib/platformClient";
import { sellsFromDb } from "../../utils/sellsHow";

// REVIEW-DETAILS (owner, 2026-12-21): "display every info that is missing here because I cannot verify".
// The extra facts on an OPENED card in the Superadmin review queue (UserApprovalsTab.jsx), in four groups:
//   1. Who they are     2. Where they sell     3. Activity     4. Plan and payments
// Every row always shows. An empty field reads "Not given" instead of disappearing, so the reviewer can
// see what the seller left out.
//
// Where each fact comes from (all read with the superadmin's own session, nothing new is written):
//   profiles              direct select (superadmin read policy): seller type, brand, place, socials, plan dates.
//   profiles (again)      same phone_norm / same ic_hash on ANOTHER account: the duplicate warning.
//   get_account_activity  existing RPC (numbers only, leads stay unreadable): cars, enquiries, leads, last active.
//   subscription_payments direct select (superadmin read policy): payments recorded in the console.
//   get_seller_review_extra  RPC from migration 20261226b: sign-in method, email confirmed, last sign-in,
//                         times gone live, showroom name. Until that migration runs, the call fails and
//                         those rows read "Not available yet"; everything else still shows.
// Look: the console's dark card, no tint fills, no pills, no badges. A warning is coloured text with a
// coloured left border, never a filled box.

const PROFILE_COLS = [
  "role", "seller_type", "new_car_brand", "job_title", "state", "city", "location", "avatar_url",
  "slug", "dealership", "whatsapp_number", "instagram", "tiktok", "facebook", "social_instagram",
  "social_tiktok", "social_facebook", "website", "years_selling", "bio", "areas_covered", "languages",
  "business_reg_number", "ssm_number", "business_type", "created_at", "plan", "subscription_status",
  "trial_ends_at", "premium_trial_started_at", "plan_expires_at", "payment_status", "phone_norm", "ic_hash",
].join(", ");

const NOT_GIVEN = "Not given";
const NOT_YET = "Not available yet";

function fmtDay(str) {
  return str ? new Date(str).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" }) : null;
}
function fmtDayTime(str) {
  return str ? new Date(str).toLocaleString("en-MY", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : null;
}
const clean = (v) => (typeof v === "string" ? v.trim() : v);

// "broker" + brand reads as both, the way signup stores it (src/utils/sellsHow.js).
function sellerTypeLabel(type, brand) {
  if (!type) return null;
  const picks = sellsFromDb(type, brand);
  const names = { broker: "Broker / agent", new_car: "New car advisor", private: "Private seller" };
  return picks.map((k) => names[k]).join(" and ");
}

function linkOrText(v) {
  const s = clean(v);
  if (!s) return null;
  return /^https?:\/\//i.test(s)
    ? <a href={s} target="_blank" rel="noreferrer noopener" style={{ color: "#93c5fd", textDecoration: "none" }}>{s}</a>
    : s;
}

// One label/value line. `missing` (default "Not given") shows in grey when the value is empty.
export function DetailRow({ label, value, missing = NOT_GIVEN }) {
  const empty = value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length);
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "3px 0", fontSize: 12.5 }}>
      <span style={{ color: "#6b7280", flexShrink: 0 }}>{label}</span>
      <span style={{ color: empty ? "#4b5563" : "#e5e7eb", fontWeight: empty ? 400 : 600, textAlign: "right", wordBreak: "break-word", minWidth: 0 }}>
        {empty ? missing : value}
      </span>
    </div>
  );
}

function Group({ title, children }) {
  return (
    <div>
      <p style={{ fontSize: 10, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 6px" }}>{title}</p>
      {children}
    </div>
  );
}

// Same phone or IC on another account. Coloured text + left border only (no fill).
function DupLine({ what, others }) {
  if (others === null) return <DetailRow label={`Same ${what} elsewhere`} value={null} missing="Not checked" />;
  if (!others.length) return <DetailRow label={`Same ${what} elsewhere`} value="No other account" />;
  return (
    <div style={{ margin: "4px 0", padding: "4px 0 4px 10px", borderLeft: "2px solid #f59e0b", fontSize: 12.5, color: "#fbbf24" }}>
      Same {what} as {others.length} other account{others.length > 1 ? "s" : ""}:{" "}
      {others.map((o, i) => (
        <span key={o.id}>{i ? ", " : ""}{o.slug || o.full_name || o.email || "no name"} ({o.role || "no role"})</span>
      ))}
    </div>
  );
}

export default function SellerReviewDetails({ userId }) {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: p, error: pErr } = await supabase.from("profiles").select(PROFILE_COLS).eq("id", userId).maybeSingle();
      if (pErr || !p) { if (alive) setState({ loading: false, error: pErr?.message || "Profile not found" }); return; }

      // Duplicate checks only when the seller gave a phone / IC. Deleted accounts are left out.
      const dup = (col, val) => (val
        ? supabase.from("profiles").select("id, slug, full_name, email, role").eq(col, val).neq("id", userId).is("deleted_at", null).limit(5)
        : Promise.resolve({ data: [] }));

      const [phoneDup, icDup, act, pay, extra] = await Promise.all([
        dup("phone_norm", p.phone_norm),
        dup("ic_hash", p.ic_hash),
        supabase.rpc("get_account_activity", { p_ids: [userId] }),
        supabase.from("subscription_payments").select("amount_myr, months, paid_on, voided_at").eq("user_id", userId),
        supabase.rpc("get_seller_review_extra", { p_user_id: userId }),
      ]);
      if (!alive) return;
      setState({
        loading: false,
        p,
        phoneDup: phoneDup.error ? null : phoneDup.data || [],
        icDup: icDup.error ? null : icDup.data || [],
        act: act.error ? null : (act.data || [])[0] || {},
        pays: pay.error ? null : (pay.data || []).filter((x) => !x.voided_at),
        extra: extra.error ? null : (extra.data || [])[0] || {},
      });
    })();
    return () => { alive = false; };
  }, [userId]);

  if (state.loading) return <p style={{ fontSize: 12, color: "#4b5563", margin: "12px 0 0" }}>Loading seller details…</p>;
  if (state.error) return <p style={{ fontSize: 12, color: "#f87171", margin: "12px 0 0" }}>Could not load seller details: {state.error}</p>;

  const { p, phoneDup, icDup, act, pays, extra } = state;
  const isDealer = p.role === "dealer";
  const place = [clean(p.city), clean(p.state)].filter(Boolean).join(", ") || clean(p.location);
  const ex = extra || {};
  const exMissing = extra ? NOT_GIVEN : NOT_YET;
  const miniPage = p.slug ? `https://drevo.my/s/${p.slug}` : null;
  const wa = clean(p.whatsapp_number);
  const insta = clean(p.instagram) || clean(p.social_instagram);
  const tiktok = clean(p.tiktok) || clean(p.social_tiktok);
  const fb = clean(p.facebook) || clean(p.social_facebook);
  const bio = clean(p.bio);

  const payTotal = (pays || []).reduce((n, x) => n + Number(x.amount_myr || 0), 0);
  const lastPay = (pays || []).map((x) => x.paid_on).filter(Boolean).sort().pop();
  const payText = pays === null ? null
    : !pays.length ? "None recorded"
    : `${pays.length} payment${pays.length > 1 ? "s" : ""}, RM${payTotal.toLocaleString("en-MY")} total, last ${fmtDay(lastPay)}`;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 18, marginTop: 16, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
      <Group title="Who they are">
        <DetailRow label="Sells as" value={isDealer ? "Dealer" : sellerTypeLabel(p.seller_type, p.new_car_brand)} />
        {!isDealer && <DetailRow label="Brand" value={p.new_car_brand} />}
        <DetailRow label="Job title" value={clean(p.job_title)} />
        {isDealer ? (
          <>
            <DetailRow label="SSM number" value={clean(p.business_reg_number) || clean(p.ssm_number)} />
            <DetailRow label="Business type" value={clean(p.business_type)} />
          </>
        ) : (
          <DetailRow label="Showroom / company" value={clean(ex.showroom_name)} missing={exMissing} />
        )}
        <DetailRow label="Location" value={place} />
        <DetailRow label="Profile photo" value={p.avatar_url
          ? <img src={p.avatar_url} alt="" style={{ width: 40, height: 40, borderRadius: 8, objectFit: "cover", border: "1px solid rgba(255,255,255,0.1)", verticalAlign: "middle" }} />
          : null} />
        <DetailRow label="Signed up with" value={ex.sign_in_method ? (ex.sign_in_method === "google" ? "Google" : "Email and password") : null} missing={exMissing} />
        <DetailRow label="Email confirmed" value={extra ? (ex.email_confirmed ? "Yes" : "No") : null} missing={NOT_YET} />
        <DupLine what="phone" others={p.phone_norm ? phoneDup : []} />
        {p.ic_hash && <DupLine what="IC" others={icDup} />}
      </Group>

      <Group title="Where they sell">
        <DetailRow label="Mini page" value={miniPage
          ? <a href={miniPage} target="_blank" rel="noreferrer noopener" style={{ color: "#93c5fd", textDecoration: "none" }}>drevo.my/s/{p.slug}</a>
          : null} />
        <DetailRow label="Page name" value={clean(p.dealership)} />
        <DetailRow label="WhatsApp" value={wa
          ? <a href={`https://wa.me/${wa.replace(/\D/g, "")}`} target="_blank" rel="noreferrer noopener" style={{ color: "#93c5fd", textDecoration: "none" }}>{wa}</a>
          : null} />
        <DetailRow label="Instagram" value={linkOrText(insta)} />
        <DetailRow label="TikTok" value={linkOrText(tiktok)} />
        <DetailRow label="Facebook" value={linkOrText(fb)} />
        <DetailRow label="Website" value={linkOrText(p.website)} />
        <DetailRow label="Years selling" value={p.years_selling != null ? String(p.years_selling) : null} />
        <DetailRow label="Areas covered" value={clean(p.areas_covered)} />
        <DetailRow label="Languages" value={Array.isArray(p.languages) && p.languages.length ? p.languages.join(", ") : null} />
        <DetailRow label="Bio" value={bio ? (bio.length > 160 ? `${bio.slice(0, 160)}…` : bio) : null} />
      </Group>

      <Group title="Activity">
        <DetailRow label="Signed up" value={fmtDayTime(p.created_at)} />
        <DetailRow label="Last sign-in" value={fmtDayTime(ex.last_sign_in_at)} missing={extra ? "Never" : NOT_YET} />
        <DetailRow label="Last active" value={act ? fmtDayTime(act.last_active_at) : null} missing={act ? "No activity" : NOT_YET} />
        <DetailRow label="Cars listed" value={act ? `${act.listings ?? 0} (${act.available ?? 0} on sale, ${act.sold ?? 0} sold, ${act.pending ?? 0} waiting)` : null} missing={NOT_YET} />
        <DetailRow label="Enquiries" value={act ? String(act.enquiries ?? 0) : null} missing={NOT_YET} />
        <DetailRow label="Leads" value={act ? String(act.leads ?? 0) : null} missing={NOT_YET} />
        <DetailRow label="Times gone live" value={extra ? `${ex.live_count ?? 0}${ex.last_live_at ? `, last ${fmtDay(ex.last_live_at)}` : ""}` : null} missing={NOT_YET} />
      </Group>

      <Group title="Plan and payments">
        <DetailRow label="Status" value={clean(p.subscription_status)} />
        <DetailRow label="Premium trial started" value={fmtDay(p.premium_trial_started_at)} missing="Never" />
        <DetailRow label="Trial ends" value={fmtDay(p.trial_ends_at)} />
        <DetailRow label="Plan ends" value={fmtDay(p.plan_expires_at)} />
        <DetailRow label="Payment status" value={clean(p.payment_status)} missing="None" />
        <DetailRow label="Payments" value={payText} missing={NOT_YET} />
      </Group>
    </div>
  );
}
