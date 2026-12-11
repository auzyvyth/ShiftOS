import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import { cdnImg } from "../../utils/img";

// /for-salesmen motion (owner, 2026-12-11): short "reels" of the real app screens,
// redrawn in markup (Live Budget, the Premium pipeline, the loan poster) plus the
// hero's "scattered tools -> one app" hook. Mocked up first on the canvas
// https://claude.ai/artifact/S7u1xBRsJt4jeEQvRrJ6Pj.
// Rules:
//  - Each plays ONCE when it is on screen (DESIGN.md: no looping decoration), with a
//    small "Main semula" button to replay.
//  - Nothing is hidden for good: before it runs the stage shows its start, and
//    with reduced motion (or no IntersectionObserver) it shows the END state.
//  - Every number is the app's own: Budget = 35% of take-home (liveMaths), the
//    monthlies are what the demo cars show; the poster matches renderLoanPoster.
//  - Words come from `copy` (landingCopy(lang).reels); nothing here is in one language.

// The platform's own new-car model photos (console > New car prices). If one is
// replaced the old file stays in storage; if it ever 404s the box shows grey.
const STORE = "https://lemdkdizdlcirhbzqlos.supabase.co/storage/v1/object/public/car-images/d34d145d-ccd1-4a07-b14b-43db42a20a56/new-car-models/";
const PHOTO = {
  s70: STORE + "1794309532576-v7p7m6oayj.jpg",
  alza: STORE + "1795793137556-q9qea4mnjxt.webp",
  myvi: STORE + "1795792523226-t2xw12v4zqh-fit.webp",
};
const img = (k, w = 320) => cdnImg(PHOTO[k], w, 70);

// pre = waiting to be seen (start state), run = playing, still = end state, no motion.
function useReel() {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const [phase, setPhase] = useState(reduce ? "still" : "pre");
  const [take, setTake] = useState(0);
  useEffect(() => {
    if (reduce) { setPhase("still"); return undefined; }
    if (phase !== "pre") return undefined;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setPhase("still"); return undefined; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setPhase("run"); io.disconnect(); }
    }, { threshold: 0.45 });
    io.observe(el);
    return () => io.disconnect();
  }, [reduce, phase]);
  const replay = () => { setTake((n) => n + 1); setPhase("run"); };
  return { ref, phase, take, replay, canReplay: !reduce };
}

const d = (s) => ({ "--d": `${s}s` });

function Device({ bg, children, className = "" }) {
  return (
    <div className={`rl-dev ${className}`}>
      <div className="rl-scr" style={{ background: bg }}>
        <span className="rl-isl" />
        {children}
      </div>
    </div>
  );
}

function Replay({ r, label }) {
  if (!r.canReplay) return null;
  return (
    <button type="button" className="rl-replay" onClick={r.replay}>
      <RotateCcw size={13} /> {label}
    </button>
  );
}

// ─── Hero: four tools float, fly into the phone, the phone answers ───────────
export function HeroReel({ copy: c }) {
  const r = useReel();
  // The stage is drawn at 560x480 and scaled to the column it sits in.
  const boxRef = useRef(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const fit = () => setScale(Math.min(1.1, el.clientWidth / 560));
    fit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cards = [
    { k: "chat", x: 0, y: 34, w: 220, dx: 168, dy: 200, rot: -5 },
    { k: "sheet", x: 336, y: 18, w: 214, dx: -160, dy: 206, rot: 4 },
    { k: "calc", x: 8, y: 300, w: 196, dx: 176, dy: -40, rot: 6 },
    { k: "note", x: 362, y: 318, w: 186, dx: -172, dy: -60, rot: -4 },
  ];
  return (
    <div className="rl-hero-box" ref={boxRef}>
      <style>{REEL_CSS}</style>
      <div className="rl-hero-fit" ref={r.ref} style={{ height: 480 * scale }} aria-hidden="true">
      <div key={r.take} className={`rl rl-hero ${r.phase}`} style={{ transform: `scale(${scale})` }}>
        <div className="rl-hero-dev">
          <Device bg="#08090c" className="hs-glow">
            <div className="hs-screen">
              <div className="hs-top"><b>Drevo</b><span>{c.hero.today}</span></div>
              <div className="hs-mess"><i /><i /><i /></div>
              <div className="hs-card1 rv" style={d(1.85)}>
                <small>{c.hero.liveLabel}</small>
                <p className="hs-big"><span>RM</span>1,057<em>{c.perMonth}</em></p>
                <small className="hs-sub">{c.hero.liveSub}</small>
              </div>
              <div className="hs-row rv" style={d(2.15)}>
                <span className="hs-av">A</span>
                <span className="hs-who"><b>Aiman</b><small>Perodua Myvi</small></span>
                <span className="hs-red">{c.hero.replyToday}</span>
              </div>
              <div className="hs-chat rv" style={d(2.45)}>
                <p>“{c.hero.question}”</p>
                <small>{c.hero.answered}</small>
              </div>
              <div className="hs-row rv" style={d(2.75)}>
                <span className="hs-av hs-cal">{c.hero.bookDay}</span>
                <span className="hs-who"><b>{c.hero.bookTitle}</b><small>{c.hero.bookSub}</small></span>
                <span className="hs-ok">{c.hero.bookOk}</span>
              </div>
            </div>
          </Device>
        </div>
        {cards.map((k) => (
          <div key={k.k} className={`hs-tool hs-${k.k}`}
            style={{ left: k.x, top: k.y, width: k.w, "--dx": `${k.dx}px`, "--dy": `${k.dy}px`, "--r": `${k.rot}deg` }}>
            {k.k === "chat" && (<><p className="hs-tl"><ChatIc />{c.hero.chatLabel}</p><p className="hs-bub">{c.hero.question}</p></>)}
            {k.k === "sheet" && (<><p className="hs-tl"><GridIc />{c.hero.sheetLabel}</p>
              <div className="hs-grid"><span>Aiman</span><span>Myvi</span><span>?</span><span>Siti</span><span>Saga</span><span>?</span></div></>)}
            {k.k === "calc" && (<><p className="hs-tl"><CalcIc />{c.hero.calcLabel}</p><p className="hs-sum">80,800 − 8,080 = ?</p></>)}
            {k.k === "note" && (<><p className="hs-tl hs-tl-note">{c.hero.noteLabel}</p><p className="hs-note">{c.hero.noteText}</p></>)}
          </div>
        ))}
      </div>
      </div>
      <div className="rl-hero-foot">
        <span>{c.hero.caption}</span>
        <Replay r={r} label={c.replay} />
      </div>
    </div>
  );
}

const ChatIc = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>);
const GridIc = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18" /></svg>);
const CalcIc = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8" /></svg>);

