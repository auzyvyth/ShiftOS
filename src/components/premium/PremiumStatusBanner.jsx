import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import PremiumPayBox from "./PremiumPayBox";
import RenewSheet from "./RenewSheet";
import { PLAN_CONFIG } from "../../utils/planConfig";

// Two quiet one-line banners around a standalone seller's paid-through date
// (profiles.plan_expires_at). Owner, 2026-10-19: "payment due banner, make it
// not annoying". So: one line, no modal, no colour until the last 3 days, and
// the close button hides it until tomorrow. The DB sends two pushes on top of
// this (sweep_premium_lapses: 3 days before, and on the day it ends).
//   PremiumDueBanner   - on Premium, from 7 days before the date. In the LAST 3
//                        days its Renew opens the renewal pop-up (RenewSheet),
//                        which also opens by itself once a day, and never again
//                        for this end date after the seller says No.
//   PremiumEndedBanner - on Lite, after the date, while cars are locked or for
//                        14 days after it ended.
// Dark seller-panel surface.

const DAY = 86400000;
const todayKey = () => new Date().toISOString().slice(0, 10);

function useDismissedToday(key) {
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem(key) === todayKey(); } catch { return false; }
  });
  const hide = () => {
    setHidden(true);
    try { localStorage.setItem(key, todayKey()); } catch { /* private mode */ }
  };
  return [hidden, hide];
}

const fmtDate = (d, lang) =>
  d.toLocaleDateString(lang === "ms" ? "ms-MY" : "en-MY", { weekday: "short", day: "numeric", month: "short" });

// A standalone Premium seller on a paid-through date (not dealer-granted, not
// the legacy no-date flag).
function datedSolo(profile) {
  if (!profile || profile.role !== "salesman" || profile.dealer_id) return null;
  if (profile.plan !== "salesman_full" || !profile.plan_expires_at) return null;
  if (profile.payment_status === "received") return null;
  const d = new Date(profile.plan_expires_at);
  return Number.isNaN(d.getTime()) ? null : d;
}

// The one free trial: start_premium_trial / create-salesman set
// premium_trial_started_at and plan_expires_at 7 (or 30) days apart; a logged
// payment moves the end date further out. Same test as accountState's
// billingState "free_month". A trial seller has paid nothing, so the banner
// must not say "dibayar" or offer "Perbaharui" (first-login audit, 2026-12-18).
function onFreeTrial(profile, end) {
  const started = profile?.premium_trial_started_at ? new Date(profile.premium_trial_started_at).getTime() : NaN;
  if (!end || Number.isNaN(started)) return false;
  return [7, 30].some((d) => Math.abs(end.getTime() - started - d * DAY) < DAY);
}

