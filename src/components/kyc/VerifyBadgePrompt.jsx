import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck, Clock, X } from "lucide-react";
import { isVerifySnoozed, snoozeVerify } from "../../utils/verifySnooze";
import { premiumDark } from "../../theme/tokens";

/**
 * Invites a seller to get the Verified badge, with a button to the
 * VerifyIdentity card in Settings.
 *
 * The ID check is for the BADGE, not a gate on listings (owner, 2026-10-17):
 * cars go live without it (migration 20261017b removed the 20261011b gate on
 * public_car_listings). Never tell a seller their cars are hidden because of it.
 *   - not submitted -> "get the Verified badge" + Verify ID
 *   - submitted     -> "we're checking it, the badge shows after"
 *   - verified      -> nothing
 *
 * Shown on the screen a seller actually opens (their listings / home), not
 * only in Settings, which nobody opens.
 */
// Closeable; comes back after a week (src/utils/verifySnooze.js), shared with
// SellerIdCard so closing one closes both.
export default function VerifyBadgePrompt({ profile, onStart, theme = "dark" }) {
  const { t } = useTranslation();
  const [closed, setClosed] = useState(() => isVerifySnoozed(profile?.id));
  if (!profile || profile.is_verified || closed) return null;
  const close = () => { snoozeVerify(profile.id); setClosed(true); };
  const inReview = !!profile.kyc_submitted_at;

  // "premium" = the premiumDark palette (Salesman Premium tabs moved onto it):
  // a tone step up from the canvas, no amber, no outline.
  const c = theme === "premium"
    ? { bg: premiumDark.card, border: "transparent", icon: premiumDark.textSec, text: premiumDark.textSec, strong: premiumDark.text }
    : theme !== "light"
    ? { bg: "rgba(234,179,8,0.07)", border: "rgba(234,179,8,0.22)", icon: "#facc15", text: "var(--sp-soft,#cbd5e1)", strong: "var(--sp-soft,#e5e7eb)" }
    // "light" = the dealer dashboard, now premiumLight: a white card on its shadow,
    // no yellow fill, no outline (owner, 2026-11-09).
    : { bg: "#ffffff", border: "transparent", icon: "var(--sp-dim,#4b5563)", text: "var(--sp-dim,#4b5563)", strong: "#111827", shadow: "0 2px 4px rgba(17,24,39,0.08), 0 10px 28px rgba(17,24,39,0.16)", radius: 20 };
  const Icon = inReview ? Clock : ShieldCheck;

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, margin: "0 0 12px",
      padding: c.radius ? "12px 16px" : "9px 12px", borderRadius: c.radius || 10, background: c.bg,
      border: `1px solid ${c.border}`, boxShadow: c.shadow,
    }}>
      <Icon size={15} style={{ color: c.icon, flexShrink: 0 }} />
      <p style={{ margin: 0, fontSize: 12.5, color: c.text, flex: 1, minWidth: 0, lineHeight: 1.45 }}>
        {inReview ? (
          <>
            <strong style={{ color: c.strong, fontWeight: 600 }}>{t("verifyPrompt.checking")}</strong>{" "}
            {t("verifyPrompt.checkingBody")}
          </>
        ) : (
          <>
            <strong style={{ color: c.strong, fontWeight: 600 }}>{t("verifyPrompt.get")}</strong>{" "}
            {t("verifyPrompt.getBody")}
          </>
        )}
      </p>
      {!inReview && onStart && (
        <button
          onClick={onStart}
          style={{
            background: "var(--sp-accent,#dc2626)", border: "none", borderRadius: 7, color: "#fff",
            fontSize: 12, fontWeight: 700, padding: "6px 12px", cursor: "pointer",
            whiteSpace: "nowrap", fontFamily: "inherit", flexShrink: 0,
          }}
        >
          {t("verifyPrompt.verifyId")}
        </button>
      )}
      <button type="button" aria-label={t("verifyPrompt.close")} onClick={close}
        style={{ background: "none", border: "none", color: c.icon, cursor: "pointer", padding: 4, display: "flex", flexShrink: 0 }}>
        <X size={15} />
      </button>
    </div>
  );
}
