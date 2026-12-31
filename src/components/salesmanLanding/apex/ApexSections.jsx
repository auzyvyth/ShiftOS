// The Drevo Apex sections on /for-salesmen (owner, 2026-12-28: ready to use, not "coming soon",
// in the Apex dashboard's dark theme; then "just put the moving parts", no switches, few words).
// Four moving pictures, each under one short line: the car going out to the networks (with what
// Apex does on each one listed under it, copy.post.nets), a comment
// turning into a DM and a buyer, post numbers counting up, visits filling in. A line joins them
// and draws with the scroll (apexMotion.jsx). The numbers and charts are the app's OWN components
// fed sample data (apexDemo.js); the chat is drawn here with the words _shared/commentDm.js
// really sends. Words: copy.short.apex (salesmanLandingCopy.js, also read by api/og.js).
// Theme: theme/proSkin.css on `.sp-pro-scope`. Loaded lazily by SalesmanLiteLanding.jsx.
// Reads: public_car_listings (one photo of an example account's car). Writes nothing.
import React, { useEffect, useMemo, useState } from "react";
import { MessageCircle, Send, UserPlus } from "lucide-react";
import { publicClient } from "../../../supabaseClient";
import { withTimeout } from "../../../config/marketplaceConfig";
import { salesmanPricingCards } from "../../../utils/plans";
import { PLAN_CONFIG } from "../../../utils/planConfig";
import SectionBoundary from "../../SectionBoundary";
import NetworkLogo from "../../chat/social/NetworkLogo";
import PostStatsCard from "../../pro/PostStatsCard";
import InfoDot from "../../pro/dashboard/InfoDot";
import ProVisitsChart from "../../pro/dashboard/ProVisitsChart";
import ProPlatformBars from "../../pro/dashboard/ProPlatformBars";
import { CARD_SELLER_ID } from "../LiveDemo";
import { postStats, trafficRows } from "./apexDemo";
import { ApexTrace, FanOut, MOTION_CSS, Seq, useRamp } from "./apexMotion";
import "../../../theme/proSkin.css";

// The photo of the car the sample names (the DM and the post numbers), so picture and words
// match. None on a failed read, or once that car is gone.
function useSamplePhoto() {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let dead = false;
    withTimeout(
      publicClient.from("public_car_listings").select("images")
        .eq("dealer_id", CARD_SELLER_ID).eq("is_model_card", false).eq("status", "available")
        .eq("model", "GR86").limit(1),
      8000,
    ).then(({ data }) => { if (!dead) setPhoto(data?.[0]?.images?.[0] || null); }).catch(() => {});
    return () => { dead = true; };
  }, []);
  return photo;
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

// What Apex does on each network, one column under each logo of the fan-out drawing above it
// (same order and spacing as NETS in apexMotion.jsx).
const NET_NAMES = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok" };
function NetList({ nets }) {
  return (
    <div className="apx-nets apx-rv" style={{ "--d": "1.4s" }}>
      {Object.entries(NET_NAMES).map(([k, name]) => (
        <ul key={k} aria-label={name}>
          {(nets?.[k] || []).map((line) => <li key={line}>{line}</li>)}
        </ul>
      ))}
    </div>
  );
}

