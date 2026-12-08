import React from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";
import { premiumDark as P } from "../../theme/tokens";
import StatSkeleton from "../ui/StatSkeleton";
import { CHANNEL_ORDER } from "../../utils/drevoLeads";

// LEADPROOF-1: "Buyers who reached you through Drevo", this month (Premium dashboard).
// Numbers come from drevoLeadsSummary (src/utils/drevoLeads.js); this file only draws.
// Tapping it opens Leads. Counts and car names only, never a buyer's name.
export default function DrevoLeadsCard({ summary, ready = true, isMobile, onOpen, style }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("ms") ? "ms-MY" : "en-MY";
  const now = new Date();
  const monthName = now.toLocaleDateString(locale, { month: "long", timeZone: "Asia/Kuala_Lumpur" });
  const prevName = new Date(now.getFullYear(), now.getMonth() - 1, 15).toLocaleDateString(locale, { month: "long" });
  const s = summary;
  const channels = s ? CHANNEL_ORDER.filter((k) => s.byChannel[k] > 0) : [];
  const sub = { fontSize: 12, color: P.textMuted, lineHeight: 1.5 };

  return (
    <button type="button" className="pd-press" onClick={onOpen}
      style={{ ...style, display: "block", width: "100%", textAlign: "left", border: "none", color: P.text, cursor: "pointer", fontFamily: "inherit" }}>
      <span style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.01em" }}>{t("salesmanPremium.drevoLeads.title")}</span>
        <ChevronRight size={16} color={P.textMuted} style={{ flexShrink: 0, alignSelf: "center" }} />
      </span>
      <span style={{ ...sub, display: "block", marginTop: 2 }}>{t("salesmanPremium.drevoLeads.sub", { month: monthName })}</span>

      <span style={{ display: "flex", alignItems: "flex-end", gap: 14, flexWrap: "wrap", marginTop: 14 }}>
        {ready && s
          ? <span style={{ fontSize: isMobile ? 40 : 46, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{s.month}</span>
          : <StatSkeleton width={56} height={isMobile ? 40 : 46} />}
        {ready && s && (
          <span style={{ display: "flex", flexDirection: "column", gap: 2, paddingBottom: 3 }}>
            <span style={{ fontSize: 13, color: P.textSec }}>{t("salesmanPremium.drevoLeads.buyers", { count: s.month })}</span>
            {s.won > 0 && <span style={{ fontSize: 12, fontWeight: 600, color: P.up }}>{t("salesmanPremium.drevoLeads.won", { count: s.won })}</span>}
          </span>
        )}
      </span>

      {ready && s && (
        <>
          <span style={{ ...sub, display: "block", marginTop: 8, fontVariantNumeric: "tabular-nums" }}>
            {t("salesmanPremium.drevoLeads.compare", { n: s.prevToDate, total: s.prevMonth, month: prevName })}
          </span>
          {channels.length > 0 && (
            <span style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
              {channels.map((k) => (
                <span key={k} style={{ fontSize: 12, padding: "4px 10px", borderRadius: P.radius.pill, background: P.raised, color: P.textSec }}>
                  {t(`salesmanPremium.drevoLeads.ch.${k}`)} <b style={{ color: P.text, fontVariantNumeric: "tabular-nums" }}>{s.byChannel[k]}</b>
                </span>
              ))}
            </span>
          )}
          {s.cars.length > 0 && (
            <span style={{ display: "block", marginTop: 14 }}>
              <span style={{ ...sub, display: "block", marginBottom: 2 }}>{t("salesmanPremium.drevoLeads.askedAbout")}</span>
              {s.cars.map((c) => (
                <span key={c.label} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderTop: `1px solid ${P.line}`, fontSize: 14 }}>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.label}</span>
                  <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{c.n}</span>
                </span>
              ))}
            </span>
          )}
          {s.month === 0 && (
            <span style={{ ...sub, display: "block", marginTop: 10 }}>{t("salesmanPremium.drevoLeads.none")}</span>
          )}
        </>
      )}
    </button>
  );
}