// ─── Feature reel frame: kicker, title, line, the stage, a note ──────────────
function ReelBlock({ item, flip, children, r, replayLabel }) {
  return (
    <article className={`rl-block${flip ? " rl-flip" : ""}`}>
      <div className="rl-copy">
        <p className="sll-kicker">{item.kicker}</p>
        <h3 className="rl-h">{item.title}</h3>
        <p className="rl-line">{item.line}</p>
      </div>
      <figure className="rl-fig" ref={r.ref} aria-label={item.aria}>
        <div className="rl-stage">{children}</div>
        <figcaption className="rl-foot"><span>{item.note}</span><Replay r={r} label={replayLabel} /></figcaption>
      </figure>
    </article>
  );
}

function BudgetRow({ n, photo, name, pct, price, monthly, chips, delay, ring, c }) {
  return (
    <div className={`lb-row rv${ring ? " lb-ring" : ""}`} style={d(delay)}>
      <div className="lb-main">
        <span className="lb-ph"><img src={img(photo)} alt="" loading="lazy" decoding="async" /><b>#{n}</b></span>
        <span className="lb-info">
          <b>{name}</b>
          <em>{c.commit.replace("{p}", pct)}</em>
          <span className="lb-money"><small>{price}</small><strong>{monthly}<small>{c.perMonth}</small></strong></span>
        </span>
      </div>
      <div className="lb-chips">{chips.map(([t, on]) => <span key={t} className={on ? "on" : ""}>{t}</span>)}</div>
    </div>
  );
}

export function LiveReel({ copy: c, item }) {
  const r = useReel();
  return (
    <ReelBlock item={item} r={r} replayLabel={c.replay}>
      <div key={r.take} className={`rl rl-phone ${r.phase}`}>
        <span className="rl-floor" />
        <div className="rl-dev-box">
          <Device bg="#eeedea">
            <div className="lb-bar">
              <span className="lb-tabs"><span>{c.live.tabCars}</span><span className="on">{c.live.tabBudget}</span><span>{c.live.tabDocs}</span></span>
              <span className="lb-sq">BM</span>
            </div>
            <div className="lb-card">
              <p className="lb-title">{c.live.title}</p>
              <p className="lb-pill">{c.live.comment}</p>
              <div className="lb-tog"><span>{c.live.monthly}</span><span className="on">{c.live.pay}</span></div>
              <div className="lb-inputs">
                <span className="lb-in"><small>RM</small><b className="lb-typ">3500</b><i className="lb-caret" /></span>
                <span className="lb-com"><small>{c.live.commitments}</small><b><small>RM</small> 0</b></span>
              </div>
              <p className="lb-rule rv" style={d(1.6)}>RM 3,500 × 35% = <mark>{c.live.upTo}</mark></p>
              <p className="lb-set">{c.live.settings}<span>{c.live.change}</span></p>
              <p className="lb-head rv" style={d(2)}><span><i />{c.live.fits}</span><b>1/2 ›</b></p>
              <BudgetRow c={c} n={1} photo="s70" name="2026 Proton S70 RS" pct={33} price="RM 80,800" monthly="RM 1,171" chips={[["Premium", 1], ["Sportline", 0]]} delay={2.05} ring />
              <BudgetRow c={c} n={2} photo="alza" name="2026 Perodua Alza" pct={31} price="RM 75,500" monthly="RM 1,094" chips={[["X", 0], ["H", 0], ["AV", 1]]} delay={2.35} />
              <BudgetRow c={c} n={3} photo="myvi" name="2026 Perodua Myvi" pct={25} price="RM 59,900" monthly="RM 869" chips={[["1.3 G", 0], ["1.5 X", 0], ["1.5 AV", 1]]} delay={2.65} />
            </div>
          </Device>
        </div>
        <div className="lb-comment rv" style={d(0.25)}>
          <span className="lb-avatar" />
          <span><b>farid_92</b>{c.live.viewer}</span>
        </div>
      </div>
    </ReelBlock>
  );
}

