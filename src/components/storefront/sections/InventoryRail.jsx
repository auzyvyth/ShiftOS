// Cars, version B "Collection" (STOREFRONT-2; restyled 2026-12-05 to the owner's primary dealer
// look): a light band with a centred heading, the newest cars in one row the buyer swipes (round
// arrows top right on a computer) and one "View all vehicles" button. The card is still
// ShowroomCard (DESIGN.md: one card), in its light form, so price and monthly estimate are the
// same numbers as everywhere else. No search or chips here: the top banner has the search.
// The band is light on both themes, like the top banner is dark on both (a fixed band).
import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { ShowroomCardSkeleton } from "@/components/ShowroomCard";
import { CarCard } from "./carsParts";
import { accentOf } from "./shared";

export default function InventoryRail({ tenant, featured, loading, carsBase, ctaCtx, compare }) {
  const rail = useRef(null);
  const step = (dir) => {
    const el = rail.current;
    if (!el) return;
    const card = el.firstElementChild;
    const by = card ? card.getBoundingClientRect().width + 20 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * by, behavior: "smooth" });
  };

  return (
    <section className="icl" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .icl { background: var(--sf-bg2, #F4F2F0); color: var(--sf-text, #14151A); padding: 72px 0; }
        .icl-wrap { max-width: 1280px; margin: 0 auto; padding: 0 20px; }
        .icl-head { position: relative; text-align: center; margin: 0 0 32px; }
        .icl-eyebrow { display: inline-flex; align-items: center; gap: 14px; margin: 0 0 10px; font-size: 12px; font-weight: 700;
          letter-spacing: 0.22em; text-transform: uppercase; color: var(--sf-accent-text, color-mix(in srgb, var(--sf-accent) 72%, #000)); }
        .icl-eyebrow::before, .icl-eyebrow::after { content: ""; width: 44px; height: 2px; background: var(--sf-accent); }
        .icl-title { font-family: var(--sf-font-head, 'Outfit', sans-serif); font-weight: var(--sf-head-weight, 800); text-transform: var(--sf-head-case, none);
          font-size: calc(clamp(1.9rem, 4vw, 3rem) * var(--sf-head-scale, 1)); letter-spacing: var(--sf-head-track, -0.025em); line-height: 1.1; margin: 0; color: var(--sf-text, #14151A); }
        .icl-arrows { position: absolute; right: 0; bottom: 0; display: none; gap: 10px; }
        .icl-arrow { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
          background: var(--sf-card, #fff); border: 1px solid var(--sf-border, #DADCE0); color: var(--sf-text, #14151A); transition: transform .15s ease; }
        .icl-arrow.next { background: var(--sf-accent); border-color: var(--sf-accent); color: var(--sf-on-accent, #fff); }
        .icl-arrow:hover { transform: translateY(-1px); }
        .icl-arrow:focus-visible, .icl-all:focus-visible { outline: 2px solid #14151A; outline-offset: 2px; }
        @media (hover: hover) and (pointer: fine) and (min-width: 900px) { .icl-arrows { display: flex; } }
        .icl-rail { display: grid; grid-auto-flow: column; grid-auto-columns: calc((100% - 60px) / 4); gap: 20px; overflow-x: auto;
          scroll-snap-type: x mandatory; padding: 4px 2px 16px; margin: 0 0 24px; scrollbar-width: none; overscroll-behavior-x: contain; }
        .icl-rail::-webkit-scrollbar { display: none; }
        .icl-rail > * { scroll-snap-align: start; min-width: 0; }
        .icl-all { display: flex; width: max-content; margin: 0 auto; align-items: center; gap: 8px; padding: 13px 30px; border-radius: 999px;
          border: 1.5px solid var(--sf-accent); color: #14151A; background: transparent; font-weight: 700; font-size: 15px; text-decoration: none; }
        .icl-all:hover { background: #fff; }
        @media (max-width: 1100px) { .icl-rail { grid-auto-columns: calc((100% - 40px) / 3); } }
        @media (max-width: 760px) { .icl-rail { grid-auto-columns: 46%; gap: 12px; } }
        @media (max-width: 480px) { .icl { padding: 48px 0; } .icl-rail { grid-auto-columns: 78%; } .icl-eyebrow::before, .icl-eyebrow::after { width: 24px; } }
      `}</style>
      <div className="icl-wrap">
        <div className="icl-head">
          <p className="icl-eyebrow">Featured inventory</p>
          <h2 className="icl-title">Explore our collection</h2>
          {featured.length > 4 && (
            <div className="icl-arrows">
              <button type="button" className="icl-arrow" aria-label="Previous cars" onClick={() => step(-1)}><ChevronLeft size={20} /></button>
              <button type="button" className="icl-arrow next" aria-label="Next cars" onClick={() => step(1)}><ChevronRight size={20} /></button>
            </div>
          )}
        </div>
        <div className="icl-rail" ref={rail}>
          {loading
            ? [...Array(4)].map((_, i) => <ShowroomCardSkeleton key={i} />)
            : featured.map((c, i) => <CarCard key={c.id} car={c} index={i} ctaCtx={ctaCtx} compare={compare} dark={false} />)}
        </div>
        <Link to={carsBase} className="icl-all">View all vehicles <ArrowRight size={16} /></Link>
      </div>
    </section>
  );
}
