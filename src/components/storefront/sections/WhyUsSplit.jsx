// Why us, version B "Cards and photo" (STOREFRONT-2; restyled 2026-12-05 to the owner's primary
// dealer look): a light band, the dealer's heading and their reasons as small cards on the left,
// their second Banner slide photo on the right, fading into the band. No second slide = no photo,
// the cards take the full width. Only what the dealer wrote (storefrontWhy); hidden when blank,
// the same rule as version A. The icon is picked from the reason's own words, else a tick.
// The band is light on both themes (a fixed band, like the Collection above it).
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, HandCoins, Headset, MapPin, RefreshCw, ShieldCheck, Tag, Wrench, Search, Car } from "lucide-react";
import { storefrontWhy } from "../../../utils/storefrontCopy";
import { cdnImg } from "../../../utils/img";
import { loadHeroSlides, secondSlidePhoto } from "../heroSlides";
import { accentOf } from "./shared";

const ICONS = [
  [/financ|loan|instal|bank/i, HandCoins], [/price|pricing|cost|fee|deal/i, Tag], [/support|service|help|advice/i, Headset],
  [/locat|showroom|visit|branch/i, MapPin], [/after|care|warrant|maintain|repair/i, Wrench], [/trade/i, RefreshCw],
  [/inspect|check|verif|history|condition/i, Search], [/safe|trust|protect|secure|honest/i, ShieldCheck], [/car|stock|choice|select/i, Car],
];
export const iconFor = (text) => ICONS.find(([re]) => re.test(text || ""))?.[1] || CheckCircle2;

// "More than just a car. A trusted journey." -> ["More than just a car.", "A trusted journey."]
export const splitSentences = (title) => {
  const m = /^(.+?[.!?])\s+(\S.*)$/.exec(String(title || "").trim());
  return m ? [m[1], m[2]] : [String(title || "").trim(), ""];
};

// Short reasons sit as small centred cards, three across (two on a phone). Once any reason runs
// long (owner, 2026-12-05: a 60-word paragraph in a phone half-column "looks goofy"), the cards
// become rows like How it works: one per row, icon on the left, text left-aligned. One rule, words
// counted, so the dealer's own text picks the shape and nobody has to set it.
export const WHY_LONG_WORDS = 16;
const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;
export const whyIsLong = (items) => (items || []).some((b) => words(b?.desc) > WHY_LONG_WORDS || words(b?.title) > 5);

