// Questions buyers ask (STOREFRONT phase D): the dealer's own questions AND answers from
// Storefront > Content (storefrontContent.js cleanFaq), as an accordion, plus FAQPage JSON-LD so
// search can show them. Nothing written = nothing shown (we never answer for the dealer).
import { Helmet } from "react-helmet";
import { Plus } from "lucide-react";
import { cleanFaq, faqSchema } from "../../../utils/storefrontContent";
import { useStorefrontExtras } from "./extrasParts";
import { FadeIn } from "./ui";
import { wrap, accentOf } from "./shared";

export default function Faq({ tenant, preview }) {
  const extras = useStorefrontExtras(tenant?.subdomain);
  const faq = cleanFaq(extras?.faq);
  if (!faq.length) return null;
  const ld = preview ? null : faqSchema(faq);
  return (
    <section className="sec-pad sfd-tint" style={{ "--sf-accent": accentOf(tenant) }}>
      {ld && <Helmet><script type="application/ld+json">{JSON.stringify(ld)}</script></Helmet>}
      <style>{`
        .fq { display: grid; gap: 28px; }
        @media (min-width: 900px) { .fq { grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: 56px; align-items: start; } }
        .fq-list { display: grid; gap: 10px; }
        .fq-i summary { list-style: none; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 16px;
          padding: 18px 20px; font-size: 16px; font-weight: 600; color: var(--sf-text, #F0F0F0); }
        .fq-i summary::-webkit-details-marker { display: none; }
        .fq-i summary svg { flex-shrink: 0; color: var(--sf-accent-text, #F87171); transition: transform .2s; }
        .fq-i[open] summary svg { transform: rotate(45deg); }
        .fq-a { margin: 0; padding: 0 20px 18px; font-size: 15px; line-height: 1.65; color: var(--sf-muted, rgba(255,255,255,0.62)); white-space: pre-line; }
      `}</style>
      <div style={wrap}>
        <div className="fq">
          <FadeIn>
            <p className="sfv-eyebrow">FAQ</p>
            <h2 className="sec-title">Questions buyers ask</h2>
          </FadeIn>
          <div className="fq-list">
            {faq.map((r, i) => (
              <details key={i} className="sfd-card fq-i" open={i === 0}>
                <summary>{r.q}<Plus size={18} /></summary>
                <p className="fq-a">{r.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
