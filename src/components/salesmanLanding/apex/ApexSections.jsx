// The Drevo Apex sections on /for-salesmen (owner, 2026-12-28: ready to use, not "coming soon";
// separate sections so a visitor sees the difference; in the Apex dashboard's dark theme).
// Order: what it is + Drive against Apex, auto-post, comment to buyer, post numbers, dashboard.
// The auto-post switches, post numbers and dashboard panels are the app's OWN components fed
// sample data (apexDemo.js); only the comment-to-DM flow is drawn here, with the words
// _shared/commentDm.js really sends. Movement (the scroll line, the car going out to the three
// networks, the chat, bars and chart) is in apexMotion.jsx. Words: copy.short.apex (salesmanLandingCopy.js, also read by
// api/og.js). Theme: theme/proSkin.css on `.sp-pro-scope`. Loaded lazily by SalesmanLiteLanding.jsx.
// Reads: public_car_listings (photos of the example account's cars). Writes nothing.
import React, { useEffect, useMemo, useState } from "react";
import { MessageCircle, Send, UserPlus } from "lucide-react";
import { publicClient } from "../../../supabaseClient";
import { withTimeout } from "../../../config/marketplaceConfig";
import { salesmanPricingCards } from "../../../utils/plans";
import { PLAN_CONFIG } from "../../../utils/planConfig";
import SectionBoundary from "../../SectionBoundary";
import NetworkLogo from "../../chat/social/NetworkLogo";
import AutoPostCard from "../../autopost/AutoPostCard";
import PostStatsCard from "../../pro/PostStatsCard";
import ProVisitsChart from "../../pro/dashboard/ProVisitsChart";
import ProPlatformBars from "../../pro/dashboard/ProPlatformBars";
import ProCarStack from "../../pro/dashboard/ProCarStack";
import { CARD_SELLER_ID } from "../LiveDemo";
import { AUTOPOST, postStats, trafficRows } from "./apexDemo";
import { ApexTrace, FanOut, MOTION_CSS, Seq, Tick, useRamp } from "./apexMotion";
import "../../../theme/proSkin.css";

const noop = () => {};

// The example account's real cars that the sample names (the DM, the post numbers, the car
// stack), so photo and words match. None on a failed read, or once a car is gone.
const SAMPLE_MODELS = ["GR86", "MX-5", "Civic"];

function useExampleCars() {
  const [cars, setCars] = useState([]);
  useEffect(() => {
    let dead = false;
    withTimeout(
      publicClient.from("public_car_listings").select("id,year,brand,model,variant,images")
        .eq("dealer_id", CARD_SELLER_ID).eq("is_model_card", false).eq("status", "available")
        .in("model", SAMPLE_MODELS),
      8000,
    ).then(({ data }) => {
      if (dead || !Array.isArray(data)) return;
      setCars(SAMPLE_MODELS.map((m) => data.find((c) => c.model === m && c.images?.[0])).filter(Boolean));
    }).catch(noop);
    return () => { dead = true; };
  }, []);
  return cars;
}

const scaled = (stats, k) => {
  const x = (o) => ({ ...o, views: Math.round(o.views * k), likes: Math.round(o.likes * k) });
  const nets = (n) => Object.fromEntries(Object.entries(n).map(([key, v]) => [key, x(v)]));
  return { ...stats, totals: nets(stats.totals), posts: stats.posts.map((p) => ({ ...x(p), nets: nets(p.nets) })) };
};

// The app's post-numbers card, counting up as it comes into view.
function CountingStats({ stats, phase }) {
  const k = useRamp(phase);
  const demo = useMemo(() => scaled(stats, k), [stats, k]);
  return <PostStatsCard demo={demo} isMobile />;
}

