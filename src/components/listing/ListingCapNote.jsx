import React from "react";
import { useTranslation } from "react-i18next";
import { PLAN_CONFIG } from "../../utils/planConfig";

// LISTING-RULES (owner, 2026-12-14): when a seller is at their plan's car limit, "Add car" is
// greyed and this one line says why and what to do. The database refuses the car anyway
// (enforce_listing_cap); this only saves them filling in a form that cannot be saved.
// State comes from listingCapState() (src/utils/listingCap.js), the JS mirror of that trigger.
export default function ListingCapNote({ state, onPremium, colors }) {
  const { t } = useTranslation();
  if (!state?.full) return null;
  const lite = state.cap === (PLAN_CONFIG.salesman_lite?.listingCap ?? 10) && onPremium;
  return (
    <p role="status" style={{ margin: "0 0 14px", fontSize: 13, lineHeight: 1.5, color: colors.sub }}>
      {t("listingCap.full", { used: state.used, cap: state.cap })}
      {lite && (
        <>
          {" "}{t("listingCap.fullLite", { premiumCap: PLAN_CONFIG.salesman_full?.listingCap ?? 30 })}{" "}
          <button type="button" onClick={onPremium}
            style={{ background: "none", border: "none", padding: 0, color: colors.text, fontWeight: 600, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit", fontSize: 13 }}>
            {t("listingCap.goPremium")}
          </button>
        </>
      )}
    </p>
  );
}

// The greyed look for a full "Add car" button: still tappable (it explains why), never red.
export const capFullButton = (P) => ({ background: P.raised, color: P.textMuted, cursor: "default" });
