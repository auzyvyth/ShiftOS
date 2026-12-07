// Finance (STOREFRONT phase D): the loan pitch beside the same calculator card as Loan calculator
// version B (CalculatorInline.jsx LoanCard: financing.js EIR only, "the bank decides"), and ONE
// button that opens the existing loan-check form (HomePage LoanCheckSheet via ctx.onLoanCheck).
// Never worded as an approval or a rate offer.
import { Link } from "react-router-dom";
import { FileCheck2, ArrowRight, Calculator } from "lucide-react";
import { FadeIn } from "./ui";
import { wrap, accentOf } from "./shared";
import { LoanCard } from "./CalculatorInline";

// Process only, no numbers and no promise of approval (no invented claims on a dealer site).
const POINTS = ["Work out a monthly figure right here", "Send your details once to check if you qualify", "The bank decides; we tell you its answer"];

export default function Finance({ tenant, featured, onLoanCheck }) {
  return (
    <section className="sec-pad sfd-plain" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .fin { display: grid; gap: 28px; }
        @media (min-width: 900px) { .fin { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 56px; align-items: start; } }
        .fin-pts { list-style: none; padding: 0; margin: 18px 0 26px; display: grid; gap: 10px; }
        .fin-pts li { display: flex; gap: 10px; align-items: flex-start; font-size: 15px; line-height: 1.5; color: var(--sf-text, #F0F0F0); }
        .fin-pts li::before { content: ''; flex-shrink: 0; width: 8px; height: 8px; margin-top: 8px; border-radius: 50%; background: var(--sf-accent, #DC2626); }
        .fin-btns { display: flex; flex-wrap: wrap; gap: 10px; }
      `}</style>
      <div style={wrap}>
        <div className="fin">
          <FadeIn>
            <p className="sfv-eyebrow">Finance</p>
            <h2 className="sec-title">Car loan, sorted with you</h2>
            <ul className="fin-pts">
              {POINTS.map((p) => <li key={p}>{p}</li>)}
            </ul>
            <div className="fin-btns">
              {onLoanCheck && (
                <button type="button" className="sfd-btn" onClick={onLoanCheck}>
                  <FileCheck2 size={17} /> Check if I qualify <ArrowRight size={16} />
                </button>
              )}
              <Link to="/calculator" className="sfd-btn2"><Calculator size={16} /> Full calculator</Link>
            </div>
          </FadeIn>
          <LoanCard featured={featured} />
        </div>
      </div>
    </section>
  );
}