export default function ApexSections({ copy, lang, onCta }) {
  const card = salesmanPricingCards(lang, { withPro: true }).find((c) => c.key === "pro");
  const cars = useExampleCars();
  const [rows] = useState(() => trafficRows());
  const [stats] = useState(() => postStats());
  const [flow, setFlow] = useState(null); // the wrapper the scroll line is measured in
  const stack = cars.map((car, i) => ({ car, views: [412, 286, 174][i], taps: [19, 11, 6][i] }));
  const photo = cars.find((c) => c.model === SAMPLE_MODELS[0])?.images[0];
  const { compare, post, chat, dash } = copy;

  const button = (
    <a className="apx-btn" href={card.href} target="_blank" rel="noopener noreferrer" onClick={onCta}>
      <MessageCircle size={17} /> {card.cta}
    </a>
  );
  const head = (part) => (
    <>
      <p className="apx-kicker">{part.kicker}</p>
      <h3 className="apx-h3">{part.title}</h3>
      {part.line && <p className="apx-line">{part.line}</p>}
    </>
  );

  return (
    <section className="apx sp-pro-scope" id="apex" aria-label={copy.kicker}>
      <style>{CSS + MOTION_CSS}</style>
      <div className="sll-wrap">
        <div className="apx-flow" ref={setFlow}>
        {flow && <ApexTrace box={flow} />}
        <div className="apx-top" data-chip>
          <p className="apx-kicker">{copy.kicker}</p>
          <h2 className="apx-h2">{copy.title}</h2>
          <p className="apx-line">{copy.line}</p>
          <p className="apx-price"><b>RM{PLAN_CONFIG.salesman_full.proPrice}</b> {copy.per}</p>
          <p className="apx-small">{copy.accounts}</p>
          {button}
        </div>

        <Seq className="apx-block apx-cmp" data-chip>
          <h3 className="apx-h3">{compare.title}</h3>
          <table>
            <thead>
              <tr><th scope="col">{compare.task}</th><th scope="col">Drive</th><th scope="col">Apex</th></tr>
            </thead>
            <tbody>
              {compare.rows.map(([task, drive, apex], i) => (
                <tr key={task} className="apx-rv" style={{ "--d": `${i * 0.16}s` }}>
                  <th scope="row">{task}</th><td>{drive}</td>
                  <td><span className="apx-yes" style={{ "--d": `${0.25 + i * 0.16}s` }}><Tick />{apex}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Seq>

        <div className="apx-block apx-two" data-chip>
          <div>
            {head(post)}
            <ul className="apx-list">{post.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
          <figure className="apx-shot" aria-label={copy.sample}>
            <Seq>
              {photo && <img className="apx-photo apx-rv" src={photo} alt="" loading="lazy" />}
              <FanOut />
            </Seq>
            <SectionBoundary name="apex-autopost" silent>
              <div inert="" aria-hidden="true"><AutoPostCard accounts={AUTOPOST.accounts} demo={AUTOPOST.demo} /></div>
            </SectionBoundary>
            <figcaption>{copy.sample}</figcaption>
          </figure>
        </div>

        <div className="apx-block apx-two is-flip" data-chip>
          <div>{head(chat)}</div>
          <Seq as="figure" className="apx-chat" aria-label={copy.sample}>
            <div className="apx-bubble apx-rv" style={{ "--d": ".15s" }}><NetworkLogo platform="instagram" size={16} /> {chat.comment}</div>
            <svg className="apx-link" width="140" height="30" viewBox="0 0 140 30" aria-hidden="true"><path style={{ "--d": ".55s" }} pathLength="1" d="M4 0 C4 26 136 4 136 29" /></svg>
            <div className="apx-dmrow">
              <span className="apx-typing" style={{ "--d": ".8s" }} aria-hidden="true"><i /><i /><i /></span>
              <div className="apx-dm apx-rv" style={{ "--d": "1.6s" }}>
                <p>{chat.dm}</p>
                <span className="apx-press" style={{ "--d": "2.5s" }}>{chat.button}</span>
              </div>
            </div>
            <div className="apx-bubble apx-reply apx-rv" style={{ "--d": "2.8s" }}><Send size={14} /> {chat.reply}</div>
            <svg className="apx-link" width="24" height="30" viewBox="0 0 24 30" aria-hidden="true"><path style={{ "--d": "3.1s" }} pathLength="1" d="M12 0 V27 M6 21 L12 28 L18 21" /></svg>
            <div className="apx-lead apx-rv apx-ring" style={{ "--d": "3.5s" }}>
              <UserPlus size={18} />
              <span><b>{chat.lead}</b><small>{chat.leadLine}</small></span>
              <NetworkLogo platform="instagram" size={18} />
            </div>
            <figcaption>{copy.sample}</figcaption>
          </Seq>
        </div>

        <div className="apx-block apx-two" data-chip>
          <div>{head(copy.stats)}</div>
          <Seq as="figure" className="apx-shot" aria-label={copy.sample}>
            {(phase) => (
              <>
                <SectionBoundary name="apex-stats" silent><CountingStats stats={stats} phase={phase} /></SectionBoundary>
                <figcaption>{copy.sample}</figcaption>
              </>
            )}
          </Seq>
        </div>

        <div className="apx-block" data-chip>
          {head(dash)}
          <Seq className={`apx-dash${stack.length ? " has-cars" : ""}`}>
            <SectionBoundary name="apex-visits" silent><ProVisitsChart rows={rows} /></SectionBoundary>
            <SectionBoundary name="apex-platforms" silent><ProPlatformBars rows={rows} /></SectionBoundary>
            {stack.length > 0 && (
              <SectionBoundary name="apex-cars" silent>
                <div className="apx-stack"><ProCarStack cars={stack} onShare={noop} onAnalytics={noop} onAdd={noop} /></div>
              </SectionBoundary>
            )}
          </Seq>
          <p className="apx-sample">{copy.sample}</p>
          <div className="apx-end">{button}</div>
        </div>
        </div>
      </div>
    </section>
  );
}

const CSS = `
.apx { background: var(--sp-canvas); color: var(--sp-text); padding: 64px 0; }
.apx-top { max-width: 640px; margin: 0 auto; text-align: center; }
.apx-kicker { margin: 0 0 10px; font-size: 13px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--sp-accent); }
.apx-h2 { margin: 0 0 12px; font-size: clamp(30px, 6vw, 46px); line-height: 1.08; font-weight: 700; letter-spacing: -.02em; color: var(--sp-text); }
.apx-h3 { margin: 0 0 10px; font-size: clamp(22px, 3.4vw, 28px); line-height: 1.18; font-weight: 600; color: var(--sp-text); }
.apx-line { margin: 0; font-size: 15.5px; line-height: 1.55; color: var(--sp-sec); }
.apx-price { margin: 20px 0 2px; color: var(--sp-sec); font-size: 15px; }
.apx-price b { font-size: 34px; color: var(--sp-text); font-weight: 700; margin-right: 4px; }
.apx-small { margin: 0 0 18px; font-size: 13px; color: var(--sp-muted); }
.apx-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; padding: 10px 22px; border-radius: 14px; background: var(--sp-accent); color: #fff; font-weight: 600; font-size: 15px; text-align: center; text-decoration: none; }
.apx-btn:hover { background: var(--sp-accent-deep); }
.apx-block { margin-top: 52px; padding: 20px 16px; border-radius: 22px; background: linear-gradient(135deg, #1b130f 0%, #120d0b 100%); min-width: 0; }
.apx-two { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; }
.apx-list { margin: 16px 0 0; padding: 0 0 0 18px; list-style: disc; display: grid; gap: 9px; font-size: 14.5px; line-height: 1.5; color: var(--sp-soft); }
.apx-list li::marker { color: var(--sp-accent); }
.apx-shot, .apx-chat { margin: 0 auto; width: 100%; max-width: 440px; min-width: 0; }
.apx-shot figcaption, .apx-chat figcaption, .apx-sample { margin: 10px 0 0; text-align: center; font-size: 12px; color: var(--sp-muted); }
.apx-photo { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 16px; }
.apx-shot .apx-fan { margin-bottom: 16px; }
.apx-chat { display: flex; flex-direction: column; gap: 10px; }
.apx-dmrow { position: relative; display: flex; flex-direction: column; }
.apx-yes { display: flex; align-items: flex-start; gap: 6px; }
.apx-bubble { align-self: flex-start; display: flex; align-items: center; gap: 8px; max-width: 90%; padding: 11px 14px; border-radius: 16px 16px 16px 4px; background: var(--sp-raised); font-size: 14px; }
.apx-reply { color: var(--sp-sec); font-size: 13px; }
.apx-dm { align-self: flex-end; max-width: 88%; padding: 13px 14px; border-radius: 16px 16px 4px 16px; background: #faf8f6; color: #1e1612; }
.apx-dm p { margin: 0 0 10px; font-size: 13.5px; line-height: 1.5; }
.apx-dm span { display: block; text-align: center; padding: 9px; border-radius: 10px; background: var(--sp-accent); color: #fff; font-size: 13px; font-weight: 600; }
.apx-lead { display: flex; align-items: center; gap: 12px; margin-top: 6px; padding: 14px; border-radius: 16px; background: var(--sp-hover); }
.apx-lead > span { flex: 1; min-width: 0; }
.apx-lead b { display: block; font-size: 14px; }
.apx-lead small { display: block; font-size: 12.5px; color: var(--sp-sec); }
.apx-cmp table { width: 100%; border-collapse: collapse; margin-top: 6px; table-layout: fixed; }
.apx-cmp th, .apx-cmp td { padding: 12px 6px; text-align: left; vertical-align: top; font-size: 13px; line-height: 1.4; border-top: 1px solid rgba(255,255,255,.08); }
.apx-cmp thead th { border-top: 0; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--sp-muted); }
.apx-cmp thead th:last-child { color: var(--sp-accent); }
.apx-cmp tbody th { width: 40%; font-weight: 500; color: var(--sp-soft); }
.apx-cmp td { color: var(--sp-muted); }
.apx-cmp td:last-child { color: var(--sp-text); font-weight: 600; }
.apx-dash { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; margin-top: 20px; }
.apx-stack { background: linear-gradient(180deg, #965228 0%, #5c3019 30%, #1e140f 58%, #110c0a 100%); border-radius: 22px; padding: 18px; color: var(--sp-text); }
.apx-end { margin-top: 20px; text-align: center; }
@media (min-width: 900px) {
  .apx { padding: 90px 0; }
  .apx-block { padding: 34px; margin-top: 76px; }
  .apx-two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 40px; align-items: center; }
  .apx-two.is-flip > :first-child { order: 2; }
  .apx-cmp th, .apx-cmp td { font-size: 15px; padding: 14px 10px; }
  .apx-dash { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
  .apx-dash.has-cars > :first-child { grid-column: 1 / -1; }
}
`;
