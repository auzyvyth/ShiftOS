import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Banknote, Check } from "lucide-react";
import { premiumDark as P } from "../../theme/tokens";
import { useModalHistory } from "../../hooks/useModalHistory";

// FIRST-LOGIN (owner, 2026-12-19, from the first-time 50-year-old salesman test of 2026-12-18):
// a brand-new Premium seller used to land on a 12-step menu tour, then an Assistant intro. The
// one thing that won the tester over was the loan check, 10th in the menu. So the first login
// is now ONE card that leads with it: it works with no car, in about a minute.
// - "Cuba semakan loan" opens the Loans tab with a new check already open.
// - "Lihat menu" starts the old tour, only when the seller asks for it.
// - "Nanti" closes it. All three count as seen (profiles.onboarding_tour_done), so it shows once.
// The tour can still be replayed from Settings. Sets the page scroll lock, so intros wait for it.
export default function FirstLoginWelcome({ onLoanCheck, onTour, onLater }) {
  const { t } = useTranslation();
  useModalHistory(true, onLater);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const points = [t("firstLogin.point1"), t("firstLogin.point2"), t("firstLogin.point3")];
  const btn = { display: "flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: 50, borderRadius: 14, border: "none", fontFamily: "inherit", fontSize: 15, fontWeight: 700, cursor: "pointer", boxSizing: "border-box" };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="first-login-title" data-tour-layer
      style={{ position: "fixed", inset: 0, zIndex: 10040, background: "rgba(var(--sp-canvas-rgb,4,5,8),0.78)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ width: "100%", maxWidth: 420, maxHeight: "calc(100vh - 32px)", overflowY: "auto", background: P.card, borderRadius: P.radius.card, padding: 24, color: P.text, boxShadow: "0 24px 64px rgba(0,0,0,0.5)", boxSizing: "border-box" }}>
        <span style={{ width: 44, height: 44, borderRadius: 14, background: P.accent, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
          <Banknote size={22} color={P.onAccent} />
        </span>
        <p style={{ margin: 0, fontSize: 13, color: P.textSec }}>{t("firstLogin.eyebrow")}</p>
        <h2 id="first-login-title" style={{ margin: "4px 0 0", fontSize: 21, fontWeight: 700, lineHeight: 1.3, letterSpacing: "-0.01em" }}>{t("firstLogin.title")}</h2>
        <p style={{ margin: "8px 0 16px", fontSize: 15, color: P.textSec, lineHeight: 1.5 }}>{t("firstLogin.body")}</p>
        <ul style={{ listStyle: "none", margin: "0 0 20px", padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          {points.map((p) => (
            <li key={p} style={{ display: "flex", gap: 10, alignItems: "flex-start", background: P.raised, borderRadius: P.radius.row, padding: "10px 12px", fontSize: 14, lineHeight: 1.45 }}>
              <Check size={16} color={P.up} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onLoanCheck} style={{ ...btn, background: P.accent, color: P.onAccent }}>
          {t("firstLogin.tryLoan")}
        </button>
        <button type="button" onClick={onTour} style={{ ...btn, marginTop: 8, background: P.raised, color: P.text, fontWeight: 600 }}>
          {t("firstLogin.tour")}
        </button>
        <button type="button" onClick={onLater} style={{ ...btn, marginTop: 4, minHeight: 44, background: "transparent", color: P.textSec, fontWeight: 600, fontSize: 14 }}>
          {t("firstLogin.later")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
