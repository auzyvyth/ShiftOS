// Testimonials, version B "Dark cards" (STOREFRONT-2, 2026-12-05, the owner's primary dealer look):
// a dark band, the testimonials the dealer typed in Settings as cards with the buyer's initial, the
// quote, name and town. Three show at a time on a computer; more = swipe or the round arrows.
// No stars: the dealer never gave a rating, so none is drawn. Hidden when there are none.
// The band is dark on both themes (a fixed band).
import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { accentOf } from "./shared";

export const cleanTestimonials = (list) =>
  (Array.isArray(list) ? list : [])
    .map((t) => ({ name: String(t?.name || "").trim(), text: String(t?.text || "").trim(), place: String(t?.location || "").trim() }))
    .filter((t) => t.text);

export default function TestimonialsCards({ tenant }) {
  const rail = useRef(null);
  const items = cleanTestimonials(tenant?.storefront_testimonials);
  if (!items.length) return null;
  const step = (dir) => {
    const el = rail.current;
    const card = el?.firstElementChild;
    if (el) el.scrollBy({ left: dir * (card ? card.getBoundingClientRect().width + 20 : el.clientWidth), behavior: "smooth" });
  };

  return (
    <section className="tsc" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .tsc { background: var(--sf-deep, radial-gradient(ellipse at 70% 0%, #24262C 0%, #121317 60%)); color: #fff; padding: 72px 0; }
        .tsc-wrap { max-width: 1280px; margin: 0 auto; padding: 0 20px; }
        .tsc-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin: 0 0 32px; }
        .tsc-eyebrow { display: flex; align-items: center; gap: 14px; margin: 0 0 12px; font-size: 12px; font-weight: 700;
          letter-spacing: 0.22em; text-transform: uppercase; color: rgba(255,255,255,0.85); }
        .tsc-eyebrow::before { content: ""; width: 44px; height: 2px; background: var(--sf-accent); }
        .tsc-title { font-family: var(--sf-font-head, 'Outfit', sans-serif); font-weight: var(--sf-head-weight, 800); text-transform: var(--sf-head-case, none);
          font-size: calc(clamp(1.9rem, 3.8vw, 3rem) * var(--sf-head-scale, 1)); letter-spacing: var(--sf-head-track, -0.025em); line-height: 1.1; margin: 0; }
        .tsc-arrows { display: none; gap: 10px; flex-shrink: 0; }
        .tsc-arrow { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
          background: transparent; border: 1.5px solid rgba(255,255,255,0.7); color: #fff; }
        .tsc-arrow:hover { background: rgba(255,255,255,0.1); }
        .tsc-arrow:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
        @media (hover: hover) and (pointer: fine) and (min-width: 900px) { .tsc-arrows { display: flex; } }
        .tsc-rail { display: grid; grid-auto-flow: column; grid-auto-columns: calc((100% - 40px) / 3); gap: 20px; overflow-x: auto;
          scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
        .tsc-rail::-webkit-scrollbar { display: none; }
        .tsc-card { scroll-snap-align: start; display: flex; gap: 18px; align-items: flex-start; min-width: 0; padding: 24px;
          border-radius: 12px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.14); }
        .tsc-av { flex-shrink: 0; width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; font-size: 20px; font-weight: 800;
          background: var(--sf-accent); color: var(--sf-on-accent, #fff); }
        .tsc-q { font-size: 15px; line-height: 1.6; color: rgba(255,255,255,0.9); margin: 0 0 14px; overflow-wrap: anywhere; }
        .tsc-name { font-size: 15px; font-weight: 700; margin: 0; }
        .tsc-place { font-size: 13px; color: rgba(255,255,255,0.6); margin: 2px 0 0; }
        @media (max-width: 1000px) { .tsc-rail { grid-auto-columns: calc((100% - 20px) / 2); } }
        @media (max-width: 600px) { .tsc { padding: 48px 0; } .tsc-rail { grid-auto-columns: 86%; gap: 12px; } .tsc-card { padding: 18px; gap: 14px; } .tsc-av { width: 44px; height: 44px; font-size: 17px; } }
      `}</style>
      <div className="tsc-wrap">
        <div className="tsc-head">
          <div>
            <p className="tsc-eyebrow">What our buyers say</p>
            <h2 className="tsc-title">Real experiences. Real people.</h2>
          </div>
          {items.length > 3 && (
            <div className="tsc-arrows">
              <button type="button" className="tsc-arrow" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft size={20} /></button>
              <button type="button" className="tsc-arrow" aria-label="Next" onClick={() => step(1)}><ChevronRight size={20} /></button>
            </div>
          )}
        </div>
        <div className="tsc-rail" ref={rail}>
          {items.map((t, i) => (
            <figure key={i} className="tsc-card" style={{ margin: 0 }}>
              <span className="tsc-av" aria-hidden>{(t.name || "?").charAt(0).toUpperCase()}</span>
              <div style={{ minWidth: 0 }}>
                <blockquote className="tsc-q" style={{ margin: "0 0 14px" }}>“{t.text}”</blockquote>
                <figcaption>
                  {t.name && <p className="tsc-name">{t.name}</p>}
                  {t.place && <p className="tsc-place">{t.place}</p>}
                </figcaption>
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