export default function WhyUsSplit({ tenant, siteName }) {
  const why = storefrontWhy(tenant?.storefront_why, tenant?.site_name || tenant?.dealership);
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let live = true;
    loadHeroSlides(tenant?.id).then((r) => { if (live) setPhoto(secondSlidePhoto(r)); }).catch(() => {});
    return () => { live = false; };
  }, [tenant?.id]);
  if (!why?.items?.length) return null;
  const [one, two] = splitSentences(why.title);
  const long = whyIsLong(why.items);

  return (
    <section className={`wyc${photo ? " has-photo" : ""}${long ? " is-long" : ""}`} style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .wyc { position: relative; overflow: hidden; background: var(--sf-bg2, #F4F2F0); color: var(--sf-text, #14151A); }
        .wyc-photo { position: absolute; top: 0; right: 0; bottom: 0; width: 52%; }
        .wyc-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .wyc-photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, var(--sf-bg2, #F4F2F0) 0%, transparent 30%); }
        .wyc-in { position: relative; max-width: 1280px; margin: 0 auto; padding: 72px 20px; }
        .wyc.has-photo .wyc-copy { max-width: 46%; }
        .wyc-eyebrow { display: inline-flex; align-items: center; gap: 14px; margin: 0 0 12px; font-size: 12px; font-weight: 700;
          letter-spacing: 0.22em; text-transform: uppercase; color: var(--sf-accent-text, color-mix(in srgb, var(--sf-accent) 72%, #000)); }
        .wyc-eyebrow::before, .wyc-eyebrow::after { content: ""; width: 44px; height: 2px; background: var(--sf-accent); }
        .wyc-title { font-family: var(--sf-font-head, 'Outfit', sans-serif); font-weight: var(--sf-head-weight, 800); text-transform: var(--sf-head-case, none);
          font-size: calc(clamp(1.9rem, 3.8vw, 3rem) * var(--sf-head-scale, 1)); letter-spacing: var(--sf-head-track, -0.025em); line-height: 1.1; margin: 0 0 28px; }
        .wyc-title span { display: block; color: var(--sf-accent-text, color-mix(in srgb, var(--sf-accent) 72%, #000)); }
        .wyc-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 0 0 28px; }
        .wyc-card { background: var(--sf-card, #fff); border: 1px solid var(--sf-border, #E6E3DF); border-radius: 10px; padding: 18px 14px; text-align: center; }
        .wyc-ico { color: var(--sf-accent-text, color-mix(in srgb, var(--sf-accent) 80%, #000)); margin: 0 auto 10px; display: block; }
        .wyc-t { font-size: 15px; font-weight: 700; margin: 0 0 4px; overflow-wrap: anywhere; }
        .wyc-d { font-size: 13px; line-height: 1.45; color: var(--sf-muted, #5F6470); margin: 0; overflow-wrap: anywhere; }
        .wyc-btn { display: inline-flex; align-items: center; gap: 8px; padding: 13px 26px; border-radius: 999px; text-decoration: none;
          background: var(--sf-accent); color: var(--sf-on-accent, #fff); font-weight: 700; font-size: 15px; }
        .wyc-btn:focus-visible { outline: 2px solid #14151A; outline-offset: 2px; }
        /* Long reasons: one row each, icon left (two across only on a wide page with no photo). */
        .wyc.is-long .wyc-grid { grid-template-columns: 1fr; gap: 12px; }
        .wyc.is-long:not(.has-photo) .wyc-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .wyc.is-long .wyc-card { display: grid; grid-template-columns: auto 1fr; column-gap: 16px; text-align: left; padding: 20px; }
        .wyc.is-long .wyc-ico { grid-row: span 2; margin: 2px 0 0; }
        .wyc.is-long .wyc-t { margin: 0 0 6px; }
        .wyc.is-long .wyc-d { font-size: 14px; line-height: 1.6; }
        @media (max-width: 900px) {
          .wyc.is-long:not(.has-photo) .wyc-grid { grid-template-columns: 1fr; }
          .wyc-photo { position: relative; width: 100%; height: 240px; }
          .wyc-photo::after { background: linear-gradient(180deg, transparent 60%, var(--sf-bg2, #F4F2F0) 100%); }
          .wyc.has-photo .wyc-copy { max-width: none; }
          .wyc-in { padding: 40px 20px 56px; }
        }
        @media (max-width: 560px) { .wyc:not(.is-long) .wyc-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .wyc.is-long .wyc-card { padding: 16px; column-gap: 14px; } .wyc-eyebrow::before, .wyc-eyebrow::after { width: 24px; } }
      `}</style>
      {photo && <div className="wyc-photo"><img src={cdnImg(photo, 1200, 70)} alt="" loading="lazy" /></div>}
      <div className="wyc-in">
        <div className="wyc-copy">
          <p className="wyc-eyebrow">Why {siteName}</p>
          <h2 className="wyc-title">{one}{two && <span>{two}</span>}</h2>
          <div className="wyc-grid">
            {why.items.map((b, i) => {
              const Icon = iconFor(`${b.title} ${b.desc || ""}`);
              return (
                <div key={i} className="wyc-card">
                  <Icon className="wyc-ico" size={26} strokeWidth={1.75} aria-hidden />
                  <h3 className="wyc-t">{b.title}</h3>
                  {b.desc && <p className="wyc-d">{b.desc}</p>}
                </div>
              );
            })}
          </div>
          <a href="#contact" className="wyc-btn">Get in touch <ArrowRight size={16} /></a>
        </div>
      </div>
    </section>
  );
}
