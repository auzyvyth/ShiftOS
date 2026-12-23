import { useState } from "react";
import { BadgeCheck, Clock, X } from "lucide-react";
import { isVerifySnoozed, snoozeVerify } from "../../utils/verifySnooze";
import AccountReviewBanner from "../AccountReviewBanner";

/**
 * The ONE account-status card at the top of a seller panel (Lite + Premium).
 *
 * A new seller used to get three stacked banners on first landing, all about
 * the same thing: AccountReviewBanner ("under review"), VerifyBadgePrompt
 * ("buyers can't see your cars yet") and IcVerifyBanner ("add your IC"). Three
 * cards, two buttons, one job. Owner, 2026-10-12: "too much". Now:
 *   - rejected            -> AccountReviewBanner (it carries the reason to fix)
 *   - ID not yet checked  -> this card: an invitation to get verified, with
 *                            ONE button to the MyKad upload
 *   - ID checked, account
 *     still pending       -> AccountReviewBanner (Find me is what that gates)
 *   - otherwise           -> nothing
 *
 * Facts, keep them true: the ID check is for the Verified BADGE only. Cars go
 * live without it (owner, 2026-10-17, migration 20261017b undid the 20261011b
 * gate on public_car_listings). The IC
 * number used to be required too; it is optional since 2026-10-12 (owner: as
 * little friction as possible while we grow), so it is not a step here.
 * Worded as an invitation ("Get verified"), not a demand, but it must stay
 * true: never tell a seller their cars are hidden because of the ID check.
 */
// Closeable; comes back after a week (src/utils/verifySnooze.js). The
// rejected / account-review banners are NOT snoozed: those carry something
// the seller has to act on.
// inviteInChecklist: Premium's setup checklist carries "Get verified" as a step
// (owner, 2026-10-18), so while it is on screen this card drops its invite and
// "we're checking" states. Two setup cards stacked at the top was the problem.
// The rejected / review banners still show: they need the seller to act.
export default function SellerIdCard({ profile, t, onUploadId, inviteInChecklist = false }) {
  const [closed, setClosed] = useState(() => isVerifySnoozed(profile?.id));
  if (!profile) return null;
  if (profile.approval_status === "rejected") return <AccountReviewBanner profile={profile} />;
  if (profile.is_verified) return <AccountReviewBanner profile={profile} />;
  if (closed || inviteInChecklist) return null;
  const close = () => { snoozeVerify(profile.id); setClosed(true); };

  const tr = (key, fallback) => (t ? t(`sellerId.${key}`, { defaultValue: fallback }) : fallback);
  const checking = !!profile.kyc_submitted_at;
  const Icon = checking ? Clock : BadgeCheck;

  return (
    <div
      style={{
        display: "flex", gap: 11, alignItems: "center", flexWrap: "wrap",
        padding: "12px 14px",
        marginBottom: 16,
        borderRadius: 10,
        background: "var(--sp-card,#111827)",
        border: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <Icon size={18} style={{ color: checking ? "#facc15" : "#4ade80", flexShrink: 0 }} />
      <div style={{ minWidth: 0, flex: "1 1 180px" }}>
        <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: "var(--sp-text,#f1f5f9)" }}>
          {checking ? tr("checkingTitle", "We're checking your ID") : tr("title", "Get verified")}
        </p>
        <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "var(--sp-sec,#9ca3af)", lineHeight: 1.5 }}>
          {checking
            ? tr("checkingBody", "Your Verified badge shows once it's approved. Your cars are already live.")
            : tr("body", "Get the Verified badge on your page and cars. Buyers trust checked sellers more. Photos of your MyKad, about 2 minutes.")}
        </p>
      </div>
      {!checking && onUploadId && (
        <button
          onClick={onUploadId}
          style={{
            background: "var(--sp-accent,#dc2626)", border: "none", borderRadius: 8, color: "#fff",
            fontSize: 12.5, fontWeight: 700, padding: "8px 14px", cursor: "pointer",
            whiteSpace: "nowrap", fontFamily: "inherit", flexShrink: 0,
          }}
        >
          {tr("cta", "Get verified")}
        </button>
      )}
      <button type="button" aria-label={tr("close", "Close")} onClick={close}
        style={{ background: "none", border: "none", color: "var(--sp-muted,#6b7280)", cursor: "pointer", padding: 4, display: "flex", flexShrink: 0 }}>
        <X size={15} />
      </button>
    </div>
  );
}