function LeadCard({ ini, name, car, price, line, delay, children }) {
  return (
    <div className="ld-card rv" style={d(delay)}>
      <div className="ld-top">
        <span className="ld-av">{ini}</span>
        <span className="ld-who"><b>{name}</b><small>{car}</small></span>
        <span className="ld-price"><small>{line.cold}</small><b>{price}</b></span>
      </div>
      <div className="ld-bar"><i /><i /></div>
      {children || <p className="ld-alert">{line.text}</p>}
      <div className="ld-acts">
        <span className="ld-key">→ {line.contacted}</span>
        <span className="ld-ic"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c3c7cf" strokeWidth="2"><path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></span>
        <span className="ld-chat">Chat<i>1</i></span>
        <span className="ld-more">···</span>
      </div>
    </div>
  );
}

export function LeadsReel({ copy: c, item }) {
  const r = useReel();
  const L = c.leads;
  const line = (text) => ({ text, cold: L.cold, contacted: L.contacted });
  return (
    <ReelBlock item={item} flip r={r} replayLabel={c.replay}>
      <div key={r.take} className={`rl rl-phone ${r.phase}`}>
        <span className="rl-floor" />
        <div className="rl-dev-box">
          <Device bg="#08090c">
            <div className="ld-screen">
              <p className="ld-hd"><b>{L.title}</b><span className="ld-key">{L.add}</span></p>
              <p className="ld-search">{L.search}</p>
              <p className="ld-chips">
                <span className="on"><i style={{ color: "#60a5fa" }}>●</i> {L.stageNew} 3</span>
                <span><i style={{ color: "#f59e0b" }}>●</i> {L.stageContacted} <em className="swap"><b className="was">2</b><b className="now">3</b></em></span>
                <span><i style={{ color: "#a78bfa" }}>●</i> {L.stageViewing}</span>
              </p>
              <LeadCard ini="AH" name="Aiman Hakim" car="2023 Proton X50" price="RM 109,800" line={line(L.waiting.replace("{n}", 1))} delay={0.2} />
              <LeadCard ini="NI" name="Nurul Izzati" car="2022 Perodua Myvi" price="RM 52,800" line={line(L.waiting.replace("{n}", 3))} delay={0.5} />
              <LeadCard ini="SN" name="Siti Nora" car="2021 Proton Saga" price="RM 38,900" line={line("")} delay={0.8}>
                <p className="ld-alert ld-hot swap">
                  <span className="was">{L.waiting.replace("{n}", 8)}</span>
                  <span className="now">{L.doneToday}</span>
                </p>
              </LeadCard>
            </div>
            <span className="ld-dim" />
            <div className="ld-sheet">
              <i className="ld-grab" />
              <b className="ld-sh-t">{L.sheetTitle}</b>
              <small>{L.ready}</small>
              <p>{L.draft}</p>
              <span className="ld-send">{L.send}</span>
              <em>{L.edit}</em>
            </div>
          </Device>
        </div>
      </div>
    </ReelBlock>
  );
}

