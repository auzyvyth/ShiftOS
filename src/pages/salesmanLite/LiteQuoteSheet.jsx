// LITE-TASTE (owner, 2026-12-21): a Lite salesman's quote, from the lead drawer in SalesmanLite.jsx ("Sebut harga").
// It is the Premium Quote tab (pages/salesmanPremium/QuoteTab.jsx) in a full-screen sheet, with the month's
// allowance on top. The DB decides: create_quote lets a Lite salesman make lite_quote_monthly_limit() quotes a
// calendar month (migration 20261226a_lite_allowances.sql), then refuses 'lite_quote_limit'.
// Reads: my_plan_allowances() (usePlanAllowances), quotes (the seller's own rows, RLS), the seller's cars (myListings).
// SalesmanLite only shows the button when the allowance loaded (the migration is applied).
import React, { Suspense, useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { premiumDark as PD } from "../../theme/tokens";
import { useModalHistory } from "../../hooks/useModalHistory";

const QuoteTab = React.lazy(() => import("../salesmanPremium/QuoteTab"));

export default function LiteQuoteSheet({ userId, myListings, isMobile, allowance, onQuoted, onUpgrade, onClose }) {
  const { t } = useTranslation();
  useModalHistory(true, onClose);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  return createPortal(
    <div role="dialog" aria-label={t("liteTaste.quote.sheetTitle")}
      style={{ position: "fixed", inset: 0, zIndex: 12000, background: PD.canvas, overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
      <div style={{ maxWidth: 980, margin: "0 auto", padding: isMobile ? "12px 12px 40px" : "20px 24px 48px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: PD.text }}>{t("liteTaste.quote.sheetTitle")}</h2>
          <button type="button" onClick={onClose} aria-label={t("liteTaste.close")}
            style={{ width: 40, height: 40, borderRadius: PD.radius.row, border: `1px solid ${PD.line}`, background: "transparent", color: PD.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X size={18} />
          </button>
        </div>
        <Suspense fallback={null}>
          <QuoteTab userId={userId} myListings={myListings} isMobile={isMobile} allowance={allowance} onQuoted={onQuoted}
            onUpgrade={() => { onClose(); onUpgrade?.(); }} />
        </Suspense>
      </div>
    </div>,
    document.body,
  );
}
