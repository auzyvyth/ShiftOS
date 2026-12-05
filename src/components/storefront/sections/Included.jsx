// What you get with every car (STOREFRONT phase D): only the items the dealer ticked in
// Storefront > Content (storefrontContent.js INCLUDED_ITEMS, fixed wording; warranty with the
// months they picked). Nothing ticked = nothing shown: never a promise the dealer did not make.
import { Check, ShieldCheck, Wrench, FileCheck2, Landmark, Sparkles, KeyRound, ClipboardList, BadgeCheck, Car } from "lucide-react";
import { includedLines } from "../../../utils/storefrontContent";
import { useStorefrontExtras } from "./extrasParts";
import { FadeIn } from "./ui";
import { wrap, accentOf } from "./shared";

const ICONS = {
  inspection: BadgeCheck, puspakom: ClipboardList, service: Wrench, warranty: ShieldCheck, transfer: FileCheck2,
  road_tax: Car, loan: Landmark, detailing: Sparkles, spare_key: KeyRound, records: ClipboardList,
};

export default function Included({ tenant }) {
  const extras = useStorefrontExtras(tenant?.subdomain);
  const lines = includedLines(extras?.included);
  if (!lines.length) return null;
  return (
    <section className="sec-pad sfd-plain" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .inc { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
        @media (min-width: 640px) { .inc { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (min-width: 1000px) { .inc { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        .inc-i { display: flex; gap: 14px; align-items: flex-start; padding: 18px; }
        .inc-t { display: flex; align-items: center; gap: 6px; font-size: 16px; font-weight: 700; color: var(--sf-text, #F0F0F0); margin: 2px 0 4px; }
        .inc-d { font-size: 14px; line-height: 1.55; color: var(--sf-muted, rgba(255,255,255,0.62)); margin: 0; }
      `}</style>
      <div style={wrap}>
        <FadeIn>
          <div className="sfd-head">
            <p className="sfv-eyebrow">Included</p>
            <h2 className="sec-title">What you get with every car</h2>
          </div>
        </FadeIn>
        <div className="inc">
          {lines.map((l) => {
            const Icon = ICONS[l.key] || Check;
            return (
              <div key={l.key} className="sfd-card inc-i">
                <span className="sfd-well"><Icon size={20} /></span>
                <div>
                  <p className="inc-t">{l.label}</p>
                  <p className="inc-d">{l.note}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