export function PosterReel({ copy: c, item }) {
  const r = useReel();
  const P = c.poster;
  const yrs = [[9, "RM 891", 1], [7, "RM 1,080", 0], [5, "RM 1,422", 0]];
  return (
    <ReelBlock item={item} r={r} replayLabel={c.replay}>
      <div key={r.take} className={`rl rl-poster ${r.phase}`}>
        <span className="rl-floor" style={{ left: "50%", top: 418, width: 220, marginLeft: -110 }} />
        <div className="pp-card">
          <div className="pp-photo rv" style={d(0.2)}>
            <img src={img("s70", 600)} alt="" loading="lazy" decoding="async" />
            <span className="pp-tag">{P.tag}</span>
            <span className="pp-name"><b>PROTON S70 RS</b><small>{P.year}</small></span>
          </div>
          <div className="pp-body">
            <div className="rv" style={d(0.6)}>
              <small className="pp-k">{P.price}</small>
              <b className="pp-big">RM 80,800</b>
              <small className="pp-sub">{P.working}</small>
            </div>
            {yrs.map(([y, m, hl], i) => (
              <p key={y} className={`pp-yr rv${hl ? " hl" : ""}`} style={d(1 + i * 0.25)}>
                <span>{y} {P.years}</span><b>{m} <small>/{P.perMonth}</small></b>
              </p>
            ))}
            <div className="pp-seller rv" style={d(1.85)}>
              <span className="pp-av">A</span>
              <span className="pp-who"><b>Ahmad</b><small>{P.role}</small></span>
              <span className="pp-call"><small>{P.contact}</small>01X-XXX XXXX</span>
            </div>
            <small className="pp-fine rv" style={d(1.85)}>drevo.my/s/ahmad · {P.fine}</small>
          </div>
        </div>
        <span className="pp-dl rv" style={d(2.2)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v12M6 10l6 6 6-6M5 20h14" /></svg>
          {P.download}
        </span>
        <span className="pp-toast rv" style={d(3)}><b>✓</b> {P.saved}</span>
      </div>
    </ReelBlock>
  );
}

export function FeatureReels({ copy }) {
  return (
    <div className="rl-list">
      <LiveReel copy={copy} item={copy.items.live} />
      <LeadsReel copy={copy} item={copy.items.leads} />
      <PosterReel copy={copy} item={copy.items.poster} />
    </div>
  );
}

// One stylesheet for the hero and the feature reels; HeroReel renders it (it is always on the page).
export const REEL_CSS = `
  .rl { position: relative; }
  .rl .rv { animation: none; }
  .rl.pre .rv { opacity: 0; }
  .rl.run .rv { animation: rl-in .5s cubic-bezier(.2,.8,.2,1) var(--d, 0s) both; }
  @keyframes rl-in { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: none; } }
  @keyframes rl-out { to { opacity: 0; } }
  @keyframes rl-fade { from { opacity: 0; } to { opacity: 1; } }

  .rl-dev { position: relative; border-radius: 56px; padding: 11px; background: linear-gradient(145deg,#4a4d55,#16171b 38%,#0c0d10 62%,#2b2d33);
    box-shadow: inset 0 0 0 1px rgba(255,255,255,.18), inset 0 0 0 4px #08090b, 0 70px 100px -45px rgba(15,18,25,.6), 0 34px 56px -34px rgba(15,18,25,.5), 0 6px 14px rgba(15,18,25,.16); }
  .rl-scr { position: relative; width: 390px; height: 844px; border-radius: 45px; overflow: hidden; font-family: 'Outfit', system-ui, sans-serif; text-align: left; }
  .rl-scr::after { content: ""; position: absolute; inset: 0; border-radius: 45px; background: linear-gradient(118deg, rgba(255,255,255,.10), rgba(255,255,255,0) 34%); pointer-events: none; z-index: 20; }
  .rl-isl { position: absolute; top: 12px; left: 50%; width: 112px; height: 33px; margin-left: -56px; border-radius: 20px; background: #000; z-index: 21; }
  .rl-floor { position: absolute; height: 44px; border-radius: 50%; background: radial-gradient(closest-side, rgba(15,18,25,.38), rgba(15,18,25,0)); filter: blur(4px); }
  .rl-replay { display: inline-flex; align-items: center; gap: 5px; font: inherit; font-size: 12px; font-weight: 600; color: #4b5563; background: #fff; border: 1px solid #e5e7eb; border-radius: 999px; padding: 6px 11px; min-height: 32px; cursor: pointer; white-space: nowrap; }
  .rl-replay:hover { color: #0a0a0a; border-color: #0a0a0a; }

  /* Hero stage: drawn at 560x600, scaled to its box */
  .rl-hero-box { width: 100%; max-width: 560px; margin: 0 auto; }
  .rl-hero { width: 560px; height: 480px; transform-origin: 0 0;
    -webkit-mask-image: linear-gradient(#000 78%, transparent); mask-image: linear-gradient(#000 78%, transparent); }
  .rl-hero-dev { position: absolute; left: 160px; top: 40px; width: 412px; height: 866px; transform: scale(.58); transform-origin: 0 0; z-index: 2; }
  .hs-glow { transition: box-shadow .3s; }
  .rl.run .hs-glow { animation: hs-glow 1s ease 1.75s both; }
  @keyframes hs-glow { 40% { box-shadow: inset 0 0 0 1px rgba(255,255,255,.18), inset 0 0 0 4px #08090b, 0 0 0 10px rgba(220,38,38,.28), 0 70px 100px -45px rgba(15,18,25,.6); } }
  .hs-screen { padding: 60px 20px 20px; display: flex; flex-direction: column; gap: 14px; color: #f2f4f7; position: relative; height: 100%; box-sizing: border-box; }
  .hs-top { display: flex; justify-content: space-between; align-items: center; }
  .hs-top b { font-size: 26px; font-weight: 900; font-style: italic; color: #ef3b3b; }
  .hs-top span { font-size: 15px; color: #848b98; }
  .hs-mess { position: absolute; left: 20px; right: 20px; top: 110px; display: flex; flex-direction: column; gap: 14px; }
  .hs-mess i { display: block; height: 110px; border-radius: 22px; background: #111318; }
  .hs-mess i + i { height: 80px; }
  .rl.run .hs-mess { animation: rl-out .3s ease 1.6s both; }
  .rl.still .hs-mess { display: none; }
  .hs-card1, .hs-row, .hs-chat { border-radius: 22px; background: #111318; padding: 18px; }
  .hs-card1 small { display: block; font-size: 13px; letter-spacing: .1em; text-transform: uppercase; color: #848b98; }
  .hs-card1 .hs-sub { text-transform: none; letter-spacing: 0; font-size: 16px; color: #c3c7cf; }
  .hs-big { margin: 6px 0 2px; font-size: 64px; font-weight: 900; letter-spacing: -.02em; color: #ef3b3b; line-height: 1; font-variant-numeric: tabular-nums; }
  .hs-big span { font-size: 22px; margin-right: 6px; }
  .hs-big em { font-style: normal; font-size: 17px; color: #848b98; font-weight: 500; margin-left: 6px; letter-spacing: 0; }
  .hs-row { display: flex; align-items: center; gap: 14px; }
  .hs-av { width: 48px; height: 48px; border-radius: 50%; background: #1f232a; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 18px; }
  .hs-who { flex: 1; display: flex; flex-direction: column; }
  .hs-who b { font-size: 20px; }
  .hs-who small { font-size: 15px; color: #848b98; }
  .hs-red { font-size: 16px; font-weight: 700; color: #f87171; }
  .hs-ok { font-size: 16px; font-weight: 700; color: #6ee7b7; }
  .hs-cal { border-radius: 14px; font-size: 13px; color: #f2f4f7; }
  .hs-chat p { margin: 0; font-size: 18px; color: #c3c7cf; }
  .hs-chat small { display: block; margin-top: 8px; font-size: 15px; font-weight: 600; color: #6ee7b7; }
  .hs-tool { position: absolute; z-index: 3; padding: 14px; border-radius: 16px; background: #fff; box-sizing: border-box; transform: rotate(var(--r));
    box-shadow: 0 1px 2px rgba(16,24,40,.06), 0 18px 36px -14px rgba(16,24,40,.35); }
  .rl.run .hs-tool { animation: hs-fly .75s cubic-bezier(.6,0,.3,1) 1.25s both; }
  .rl.still .hs-tool { display: none; }
  @keyframes hs-fly { to { transform: translate(var(--dx), var(--dy)) rotate(0deg) scale(.15); opacity: 0; } }
  .hs-tl { display: flex; align-items: center; gap: 7px; margin: 0; font-size: 12.5px; font-weight: 700; color: #6b7280; }
  .hs-bub { margin: 8px 0 0; font-size: 14px; background: #f3f4f6; border-radius: 12px 12px 12px 4px; padding: 8px 10px; color: #111827; }
  .hs-grid { margin-top: 8px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; font-size: 11.5px; color: #111827; }
  .hs-grid span { background: #f3f4f6; padding: 3px 6px; }
  .hs-sum { margin: 8px 0 0; font-size: 15.5px; font-weight: 800; color: #111827; font-variant-numeric: tabular-nums; }
  .hs-note { background: #fdf6d8; }
  .hs-tool.hs-note { background: #fdf6d8; border-radius: 6px; }
  .hs-tl-note { color: #7a6a2a; }
  p.hs-note { margin: 6px 0 0; font-size: 15px; font-weight: 700; color: #3d3415; background: none; }
  .rl-hero-foot { display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap; margin-top: 2px; font-size: 12px; color: #6b7280; }

  /* Feature reels: copy | stage, alternating */
  .rl-list { display: flex; flex-direction: column; gap: 28px; }
  .rl-block { display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: 64px; align-items: center; }
  .rl-flip { grid-template-columns: 400px minmax(0, 1fr); }
  .rl-flip .rl-copy { order: 2; }
  .rl-h { font-size: clamp(26px, 3.4vw, 38px); font-weight: 800; letter-spacing: -.02em; line-height: 1.08; margin: 0 0 14px; }
  .rl-line { font-size: 18px; line-height: 1.55; color: #4b5563; margin: 0; max-width: 500px; }
  .rl-fig { margin: 0; }
  .rl-stage { position: relative; height: 600px; border-radius: 28px; overflow: hidden; background: radial-gradient(120% 75% at 50% 0%, #ffffff, #eceef2 70%, #e4e7ec); }
  .rl-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; font-size: 12px; line-height: 1.4; color: #6b7280; }
  .rl-phone .rl-floor { left: 50%; top: 556px; width: 236px; margin-left: -118px; }
  .rl-dev-box { position: absolute; left: 50%; top: 28px; width: 412px; height: 866px; margin-left: -127.7px; transform: scale(.62); transform-origin: 0 0; }

  /* Live Budget (the real presenter, light) */
  .lb-bar { display: flex; justify-content: space-between; align-items: center; padding: 54px 14px 12px; border-bottom: 1px solid #dcdbd7; }
  .lb-tabs { display: flex; gap: 2px; padding: 4px; border-radius: 16px; background: #fff; font-size: 16px; font-weight: 700; }
  .lb-tabs span { padding: 9px 11px; color: #4b5563; }
  .lb-tabs .on { border-radius: 11px; background: #0f1115; color: #fff; }
  .lb-sq { width: 46px; height: 46px; border-radius: 14px; background: #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; }
  .lb-card { margin: 12px; border-radius: 20px; background: #fff; padding: 16px 14px; display: flex; flex-direction: column; gap: 10px; color: #111827; }
  .lb-title { margin: 0; font-family: 'Bebas Neue', 'Outfit', sans-serif; font-size: 30px; line-height: 1; }
  .lb-pill { margin: 0; height: 42px; border-radius: 21px; background: #0f1115; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
  .lb-tog { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; font-size: 15px; font-weight: 700; }
  .lb-tog span { height: 46px; border: 1.5px solid #e5e7eb; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
  .lb-tog .on { border-color: #0f1115; background: #0f1115; color: #fff; }
  .lb-inputs { display: flex; gap: 8px; }
  .lb-in { flex: 1.25; height: 78px; border: 2px solid #e8321e; border-radius: 14px; display: flex; align-items: center; gap: 8px; padding: 0 16px; color: #e8321e; box-sizing: border-box; }
  .lb-in small { font-size: 22px; font-weight: 700; }
  .lb-typ { font-size: 44px; font-weight: 900; font-variant-numeric: tabular-nums; display: inline-block; overflow: hidden; white-space: nowrap; vertical-align: bottom; width: 4ch; }
  .rl.pre .lb-typ { width: 0; }
  .rl.run .lb-typ { animation: lb-typ .7s steps(4) .9s both; }
  @keyframes lb-typ { from { width: 0; } to { width: 4ch; } }
  .lb-caret { width: 3px; height: 44px; background: #e8321e; opacity: 0; }
  .rl.pre .lb-caret { opacity: 1; }
  .rl.run .lb-caret { animation: lb-caret 1.7s steps(1) both; }
  @keyframes lb-caret { 0%, 20%, 40%, 60%, 80% { opacity: 1; } 10%, 30%, 50%, 70% { opacity: .2; } 100% { opacity: 0; } }
  .lb-com { flex: 1; height: 78px; border: 1.5px solid #e5e7eb; border-radius: 14px; padding: 10px 14px; box-sizing: border-box; display: flex; flex-direction: column; }
  .lb-com > small { font-size: 11px; font-weight: 700; letter-spacing: .08em; color: #6b7280; text-transform: uppercase; }
  .lb-com b { font-size: 24px; font-weight: 800; color: #9ca3af; margin-top: 4px; }
  .lb-com b small { font-size: 15px; color: #6b7280; }
  .lb-rule { margin: 0; font-size: 15px; color: #374151; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .lb-rule mark { padding: 3px 9px; border-radius: 8px; background: #fde4e1; color: #b91c1c; font-weight: 800; }
  .lb-set { margin: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 6px 6px 12px; border-radius: 12px; background: #f4f3f1; font-size: 13px; color: #374151; }
  .lb-set span { padding: 8px 14px; border: 1.5px solid #0f1115; border-radius: 999px; font-weight: 800; color: #0f1115; }
  .lb-head { margin: 0; display: flex; justify-content: space-between; align-items: center; padding-top: 4px; }
  .lb-head span { font-size: 13px; font-weight: 800; letter-spacing: .12em; color: #374151; text-transform: uppercase; }
  .lb-head i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: #15803d; margin-right: 7px; }
  .lb-head b { padding: 5px 12px; border: 1.5px solid #0f1115; border-radius: 999px; font-size: 14px; }
  .lb-row { border: 1.5px solid #e5e7eb; border-radius: 14px; background: #fff; padding: 8px 10px 10px 8px; }
  .rl.run .lb-ring { animation: rl-in .5s cubic-bezier(.2,.8,.2,1) var(--d) both, lb-ring .5s ease 3.1s both; }
  .rl.still .lb-ring { border-color: #e8321e; box-shadow: 0 0 0 1.5px #e8321e; }
  @keyframes lb-ring { to { border-color: #e8321e; box-shadow: 0 0 0 1.5px #e8321e, 0 14px 30px -14px rgba(232,50,30,.5); } }
  .lb-main { display: flex; gap: 12px; }
  .lb-ph { position: relative; width: 108px; height: 78px; flex: none; border-radius: 10px; overflow: hidden; background: #f4f4f5; }
  .lb-ph img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .lb-ph b { position: absolute; left: 6px; top: 6px; padding: 1px 7px; border-radius: 7px; background: rgba(255,255,255,.92); font-family: 'Bebas Neue', 'Outfit', sans-serif; font-size: 20px; line-height: 1.2; font-weight: 400; }
  .lb-info { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }
  .lb-info > b { font-size: 16px; line-height: 1.2; }
  .lb-info em { font-style: normal; font-size: 14px; font-weight: 700; color: #15803d; }
  .lb-money { display: flex; justify-content: space-between; align-items: baseline; }
  .lb-money > small { font-size: 13px; color: #6b7280; white-space: nowrap; }
  .lb-money strong { font-size: 19px; font-weight: 900; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .lb-money strong small { font-size: 12px; font-weight: 500; color: #6b7280; }
  .lb-chips { display: flex; gap: 7px; margin-top: 9px; }
  .lb-chips span { height: 36px; padding: 0 13px; display: inline-flex; align-items: center; border-radius: 10px; font-size: 15px; font-weight: 700; border: 1.5px solid #e5e7eb; }
  .lb-chips .on { background: #e8321e; border-color: #e8321e; color: #fff; }
  .lb-comment { position: absolute; left: 14px; top: 96px; z-index: 5; display: flex; gap: 8px; align-items: flex-start; max-width: 232px; padding: 10px 12px; border-radius: 16px; background: rgba(18,19,24,.88); color: #fff; box-shadow: 0 18px 36px -16px rgba(0,0,0,.55); }
  .lb-comment > span:last-child { font-size: 13px; line-height: 1.35; }
  .lb-comment b { display: block; font-size: 11px; color: rgba(255,255,255,.6); }
  .rl.run .lb-comment { animation: rl-in .5s cubic-bezier(.2,.8,.2,1) .25s both, rl-out .4s ease 1.9s forwards; }
  .rl.still .lb-comment { display: none; }
  .lb-avatar { width: 26px; height: 26px; border-radius: 50%; background: linear-gradient(135deg,#f97316,#db2777); flex: none; }

  /* Leads (the Premium pipeline, dark) */
  .ld-screen { padding: 54px 16px 16px; display: flex; flex-direction: column; gap: 12px; color: #f2f4f7; }
  .ld-hd { margin: 0; display: flex; justify-content: space-between; align-items: center; }
  .ld-hd b { font-size: 20px; }
  .ld-key { height: 36px; padding: 0 14px; border-radius: 999px; background: linear-gradient(#ef3b3b,#d41f1f); display: inline-flex; align-items: center; font-size: 13px; font-weight: 700; color: #fff; box-shadow: 0 1px 0 rgba(255,255,255,.25) inset, 0 6px 14px -6px rgba(220,38,38,.7); }
  .ld-search { margin: 0; height: 44px; border-radius: 14px; background: #111318; display: flex; align-items: center; padding: 0 14px; font-size: 14px; color: #848b98; }
  .ld-chips { margin: 0; display: flex; gap: 7px; font-size: 13px; white-space: nowrap; }
  .ld-chips > span { padding: 8px 12px; border-radius: 999px; background: #111318; color: #c3c7cf; }
  .ld-chips > span.on { background: #1f232a; color: #f2f4f7; box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); }
  .ld-chips i { font-style: normal; }
  .ld-card { border-radius: 20px; background: #111318; padding: 14px; display: flex; flex-direction: column; gap: 11px; }
  .ld-top { display: flex; gap: 12px; align-items: center; }
  .ld-av { width: 40px; height: 40px; border-radius: 50%; background: #1f232a; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700; color: #c3c7cf; flex: none; }
  .ld-who { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .ld-who b { font-size: 16px; }
  .ld-who small { font-size: 13px; color: #848b98; }
  .ld-price { text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
  .ld-price small { font-size: 10px; padding: 2px 7px; border-radius: 6px; background: #181b21; color: #848b98; }
  .ld-price b { font-size: 15px; }
  .ld-bar { display: flex; gap: 4px; }
  .ld-bar i { flex: 1; height: 3px; border-radius: 2px; background: #e4e7ec; }
  .ld-bar i + i { flex: 4; background: #22262e; }
  .ld-alert { margin: 0; position: relative; padding: 9px 12px; border-radius: 12px; background: #181b21; font-size: 13px; color: #f87171; min-height: 18px; }
  .ld-acts { display: flex; gap: 7px; align-items: center; }
  .ld-ic { width: 38px; height: 38px; border-radius: 50%; background: #181b21; display: flex; align-items: center; justify-content: center; }
  .ld-chat { height: 38px; padding: 0 14px; border-radius: 999px; background: #181b21; display: flex; align-items: center; gap: 6px; font-size: 13px; color: #c3c7cf; }
  .ld-chat i { width: 17px; height: 17px; border-radius: 50%; background: #dc2626; color: #fff; font-size: 10px; font-weight: 800; font-style: normal; display: flex; align-items: center; justify-content: center; }
  .ld-more { margin-left: auto; color: #848b98; font-size: 18px; }
  .swap { position: relative; }
  .swap .now { position: absolute; left: 12px; top: 9px; color: #6ee7b7; font-weight: 600; opacity: 0; }
  .ld-chips .swap { display: inline-block; width: 9px; font-style: normal; }
  .ld-chips .swap .now { left: 0; top: 0; font-weight: 800; }
  .rl.run .swap .was { animation: rl-out .25s ease 3.95s both; }
  .rl.run .swap .now { animation: rl-fade .3s ease 4s both; }
  .rl.still .swap .was { opacity: 0; }
  .rl.still .swap .now { opacity: 1; }
  .rl.run .ld-hot { animation: rl-in .5s cubic-bezier(.2,.8,.2,1) .8s both, ld-pulse .7s ease 1.4s 2; }
  @keyframes ld-pulse { 50% { box-shadow: 0 0 0 2px rgba(248,113,113,.9); } }
  .ld-dim { position: absolute; inset: 0; background: rgba(0,0,0,.55); z-index: 10; opacity: 0; pointer-events: none; }
  .ld-sheet { position: absolute; left: 0; right: 0; bottom: 0; z-index: 11; border-radius: 28px 28px 0 0; background: #111318; padding: 12px 18px 34px; color: #f2f4f7; box-shadow: 0 -20px 40px rgba(0,0,0,.5); transform: translateY(105%); display: flex; flex-direction: column; }
  .rl.run .ld-dim { animation: ld-dim 1.7s ease 2.2s both; }
  .rl.run .ld-sheet { animation: ld-sheet 1.7s cubic-bezier(.3,.9,.3,1) 2.2s both; }
  @keyframes ld-dim { 15%, 80% { opacity: 1; } 100% { opacity: 0; } }
  @keyframes ld-sheet { 0% { transform: translateY(105%); } 18%, 78% { transform: none; } 100% { transform: translateY(105%); } }
  .ld-grab { width: 40px; height: 5px; border-radius: 3px; background: #2a2e36; margin: 0 auto 14px; }
  .ld-sh-t { font-size: 18px; }
  .ld-sheet small { font-size: 11px; font-weight: 700; letter-spacing: .1em; color: #848b98; margin: 12px 0 6px; text-transform: uppercase; }
  .ld-sheet p { margin: 0; border-radius: 16px; background: #181b21; padding: 13px 14px; font-size: 15px; line-height: 1.5; color: #e5e7eb; }
  .ld-send { margin-top: 14px; height: 50px; border-radius: 14px; background: linear-gradient(#ef3b3b,#d41f1f); display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 700; box-shadow: 0 1px 0 rgba(255,255,255,.3) inset, 0 10px 22px -10px rgba(220,38,38,.8); }
  .rl.run .ld-send { animation: rl-press .3s ease 3.2s both; }
  @keyframes rl-press { 50% { transform: translateY(3px) scale(.97); filter: brightness(.9); } }
  .ld-sheet em { font-style: normal; text-align: center; font-size: 12px; color: #848b98; margin-top: 10px; }

  /* Loan poster (the real poster's layout) */
  .rl-poster { height: 100%; }
  .pp-card { position: absolute; left: 50%; top: 30px; width: 262px; margin-left: -131px; border-radius: 16px; overflow: hidden; background: #0f141c; color: #fff; text-align: left;
    box-shadow: 0 0 0 1px rgba(255,255,255,.05), 0 50px 80px -40px rgba(15,18,25,.65), 0 22px 40px -24px rgba(15,18,25,.5); }
  .rl.run .pp-card { animation: pp-lift .6s ease 2.55s both; }
  .rl.still .pp-card { transform: translateY(-6px) rotate(-1.2deg); }
  @keyframes pp-lift { to { transform: translateY(-6px) rotate(-1.2deg); } }
  .pp-photo { position: relative; height: 146px; }
  .pp-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .pp-photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(15,20,28,0) 35%, #0f141c); }
  .pp-tag { position: absolute; left: 10px; top: 10px; z-index: 1; padding: 3px 8px; border-radius: 999px; background: rgba(15,20,28,.75); font-size: 7px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
  .pp-name { position: absolute; left: 12px; bottom: 6px; z-index: 1; display: flex; flex-direction: column; }
  .pp-name b { font-size: 21px; font-weight: 900; letter-spacing: -.01em; }
  .pp-name small { font-size: 8px; color: #9aa3b2; letter-spacing: .08em; text-transform: uppercase; }
  .pp-body { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 6px; }
  .pp-k { display: block; font-size: 6.5px; letter-spacing: .14em; color: #9aa3b2; text-transform: uppercase; }
  .pp-big { display: block; font-size: 24px; font-weight: 900; letter-spacing: -.01em; }
  .pp-sub { display: block; font-size: 7.5px; color: #c3c7cf; }
  .pp-yr { margin: 0; display: flex; justify-content: space-between; align-items: baseline; padding: 7px 10px; border-radius: 8px; background: #151b25; font-size: 12px; }
  .pp-yr span { font-weight: 600; }
  .pp-yr b { font-size: 15px; }
  .pp-yr b small { font-size: 8px; font-weight: 500; color: #9aa3b2; }
  .pp-yr.hl { background: #3a1a1f; }
  .pp-yr.hl b { color: #ff5a5a; }
  .pp-seller { display: flex; align-items: center; gap: 8px; border-top: 1px solid #222a36; padding-top: 8px; margin-top: 2px; }
  .pp-av { width: 24px; height: 24px; border-radius: 50%; background: #dc2626; font-size: 11px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
  .pp-who { flex: 1; display: flex; flex-direction: column; font-size: 11px; line-height: 1.15; }
  .pp-who small { font-size: 7.5px; color: #9aa3b2; }
  .pp-call { text-align: right; font-size: 11px; font-weight: 800; display: flex; flex-direction: column; }
  .pp-call small { font-size: 6px; letter-spacing: .14em; color: #9aa3b2; font-weight: 600; text-transform: uppercase; }
  .pp-fine { font-size: 5.5px; color: #6b7280; }
  .pp-dl { position: absolute; left: 50%; top: 476px; width: 262px; margin-left: -131px; height: 50px; border-radius: 14px; background: linear-gradient(#ef3b3b,#d41f1f); display: flex; align-items: center; justify-content: center; gap: 9px; color: #fff; font-weight: 700; font-size: 15px;
    box-shadow: 0 1px 0 rgba(255,255,255,.3) inset, 0 3px 0 #a3161a, 0 14px 26px -12px rgba(220,38,38,.8); }
  .rl.run .pp-dl { animation: rl-in .5s cubic-bezier(.2,.8,.2,1) 2.2s both, rl-press .3s ease 2.8s both; }
  .pp-toast { position: absolute; left: 50%; top: 14px; width: 210px; margin-left: -105px; z-index: 5; padding: 9px 12px; border-radius: 12px; background: #0f1115; color: #fff; font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 8px; box-shadow: 0 18px 30px -14px rgba(0,0,0,.6); }
  .pp-toast b { color: #6ee7b7; }

  @media (max-width: 860px) {
    .rl-block, .rl-flip { grid-template-columns: 1fr; gap: 22px; }
    .rl-flip .rl-copy { order: 0; }
    .rl-fig { width: 100%; max-width: 400px; margin: 0 auto; }
    .rl-list { gap: 52px; }
    .rl-line { font-size: 16px; }
  }
  @media (max-width: 420px) {
    .rl-stage { height: 540px; }
    .rl-dev-box { transform: scale(.56); margin-left: -115.4px; top: 26px; }
    .rl-phone .rl-floor { top: 500px; width: 212px; margin-left: -106px; }
  }
`;