export default function ApexSections({ copy, lang, onCta }) {
  const card = salesmanPricingCards(lang, { withPro: true }).find((c) => c.key === "pro");
  const photo = useSamplePhoto();
  const [rows] = useState(() => trafficRows());
  const [stats] = useState(() => postStats());
  const [flow, setFlow] = useState(null); // the wrapper the scroll line is measured in
  const { post, chat } = copy;

  const button = (
    <a className="apx-btn" href={card.href} target="_blank" rel="noopener noreferrer" onClick={onCta}>
      <MessageCircle size={17} /> {card.cta}
    </a>
  );
  const sample = <p className="apx-sample">{copy.sample}</p>;

  return (
    <section className="apx sp-pro-scope" id="apex" aria-label={copy.kicker}>
      <style>{CSS + MOTION_CSS}</style>
      <div className="sll-wrap">
        <div className="apx-flow" ref={setFlow}>
          {flow && <ApexTrace box={flow} />}
          <div className="apx-top" data-chip>
            <p className="apx-kicker">{copy.kicker}</p>
            <h2 className="apx-h2">{copy.title}</h2>
            <p className="apx-price"><b>RM{PLAN_CONFIG.salesman_full.proPrice}</b> {copy.per}</p>
            {button}
          </div>

          <div className="apx-block" data-chip>
            <h3 className="apx-h3">{post.title}</h3>
            <Seq>
              {photo && <img className="apx-photo apx-rv" src={photo} alt="" loading="lazy" />}
              <FanOut />
              <NetList nets={post.nets} />
            </Seq>
            <div className="apx-more"><InfoDot label={post.more} text={post.info} /></div>
          </div>

          <div className="apx-block" data-chip>
            <h3 className="apx-h3">{chat.title}</h3>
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
                <span><b>{chat.lead}</b></span>
                <NetworkLogo platform="instagram" size={18} />
              </div>
            </Seq>
            {sample}
          </div>

          <div className="apx-block" data-chip>
            <h3 className="apx-h3">{copy.stats.title}</h3>
            <Seq>
              {(phase) => <SectionBoundary name="apex-stats" silent><CountingStats stats={stats} phase={phase} /></SectionBoundary>}
            </Seq>
            {sample}
          </div>

          <div className="apx-block apx-wide" data-chip>
            <h3 className="apx-h3">{copy.dash.title}</h3>
            <Seq className="apx-dash">
              <SectionBoundary name="apex-visits" silent><ProVisitsChart rows={rows} /></SectionBoundary>
              <SectionBoundary name="apex-platforms" silent><ProPlatformBars rows={rows} /></SectionBoundary>
            </Seq>
            {sample}
            <div className="apx-end">{button}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

const CSS = `
.apx { background: var(--sp-canvas); color: var(--sp-text); padding: 64px 0; }
.apx-top { max-width: 560px; margin: 0 auto; text-align: center; }
.apx-kicker { margin: 0 0 10px; font-size: 13px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--sp-accent); }
.apx-h2 { margin: 0 0 12px; font-size: clamp(30px, 6vw, 46px); line-height: 1.08; font-weight: 700; letter-spacing: -.02em; color: var(--sp-text); }
.apx-h3 { margin: 0 0 20px; text-align: center; font-size: clamp(21px, 3vw, 26px); line-height: 1.2; font-weight: 600; color: var(--sp-text); }
.apx-price { margin: 0 0 18px; color: var(--sp-sec); font-size: 15px; }
.apx-price b { font-size: 34px; color: var(--sp-text); font-weight: 700; margin-right: 4px; }
.apx-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; padding: 10px 22px; border-radius: 14px; background: var(--sp-accent); color: #fff; font-weight: 600; font-size: 15px; text-align: center; text-decoration: none; }
.apx-btn:hover { background: var(--sp-accent-deep); }
.apx-block { max-width: 520px; margin: 52px auto 0; padding: 24px 16px; border-radius: 22px; background: linear-gradient(135deg, #1b130f 0%, #120d0b 100%); min-width: 0; }
.apx-sample { margin: 12px 0 0; text-align: center; font-size: 12px; color: var(--sp-muted); }
.apx-photo { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 16px; }
.apx-nets { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 8px; }
.apx-nets ul { list-style: none; margin: 0; padding: 0 5px; }
.apx-nets li { padding: 8px 0; border-top: 1px solid rgba(255,255,255,.1); text-align: center; font-size: 12.5px; line-height: 1.35; color: var(--sp-soft); }
.apx-more { display: flex; justify-content: center; margin-top: 12px; }
/* The open "i" text must sit above the next block (each block is its own layer for the line). */
.apx-flow > [data-chip]:has([aria-expanded="true"]) { z-index: 3; }
.apx-chat { display: flex; flex-direction: column; gap: 10px; margin: 0; }
.apx-dmrow { position: relative; display: flex; flex-direction: column; }
.apx-bubble { align-self: flex-start; display: flex; align-items: center; gap: 8px; max-width: 90%; padding: 11px 14px; border-radius: 16px 16px 16px 4px; background: var(--sp-raised); font-size: 14px; }
.apx-reply { color: var(--sp-sec); font-size: 13px; }
.apx-dm { align-self: flex-end; max-width: 88%; padding: 13px 14px; border-radius: 16px 16px 4px 16px; background: #faf8f6; color: #1e1612; }
.apx-dm p { margin: 0 0 10px; font-size: 13.5px; line-height: 1.5; }
.apx-dm span { display: block; text-align: center; padding: 9px; border-radius: 10px; background: var(--sp-accent); color: #fff; font-size: 13px; font-weight: 600; }
.apx-lead { display: flex; align-items: center; gap: 12px; margin-top: 6px; padding: 16px 14px; border-radius: 16px; background: var(--sp-hover); }
.apx-lead > span { flex: 1; min-width: 0; }
.apx-lead b { display: block; font-size: 14px; }
.apx-dash { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.apx-end { margin-top: 20px; text-align: center; }
@media (min-width: 900px) {
  .apx { padding: 90px 0; }
  .apx-block { padding: 34px; margin-top: 76px; }
  .apx-wide { max-width: none; }
  .apx-dash { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
}
`;
