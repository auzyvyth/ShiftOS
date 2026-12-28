import React from "react";
import { Send, MessageCircle } from "lucide-react";
import { salesmanPricingCards } from "../../utils/plans";
import { PLAN_CONFIG } from "../../utils/planConfig";

// The Drevo Apex block on /for-salesmen (owner, 2026-12-28: "Build it"): what
// auto-posting does, beside a labelled sample drawn in markup. Words come from
// copy.short.apex (salesmanLandingCopy.js, also read by the crawler page in
// api/og.js); the button is the Apex pricing card's own WhatsApp link. While
// PLAN_CONFIG.salesman_full.proOpen is false it says "Coming soon".
// Uses the page's .sll-* classes and PricingCards' .pc-badge. No database.
export default function ApexSection({ copy, lang, onCta }) {
  const card = salesmanPricingCards(lang, { withPro: true }).find((c) => c.key === "pro");
  const m = copy.mock;
  return (
    <section className="sll-section sll-angles">
      <style>{CSS}</style>
      <div className="sll-wrap">
        <div className="sll-feat sll-angle sll-apex">
          <div className="sll-feat-copy">
            <p className="sll-kicker sll-apex-kicker">
              {copy.kicker}
              {!PLAN_CONFIG.salesman_full.proOpen && <span className="pc-badge">{copy.soon}</span>}
            </p>
            <h2 className="sll-h2 sll-feat-h">{copy.title}</h2>
            <p className="sll-feat-line">{copy.line}</p>
            <ul className="sll-apex-list">
              {copy.points.map((p) => <li key={p}>{p}</li>)}
            </ul>
            <a className="sll-btn sll-btn-dark" href={card.href} target="_blank" rel="noopener noreferrer" onClick={onCta}>
              <MessageCircle size={17} /> {card.cta}
            </a>
          </div>
          <div className="sll-feat-pic">
            <figure className="sll-mock" aria-label={m.sample}>
              <div className="sll-mock-bar"><Send size={13} /> {m.posted}</div>
              <div className="sll-mock-car sll-apex-post">
                <div className="sll-mock-thumb sll-apex-thumb" />
                <span>{m.car}</span>
              </div>
              <div className="sll-mock-comment"><MessageCircle size={14} /> {m.comment}</div>
              <div className="sll-apex-dm">{m.dm}</div>
              <div className="sll-mock-sold"><span>{m.lead}</span><b>{m.leadTag}</b></div>
              <p className="sll-mock-sample">{m.sample}</p>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}

const CSS = `
.sll-apex-kicker { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.sll-apex-kicker .pc-badge { letter-spacing: 0; text-transform: none; }
.sll-apex .sll-mock { margin: 0 auto; }
.sll-apex-list { list-style: disc; margin: 0 0 22px; padding-left: 20px; max-width: 520px; display: grid; gap: 8px; font-size: 15.5px; line-height: 1.5; color: #1f2733; }
.sll-apex-list li::marker { color: #dc2626; }
.sll-apex-post { margin-bottom: 12px; }
.sll-apex-thumb { height: 120px; }
.sll-apex-dm { margin: 0 0 12px auto; width: fit-content; max-width: 90%; font-size: 13px; font-weight: 600; color: #fff; background: #0a0a0a; border-radius: 14px 14px 4px 14px; padding: 9px 12px; }
`;
