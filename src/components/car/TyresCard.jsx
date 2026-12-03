import React from "react";
import { useTranslation } from "react-i18next";
import { cleanTyres, parseDot } from "../../utils/tyres";

/* SHOOT-1: the four tyres as the seller typed them beside each tyre photo, on the car page.
   Facts only (brand, size, the DOT date and the age worked out from it today). No verdict
   ("replace soon") and no tread claim: nobody measured anything, the seller read the sidewall.
   Renders nothing when the car has no tyre facts. */
const ORDER = ["fl", "fr", "rl", "rr", "spare"];

export default function TyresCard({ tyres, th }) {
  const { t } = useTranslation();
  const all = cleanTyres(tyres);
  if (!all) return null;
  const rows = ORDER.filter((k) => all[k]);
  return (
    <div style={{ marginTop: 24, marginBottom: 28, paddingTop: 20, borderTop: `1px solid ${th.border}` }}>
      <p style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.16em", color: th.textMuted, fontWeight: 700, marginBottom: 14 }}>{t("cdp.tyres")}</p>
      <div style={{ background: th.card, border: `1px solid ${th.border}`, borderRadius: 12, overflow: "hidden" }}>
        {rows.map((k, i) => {
          const ty = all[k];
          const dot = ty.dot ? parseDot(ty.dot) : null;
          const age = dot?.ok ? t("cdp.tyreAge", { y: Math.floor(dot.ageMonths / 12), m: dot.ageMonths % 12 }) : null;
          return (
            <div key={k} style={{ display: "flex", alignItems: "baseline", gap: 12, padding: "12px 16px", borderTop: i ? `1px solid ${th.border}` : 0 }}>
              <span style={{ width: 92, flexShrink: 0, fontSize: 12.5, color: th.textSec }}>{t(`cdp.tyrePos.${k}`)}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: th.text }}>{[ty.brand, ty.size].filter(Boolean).join(" · ") || "-"}</span>
                <span style={{ display: "block", fontSize: 12, color: th.textMuted, marginTop: 2 }}>
                  {dot?.ok ? t("cdp.tyreMade", { week: dot.week, year: dot.year, age }) : t("cdp.tyreNoDot")}
                </span>
              </span>
            </div>
          );
        })}
      </div>
      <p style={{ fontSize: 11, color: th.textMuted, marginTop: 8, lineHeight: 1.5 }}>{t("cdp.tyresNote")}</p>
    </div>
  );
}