// How many of a seller's cars go hidden when Premium ends. MIRRORS the DB's
// _apply_premium_lapse: cars that count toward the cap (not sold / archived /
// unpublished / private, not a new-car model card), reserved first then newest;
// every available/active car past the Lite cap is hidden. Change one, change
// the other, or the banner promises a number the lapse does not do.
export function carsHiddenOnLite(listings, cap = PLAN_CONFIG.salesman_lite?.listingCap ?? 10) {
  if (!Array.isArray(listings)) return { live: 0, hidden: 0, cap };
  const counted = listings
    .filter((c) => !["sold", "archived", "unpublished", "private"].includes(c.status) && !c.new_car_model_id)
    .sort((a, b) => (b.status === "reserved") - (a.status === "reserved")
      || new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const hidden = counted.slice(cap).filter((c) => c.status === "available" || c.status === "active").length;
  // "of your N live cars" counts only cars the cap applies to (a new-car model
  // card is never hidden, so it is not part of the sentence).
  const live = counted.filter((c) => c.status === "available" || c.status === "active").length;
  return { live, hidden, cap };
}

const shell = {
  display: "flex", alignItems: "center", gap: 10, margin: "0 0 12px", padding: "8px 12px",
  borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
};
const textStyle = { margin: 0, flex: 1, minWidth: 0, fontSize: 12.5, color: "var(--sp-soft,#cbd5e1)", lineHeight: 1.5 };
const linkBtn = {
  padding: 0, border: "none", background: "none", color: "#f87171", fontSize: 12.5,
  fontWeight: 600, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
};
const closeBtn = {
  display: "flex", padding: 4, border: "none", background: "none", color: "var(--sp-muted,#6b7280)",
  cursor: "pointer", flexShrink: 0,
};

// The renewal pop-up opens by itself at most once a day, and never again for
// this end date once the seller answered No (owner, 2026-12-09: "only pop up
// when it's 3 days from expiry").
const renewSeenKey = (id) => `xd_renew_seen_${id}`;
const renewNoKey = (id, end) => `xd_renew_no_${id}_${end.toISOString().slice(0, 10)}`;
function readLS(k) { try { return localStorage.getItem(k); } catch { return null; } }
function writeLS(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }

// blocked / onPendingChange / onSheetChange (FIRST-LOGIN, 2026-12-19): the sheet used to open
// on top of the brand deals pop-up at login. It now waits while another pop-up or tour is
// up, tells the page when it wants to open so the others hold back, and says when it is open.
export function PremiumDueBanner({ profile, listings, blocked = false, onPendingChange, onSheetChange }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [hidden, hide] = useDismissedToday(`xd_premium_due_${profile?.id}`);
  const end = datedSolo(profile);
  const left = end ? end.getTime() - Date.now() : 0;
  const soon = !!end && left > 0 && left <= 3 * DAY;
  const trial = onFreeTrial(profile, end);

  const wants = soon && !!profile?.id && !readLS(renewNoKey(profile.id, end))
    && readLS(renewSeenKey(profile.id)) !== todayKey();

  useEffect(() => {
    if (!wants || blocked) return;
    writeLS(renewSeenKey(profile.id), todayKey());
    setSheet(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wants, blocked]);

  const sheetUp = soon && sheet;
  useEffect(() => { onPendingChange?.(wants && !sheet); }, [wants, sheet, onPendingChange]);
  useEffect(() => { onSheetChange?.(sheetUp); }, [sheetUp, onSheetChange]);
  useEffect(() => () => { onPendingChange?.(false); onSheetChange?.(false); }, [onPendingChange, onSheetChange]);

  if (!end) return null;
  if (left <= 0 || left > 7 * DAY) return null;

  const days = Math.max(1, Math.ceil(left / DAY));
  const date = fmtDate(end, i18n.language);
  const { hidden: toHide, cap } = carsHiddenOnLite(listings);
  const renewSheet = soon && (
    <RenewSheet open={sheet} onClose={() => setSheet(false)} profile={profile} end={end} daysLeft={days}
      carsHidden={toHide} cap={cap} onDeclined={() => writeLS(renewNoKey(profile.id, end), "1")} />
  );
  if (hidden) return renewSheet || null;
  return (
    <div style={{ margin: "0 0 12px" }}>
      <div style={{ ...shell, margin: 0 }}>
        {soon && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--sp-accent,#dc2626)", flexShrink: 0 }} />}
        <p style={textStyle}>
          {soon
            ? t(trial ? "premiumLapse.trialDueSoon" : "premiumLapse.dueSoon", { count: days, date })
            : t(trial ? "premiumLapse.trialUntil" : "premiumLapse.paidUntil", { date })}
        </p>
        {/* Free trial: no pay button until its last 3 days, and then it reads
            "keep Premium", not "renew", since nothing was paid yet. */}
        {(!trial || soon) && (
          <button type="button" style={linkBtn} onClick={() => (soon ? setSheet(true) : setOpen(!open))}>
            {open ? t("premiumLapse.hide") : t(trial ? "premiumLapse.keep" : "premiumLapse.renew")}
          </button>
        )}
        <button type="button" style={closeBtn} onClick={hide} aria-label={t("premiumLapse.close")}>
          <X size={14} />
        </button>
      </div>
      {open && !soon && (
        <div style={{ marginTop: 8, padding: 14, borderRadius: 10, background: "var(--sp-card,#0d1117)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <PremiumPayBox profile={profile} />
        </div>
      )}
      {renewSheet}
    </div>
  );
}

export function PremiumEndedBanner({ profile, lockedCount = 0, onRenew }) {
  const { t, i18n } = useTranslation();
  const [hidden, hide] = useDismissedToday(`xd_premium_ended_${profile?.id}`);
  const end = datedSolo(profile);
  if (!end || hidden) return null;
  const since = Date.now() - end.getTime();
  if (since <= 0) return null;
  if (lockedCount === 0 && since > 14 * DAY) return null;

  const date = fmtDate(end, i18n.language);
  return (
    <div style={shell}>
      <p style={textStyle}>
        {lockedCount > 0
          ? t("premiumLapse.endedLocked", { count: lockedCount, date })
          : t("premiumLapse.ended", { date })}
      </p>
      <button type="button" style={linkBtn} onClick={onRenew}>{t("premiumLapse.renew")}</button>
      <button type="button" style={closeBtn} onClick={hide} aria-label={t("premiumLapse.close")}>
        <X size={14} />
      </button>
    </div>
  );
}
