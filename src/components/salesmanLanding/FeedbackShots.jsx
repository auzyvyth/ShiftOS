import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { FEEDBACK_SHOTS } from "../../config/salesmanFeedback";

// /for-salesmen (pages/SalesmanLiteLanding.jsx): the real screenshots sellers
// sent, listed in src/config/salesmanFeedback.js. Hidden while that list is
// empty, so the page never shows an empty heading. Only real words go here:
// the scenarios Drevo wrote itself were removed (owner, 2026-12-28). No data.
export function FeedbackShots({ copy: c, lang }) {
  if (!FEEDBACK_SHOTS.length) return null;
  return (
    <section className="sll-section sll-fb" aria-labelledby="sll-fb-h">
      <div className="sll-wrap">
        <h2 className="sll-h2 sll-fb-h" id="sll-fb-h">{c.title}</h2>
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

export const FEEDBACK_CSS = `
  .sll-fb-h { margin-bottom: 22px; }
  /* Real feedback screenshots: a row that scrolls sideways on a phone. */
  .sll-fb-row { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 6px; }
  .sll-fb-shot { margin: 0; flex: 0 0 auto; width: min(480px, 88vw); scroll-snap-align: start; }
  .sll-fb-shot img { display: block; width: 100%; height: auto; border-radius: 16px; background: #f3f4f6;
    box-shadow: 0 1px 2px rgba(16,24,40,0.05), 0 14px 30px -20px rgba(16,24,40,0.3); }
  .sll-fb-cap { margin-top: 12px; }
  .sll .sll-fb-link { display: inline-flex; align-items: center; gap: 6px; font-size: 14.5px; font-weight: 700;
    color: #0a0a0a; text-decoration: underline; text-underline-offset: 3px; }
  .sll .sll-fb-link:hover { color: #dc2626; }
`;
