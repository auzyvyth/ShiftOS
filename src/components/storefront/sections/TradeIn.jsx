// Trade-in (STOREFRONT phase D): how it works in three plain steps and ONE button that opens the
// existing trade-in form (HomePage TradeInSheet via ctx.onTradeIn). Never a price or a value
// estimate: the dealer looks at the car and answers (owner rule, no invented numbers).
import { Repeat, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FadeIn } from "./ui";
import { wrap, accentOf } from "./shared";


export default function TradeIn({ tenant, onTradeIn }) {
  const { t } = useTranslation();
  const STEPS = [1, 2, 3].map((n) => ({ t: t(`sf.tradein.s${n}t`), d: t(`sf.tradein.s${n}d`) }));
  if (!onTradeIn) return null;
  return (
    <section className="sec-pad sfd-tint" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .ti { display: grid; gap: 28px; align-items: center; }
        @media (min-width: 900px) { .ti { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 56px; } }
        .ti-steps { display: grid; gap: 12px; }
        .ti-s { display: flex; gap: 16px; align-items: flex-start; padding: 18px 20px; }
        /* Step numbers as large figures in the accent, like a spec sheet (an outline was tried:
           the heavy font's digits overlap themselves). */
        .ti-n { flex-shrink: 0; min-width: 48px; padding-top: 2px; font: 700 32px/1 'Outfit', sans-serif; letter-spacing: -.02em;
          color: var(--sf-accent, #DC2626); font-variant-numeric: tabular-nums; }
        .ti-t { font-size: 16px; font-weight: 700; color: var(--sf-text, #F0F0F0); margin: 6px 0 4px; }
        .ti-d { font-size: 14px; line-height: 1.55; color: var(--sf-muted, rgba(255,255,255,0.62)); margin: 0; }
      `}</style>
      <div style={wrap}>
        <div className="ti">
          <FadeIn>
            <p className="sfv-eyebrow">{t("sf.tradein.eyebrow")}</p>
            <h2 className="sec-title">{t("sf.tradein.title")}</h2>
            <p className="sfv-d" style={{ margin: "14px 0 24px" }}>
              {t("sf.tradein.body")}
            </p>
            <button type="button" className="sfd-btn" onClick={onTradeIn}>
              <Repeat size={17} /> {t("sf.tradein.cta")} <ArrowRight size={16} />
            </button>
          </FadeIn>
          <div className="ti-steps">
            {STEPS.map((s, i) => (
              <div key={s.t} className="sfd-card ti-s">
                <span className="ti-n" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <p className="ti-t">{s.t}</p>
                  <p className="ti-d">{s.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
