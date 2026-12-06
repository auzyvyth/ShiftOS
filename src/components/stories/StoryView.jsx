// Drevo Stories (STORIES-1): the ONE layout of a story, used by the public page on the dealer's site
// (StoryPage.jsx), the buyer's consent page (StoryConsentPage.jsx) and the dealer's preview (StoryEditor.jsx).
// It draws only what the snapshot holds (built by the database, _story_build): a section with no record
// behind it is not drawn. Never a buyer name, phone, price, loan or plate: the snapshot has none.
// theme "site" = the dealer's own colours (--sf-* variables, storefrontTheme.js; dark when none are set),
// theme "light" = a fixed light page (consent page, dashboard preview).
import { supabase } from "../../supabaseClient";
import { cdnImg } from "../../utils/img";
import { SOURCE_WORDS, carTitle, monthLabel, storyHeadline } from "../../utils/storyRules";

export const storyPhotoUrl = (path, w = 1200) => {
  if (!path) return "";
  const { data } = supabase.storage.from("car-images").getPublicUrl(path);
  return cdnImg(data?.publicUrl || "", w, 74);
};

const GRADE = { good: "Good", fair: "Fair", poor: "Poor" };
const CONDITION = { recon: "Recon", used: "Used", new: "New" };
const GEAR = { auto: "automatic", automatic: "automatic", manual: "manual", cvt: "automatic" };

const THEMES = {
  site: {
    "--st-bg": "var(--sf-bg, #0C0C0E)", "--st-bg2": "var(--sf-bg2, #0F0F11)", "--st-card": "var(--sf-card, #111113)",
    "--st-line": "var(--sf-border, rgba(255,255,255,0.09))", "--st-text": "var(--sf-text, #F0F0F0)",
    "--st-muted": "var(--sf-muted, #9AA0AA)", "--st-ph": "var(--sf-card, #1b1d22)",
  },
  light: {
    "--st-bg": "#F3F5F9", "--st-bg2": "#FFFFFF", "--st-card": "#FFFFFF", "--st-line": "#D5DAE3",
    "--st-text": "#111827", "--st-muted": "#4B5563", "--st-ph": "#e4e8ef",
  },
};

const CSS = `
.sty{background:var(--st-bg);color:var(--st-text);font-family:var(--xd-font-body, Outfit, system-ui, sans-serif);font-size:15px;line-height:1.6}
.sty *{box-sizing:border-box}
.sty-wrap{max-width:1120px;margin:0 auto;padding:0 20px}
.sty-eyebrow{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--st-muted)}
.sty h1{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(36px,7vw,68px);line-height:.95;letter-spacing:.02em;margin:10px 0 0;overflow-wrap:anywhere}
.sty h2{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(26px,3.4vw,38px);line-height:1;letter-spacing:.02em;margin:0 0 6px}
.sty-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--st-line);border:1px solid var(--st-line);border-radius:4px;overflow:hidden;margin:24px 0 0}
.sty-facts div{background:var(--st-card);padding:14px 16px;min-width:0}
.sty-facts b{display:block;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--st-muted);font-weight:700;margin-bottom:2px}
.sty-facts span{font-weight:700;font-size:16px;overflow-wrap:anywhere}
.sty-gal{display:grid;gap:8px;margin-top:24px;grid-template-columns:1fr 1fr}
.sty-gal img{width:100%;height:100%;object-fit:cover;border-radius:4px;background:var(--st-ph);display:block;aspect-ratio:4/3}
.sty-gal img:first-child{grid-column:1/-1;aspect-ratio:16/9}
.sty-blk{padding:40px 0;border-top:1px solid var(--st-line)}
.sty-blk.alt{background:var(--st-bg2)}
.sty-sub{color:var(--st-muted);font-size:14px;margin:0 0 18px;max-width:62ch}
.sty-prose{max-width:62ch;font-size:16px;white-space:pre-line;overflow-wrap:anywhere;margin:0}
.sty-sig{font-size:13px;color:var(--st-muted);margin-top:12px}
.sty-grid{display:grid;gap:10px}
.sty-row{display:flex;justify-content:space-between;align-items:center;gap:12px;background:var(--st-card);border:1px solid var(--st-line);border-radius:4px;padding:12px 14px;min-width:0}
.sty-row>span:first-child{min-width:0;overflow-wrap:anywhere}
.sty-row small,.sty-steps small{color:var(--st-muted);font-size:12px;white-space:nowrap;margin-left:auto}
.sty-g{font-weight:700;font-size:13px;white-space:nowrap}
.sty-steps{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.sty-steps li{display:flex;gap:12px;align-items:baseline;background:var(--st-card);border:1px solid var(--st-line);border-radius:4px;padding:12px 14px}
.sty-n{font-family:'Bebas Neue',sans-serif;font-size:22px;line-height:1;color:var(--st-muted);min-width:22px}
.sty-quote{background:var(--st-card);border:1px solid var(--st-line);border-radius:4px;padding:22px;max-width:62ch}
.sty-quote p{font-size:19px;line-height:1.5;margin:0;font-weight:500;overflow-wrap:anywhere}
.sty-note{font-size:12.5px;color:var(--st-muted);margin-top:16px;max-width:70ch}
.sty-face{position:relative}
@media(min-width:760px){
  .sty-facts{grid-template-columns:repeat(4,minmax(0,1fr))}
  .sty-gal{grid-template-columns:repeat(var(--st-n,2),minmax(0,1fr))}
  .sty-gal img:first-child{aspect-ratio:21/9}
  .sty-gal.many{grid-template-columns:2fr 1fr 1fr}
  .sty-gal.many img:first-child{grid-column:1;grid-row:1/3;aspect-ratio:auto;min-height:340px}
  .sty-grid,.sty-steps{grid-template-columns:1fr 1fr}
}`;

