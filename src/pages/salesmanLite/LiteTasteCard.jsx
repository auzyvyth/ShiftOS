// LITE-TASTE (owner, 2026-12-22): a one-time "Baharu untuk Lite" card at the top of the Salesman Lite
// dashboard (src/pages/salesmanLite/DashboardTab.jsx, prop `tasteCard`), telling a Lite seller what of
// Premium they now get: 3 free quotes a month (lead panel, chat, Live presenter) and replies to Find me
// requests after Premium's head start. Numbers come from my_plan_allowances() (usePlanAllowances in
// SalesmanLite.jsx, migration 20261226a), never typed here.
// Closed for good with "Faham": profiles.starter_tasks.lite_taste_seen (markStarterTask), set by
// SalesmanLite.jsx `dismissLiteTaste`. Design rules (owner): no tint, colour on the border only, no pill.
import React from "react";
import { useTranslation } from "react-i18next";
import { premiumDark as P } from "../../theme/tokens";

export default function LiteTasteCard({ allowance, isMobile, onDismiss }) {
  const { t } = useTranslation();
  if (!allowance || allowance.quote_limit == null) return null;
  const limit = Number(allowance.quote_limit) || 0;
  const left = Number(allowance.quotes_left) || 0;
  const mins = Number(allowance.find_me_head_start_min) || 0;
  const line = { margin: 0, fontSize: 14, lineHeight: 1.5, color: P.textSec };
  return (
    <section style={{ background: P.card, border: `1px solid ${P.accent}`, borderRadius: P.radius.card, padding: isMobile ? 18 : 22, display: "flex", flexDirection: "column", gap: 10 }}>
      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: P.text }}>{t("liteTaste.card.title")}</h2>
      <p style={line}><b style={{ color: P.text }}>{t("liteTaste.card.quoteHead", { limit })}</b> {t("liteTaste.card.quoteBody", { left, limit })}</p>
      {mins > 0 && <p style={line}><b style={{ color: P.text }}>{t("liteTaste.card.findHead")}</b> {t("liteTaste.card.findBody", { mins })}</p>}
      <button type="button" className="lk-red" onClick={onDismiss}
        style={{ alignSelf: "flex-start", height: 40, padding: "0 18px", borderRadius: P.radius.row, border: "none", color: P.onAccent, fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
        {t("liteTaste.card.ok")}
      </button>
    </section>
  );
}
