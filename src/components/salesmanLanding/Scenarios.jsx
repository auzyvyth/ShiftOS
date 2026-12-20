import React from "react";
import { motion } from "framer-motion";
import { Check, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { FEEDBACK_SHOTS } from "../../config/salesmanFeedback";

// /for-salesmen: one scenario chat bubble per pillar (loan check, brand deals,
// Live), owner 2026-12-16. They are written by Drevo, so the bubbles carry no
// name, photo or stars, and the note under the heading says what they are.
// Do not restyle them into review cards. Real words go in FeedbackShots below.
export function Scenarios({ copy: c, variants, parentVariants, reveal }) {
  return (
    <section className="sll-section sll-scn" aria-labelledby="sll-scn-h">
      <div className="sll-wrap">
        <p className="sll-kicker">{c.kicker}</p>
        <h2 className="sll-h2 sll-scn-h" id="sll-scn-h">{c.title}</h2>
        <p className="sll-scn-note">{c.note}</p>
        <motion.div className="sll-scn-grid" variants={parentVariants} {...reveal}>
          {c.items.map((it, i) => (
            // Keyed by position (see the pains grid): a language switch must not remount them hidden.
            <motion.article key={i} className="sll-scn-card" variants={variants}>
              <div className="sll-scn-top">
                <p className="sll-scn-label">{it.label}</p>
                {it.tag && <span className="sll-scn-tag">{it.tag}</span>}
              </div>
              <p className="sll-scn-before"><span>{c.beforeLabel}</span>{it.before}</p>
              <div className="sll-scn-chat">
                <p className="sll-scn-bubble">{it.says}</p>
              </div>
              <p className="sll-scn-how"><Check size={15} /> {it.how}</p>
              {it.fine && <p className="sll-scn-fine">{it.fine}</p>}
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

// Real screenshots from sellers (src/config/salesmanFeedback.js). Hidden while
// the list is empty, so the page never shows an empty "feedback" heading.
export function FeedbackShots({ copy: c, lang }) {
  if (!FEEDBACK_SHOTS.length) return null;
  return (
    <section className="sll-section sll-fb" aria-labelledby="sll-fb-h">
      <div className="sll-wrap">
        <p className="sll-kicker">{c.kicker}</p>
        <h2 className="sll-h2 sll-scn-h" id="sll-fb-h">{c.title}</h2>
        <p className="sll-scn-note">{c.note}</p>
        <div className="sll-fb-row">
          {FEEDBACK_SHOTS.map((shot) => (
            <figure key={shot.src} className="sll-fb-shot">
              <img src={shot.src} width={shot.width} height={shot.height} loading="lazy" decoding="async"
                alt={(shot.alt && (shot.alt[lang] || shot.alt.ms)) || ""} />
              {shot.page && (
                <figcaption className="sll-fb-cap">
                  <Link to={`/s/${shot.page}`} className="sll-fb-link">
                    {c.pageLink} <ArrowRight size={15} />
                  </Link>
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export const SCENARIOS_CSS = `
  /* Scenarios (2026-12-16): three cards, each one SA chat bubble with no name or photo. */
  .sll-scn-h { margin-bottom: 10px; }
  .sll-scn-note { font-size: 13.5px; color: #6b7280; margin: 0 0 30px; max-width: 560px; line-height: 1.5; }
  .sll-scn-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
  .sll-scn-card { display: flex; flex-direction: column; background: #fff; border-radius: 16px; padding: 20px;
    box-shadow: 0 1px 2px rgba(16,24,40,0.05), 0 14px 30px -20px rgba(16,24,40,0.25); min-width: 0; }
  .sll-scn-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
  .sll-scn-label { font-size: 12px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #dc2626; margin: 0; }
  .sll-scn-tag { font-size: 12px; font-weight: 700; color: #4b5563; background: #f3f4f6; border-radius: 999px; padding: 3px 10px; white-space: nowrap; }
  .sll .sll-scn-before { font-size: 14.5px; line-height: 1.45; color: #4b5563; margin: 0 0 14px; }
  .sll-scn-before span { display: block; font-size: 11.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #9ca3af; margin-bottom: 4px; }
  .sll-scn-chat { background: #f5f6f8; border-radius: 14px; padding: 14px; margin: 0 0 14px; }
  .sll .sll-scn-bubble { position: relative; margin: 0 0 0 auto; max-width: 92%; background: #0a0a0a; color: #fff; font-size: 15.5px; font-weight: 500;
    line-height: 1.45; padding: 11px 14px; border-radius: 16px 16px 4px 16px; }
  .sll .sll-scn-how { display: flex; gap: 7px; align-items: flex-start; margin: auto 0 0; padding-top: 12px; border-top: 1px solid #f0f0f0;
    font-size: 14.5px; font-weight: 700; color: #0a0a0a; line-height: 1.4; }
  .sll-scn-how svg { color: #15803d; flex-shrink: 0; margin-top: 2px; }
  .sll .sll-scn-fine { font-size: 12.5px; color: #6b7280; margin: 8px 0 0; }

  /* Real feedback screenshots: a row that scrolls sideways on a phone. */
  .sll-fb-row { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 6px; }
  .sll-fb-shot { margin: 0; flex: 0 0 auto; width: min(480px, 88vw); scroll-snap-align: start; }
  .sll-fb-shot img { display: block; width: 100%; height: auto; border-radius: 16px; background: #f3f4f6;
    box-shadow: 0 1px 2px rgba(16,24,40,0.05), 0 14px 30px -20px rgba(16,24,40,0.3); }
  .sll-fb-cap { margin-top: 12px; }
  .sll .sll-fb-link { display: inline-flex; align-items: center; gap: 6px; font-size: 14.5px; font-weight: 700;
    color: #0a0a0a; text-decoration: underline; text-underline-offset: 3px; }
  .sll .sll-fb-link:hover { color: #dc2626; }

  @media (max-width: 860px) {
    .sll-scn-grid { grid-template-columns: minmax(0, 1fr); }
  }
`;