// `after` = what the host page puts at the end (the public page's "browse cars" links).
export default function StoryView({ story, theme = "site", after = null, showFaceTags = false }) {
  if (!story) return null;
  const car = story.car || {};
  const photos = (story.photos || []).slice(0, 12);
  const days = Number(story.days_to_delivery);
  const type = [CONDITION[String(car.condition || "").toLowerCase()], GEAR[String(car.transmission || "").toLowerCase()]].filter(Boolean).join(", ");
  const src = SOURCE_WORDS[story.enquiry?.source] || "";
  const enquiry = [src && src[0].toUpperCase() + src.slice(1), monthLabel(story.enquiry?.month)].filter(Boolean).join(", ");
  const dealerName = story.dealer?.name || "The dealership";
  const facts = [
    ["Car", carTitle(car)],
    type && ["Type", type],
    enquiry && ["Enquiry", enquiry],
    Number.isFinite(days) && days >= 1 && days <= 120 && ["Enquiry to delivery", `${days} day${days === 1 ? "" : "s"}`],
  ].filter(Boolean);
  const insp = story.inspection || [];
  const prep = story.preparation || [];
  const hand = story.handover || [];
  const eyebrow = [story.delivered_month && `Delivered ${monthLabel(story.delivered_month)}`, story.place].filter(Boolean).join(" · ");
  let n = 0;
  const alt = () => (n++ % 2 ? " alt" : "");

  return (
    <div className="sty" style={THEMES[theme] || THEMES.site}>
      <style>{CSS}</style>
      <div className="sty-wrap" style={{ paddingTop: 20, paddingBottom: 40 }}>
        {eyebrow && <div className="sty-eyebrow">{eyebrow}</div>}
        <h1>{storyHeadline(story)}</h1>
        <div className="sty-facts">
          {facts.map(([k, v]) => <div key={k}><b>{k}</b><span>{v}</span></div>)}
        </div>
        {photos.length > 0 && (
          <div className={`sty-gal${photos.length >= 5 ? " many" : ""}`} style={{ "--st-n": Math.max(1, photos.length - 1) }}>
            {photos.map((p, i) => (
              <img key={p.path} src={storyPhotoUrl(p.path, i === 0 ? 1400 : 700)} alt={`${carTitle(car)}, photo ${i + 1}${showFaceTags && p.shows_buyer ? " (shows you)" : ""}`}
                loading={i === 0 ? "eager" : "lazy"} decoding="async"
                style={showFaceTags && p.shows_buyer ? { outline: "3px solid #dc2626", outlineOffset: -3 } : undefined} />
            ))}
          </div>
        )}
      </div>

      {story.text && (
        <section className={`sty-blk${alt()}`}><div className="sty-wrap">
          <h2>Why this car</h2>
          <p className="sty-sub">Written by {dealerName}.</p>
          <p className="sty-prose">{story.text}</p>
          {story.signed_by && <div className="sty-sig">{story.signed_by}</div>}
        </div></section>
      )}

      {insp.length > 0 && (
        <section className={`sty-blk${alt()}`}><div className="sty-wrap">
          <h2>Inspection record</h2>
          <p className="sty-sub">{dealerName}'s own grading before the car was put on sale. Drevo has not inspected this car or checked these grades.</p>
          <div className="sty-grid">
            {insp.map((a) => <div className="sty-row" key={a.key}><span>{a.label}</span><span className="sty-g">{GRADE[a.grade] || a.grade}</span></div>)}
          </div>
        </div></section>
      )}

      {prep.length > 0 && (
        <section className={`sty-blk${alt()}`}><div className="sty-wrap">
          <h2>Preparation</h2>
          <p className="sty-sub">What the workshop did before delivery. Dates only, no costs.</p>
          <div className="sty-grid">
            {prep.map((r, i) => <div className="sty-row" key={i}><span>{r.label}</span><small>{monthLabel(r.month)}</small></div>)}
          </div>
        </div></section>
      )}

      {hand.length > 0 && (
        <section className={`sty-blk${alt()}`}><div className="sty-wrap">
          <h2>Paperwork and handover</h2>
          <p className="sty-sub">The steps {dealerName} ticked off in its handover checklist.</p>
          <ol className="sty-steps">
            {hand.map((s, i) => <li key={s.key}><span className="sty-n">{i + 1}</span><span>{s.label}</span><small>{monthLabel(s.month)}</small></li>)}
          </ol>
        </div></section>
      )}

      <section className={`sty-blk${alt()}`}><div className="sty-wrap">
        {story.quote && (
          <>
            <h2>In the buyer's words</h2>
            <p className="sty-sub">Typed by the buyer on their own link. Shown only because they chose to.</p>
            <div className="sty-quote"><p>{story.quote}</p><div className="sty-sig">Buyer{story.place ? `, ${story.place}` : ""}</div></div>
          </>
        )}
        <p className="sty-note">
          This story was published with the buyer's agreement and can be taken down at any time. The buyer's name, contact
          details, address, price paid and any loan details are never shown. Inspection grades and workshop notes are {dealerName}'s own record.
        </p>
      </div></section>

      {after}
    </div>
  );
}
