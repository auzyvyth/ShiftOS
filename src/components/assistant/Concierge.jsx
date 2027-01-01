// The concierge assistant's screen (CONCIERGE-1, owner 2027-01-01). Premium only, opened from the
// floating square (AssistantFab.jsx). Full screen, dark only, in the renewal pop-up's look.
// It replaces the old Assistant feed (ASSIST-1) and keeps what that did: bookings to confirm, unread
// buyers, the quiet car with Keep / Snooze, and the Done list with Undo.
//
// Top to bottom: A buyer is looking (Find me) > Waiting for you > Follow up > Last Live >
// Worth a look > Done > posters, with "Use this poster" under them. No footer bar: the page scrolls to the
// bottom of the screen and only Close floats there, bottom right where the square was (owner, 2027-01-01).
//
// Where it connects: groups come from assistantRules.js (cards, follow); words from assistantCopy.js;
// WhatsApp text from assistantDrafts.js (always Malay); every action is carried out by
// SalesmanPremium.jsx through `on`. This file writes nothing itself. A WhatsApp button only opens
// WhatsApp with the text filled in; the seller presses send there.
// Portalled, page scroll locked, registered in history so the phone's Back closes it (overlay rules).
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Gem, X, Radio, Search, CalendarCheck, MessageCircle } from "lucide-react";
import { useModalHistory } from "../../hooks/useModalHistory";
import { cdnImg } from "../../utils/img";
import { waLink } from "../../utils/thisWeek";
import { postTitle, postBudget } from "../../utils/findMe";
import { firstVisible } from "../../utils/tourCover";
import { copyFor, carName } from "./assistantCopy";
import { mytDay, FOLLOW_MAX } from "./assistantRules";
import { bookingAsk, bookingConfirmed } from "./assistantDrafts";
import { docNamesShort } from "./assistantLoan";
import { CONCIERGE_CSS } from "./conciergeStyles";
import ConciergePosters from "./ConciergePosters";

const TZ = "Asia/Kuala_Lumpur";
const LOOKING_MAX = 3;
const OPEN_MS = 460;
const CLOSE_MS = 340;
const EASE = "cubic-bezier(0.22,0.9,0.24,1)";

const fmtTime = (ts, c) => new Date(ts).toLocaleTimeString(c.locale, { hour: "numeric", minute: "2-digit", timeZone: TZ });
const fmtWhen = (ts, now, c) => {
  const day = mytDay(ts) === mytDay(now) ? c.today : new Date(ts).toLocaleDateString(c.locale, { weekday: "long", timeZone: TZ });
  return `${day}, ${fmtTime(ts, c)}`;
};
const greetKey = (now) => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TZ }).format(now));
  return h < 12 ? "morning" : h < 19 ? "afternoon" : "evening";
};
const firstName = (s) => String(s || "").trim().split(/\s+/)[0] || "";
const firstImage = (car) => (Array.isArray(car?.images) ? car.images.find(Boolean) : null);
const openWa = (url) => { if (url) window.open(url, "_blank", "noopener,noreferrer"); };

// Where the floating square is now, as a clip-path the screen grows out of / folds back into.
function squareClip() {
  const el = firstVisible(['[data-tour-id="assistant-btn"]']);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round 18px)`;
}
const FULL = "inset(0px 0px 0px 0px round 0px)";

function Row({ id, openId, setOpenId, car, icon: Icon, name, why, tag, hero, children }) {
  const open = openId === id;
  const img = firstImage(car);
  return (
    <div>
      <button type="button" className={`cg-row${hero ? " hero" : ""}`} aria-expanded={open} onClick={() => setOpenId(open ? null : id)}>
        {img
          ? <img className="cg-thumb" src={cdnImg(img, 120, 70)} alt="" width="58" height="40" loading="lazy" />
          : <span className="cg-thumb"><Icon size={18} aria-hidden /></span>}
        <span className="cg-txt">
          <span className="cg-ft">{name}</span>
          {why && <span className="cg-fs">{why}</span>}
        </span>
        <span className="cg-tag">{tag}</span>
      </button>
      {open && <div className="cg-open">{children}</div>}
    </div>
  );
}

function LoanBlock({ loan, c, lang }) {
  if (!loan) return null;
  return (
    <div style={{ marginBottom: 10 }}>
      {loan.banks.map((b) => (
        <div className="cg-kv" key={b.name}><span className="cg-fs">{b.name}</span><b>{c.loan.status[b.status] || b.status}</b></div>
      ))}
      <div className="cg-kv"><span className="cg-fs">{c.loan.docs}</span><b>{c.loan.of(loan.have, loan.total)}</b></div>
      {loan.missing.length > 0 && (
        <div className="cg-kv"><span className="cg-fs">{c.loan.needed}</span><b>{docNamesShort(loan.missing, lang).join(", ")}</b></div>
      )}
    </div>
  );
}

export default function Concierge({
  cards, follow, lang, now = new Date(), sellerName, seller, cars = [], findCar, lastLive = null, noCars = false, on, onClose,
}) {
  const c = copyFor(lang);
  const { t } = useTranslation();
  const [openId, setOpenId] = useState(null);
  const [allLooking, setAllLooking] = useState(false);
  const [sent, setSent] = useState({}); // follow-up rows already opened in WhatsApp, kept on screen
  const [confirmed, setConfirmed] = useState({}); // bookings confirmed here, kept so the message can be sent
  const [poster, setPoster] = useState(null);
  const [clip, setClip] = useState(() => squareClip());
  const [grown, setGrown] = useState(false);
  const closing = useRef(false);
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  // Fold back into the square, then unmount. Actions that move elsewhere close at once instead.
  // The panel re-renders while this is open, so onClose is read through a ref: `fold` must not change.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const fold = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const back = squareClip();
    if (still || !back) { closeRef.current(); return; }
    setClip(back); setGrown(false);
    setTimeout(() => closeRef.current(), CLOSE_MS);
  }, [still]);

  useModalHistory(true, fold);

  useEffect(() => {
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") fold(); };
    window.addEventListener("keydown", onKey);
    return () => { cancelAnimationFrame(raf); document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [fold]);

  // Close first (gives back the scroll lock and the history entry), then go where the tap leads.
  const leave = (fn) => { onClose(); fn(); };

  const findMe = cards.findMe || [];
  const bookingsDone = Object.values(confirmed).filter((b) => !cards.needs.some((n) => n.id === b.id));
  const waiting = [...bookingsDone, ...cards.needs];
  // A booking just confirmed stays under "Waiting for you", so it is not repeated as today's viewing.
  const justConfirmed = new Set(Object.values(confirmed).map((b) => `viewing:${b.apptId}`));
  const followRows = follow.filter((f) => !justConfirmed.has(f.id));
  // A row opened in WhatsApp stays on screen (marked OPENED) even once it drops off the call list.
  const followShown = [...followRows.slice(0, FOLLOW_MAX), ...Object.values(sent).filter((s) => !followRows.slice(0, FOLLOW_MAX).some((f) => f.id === s.id))];
  const followLeft = followRows.filter((f) => !sent[f.id]).length;
  const followMore = followRows.length - Math.min(followRows.length, FOLLOW_MAX);
  const waitingCount = cards.badge;
  const count = followLeft + waitingCount;
  const silent = cards.worth.find((x) => x.kind === "silent") || null;
  const liveCar = lastLive ? findCar(lastLive.carId) : null;
  const liveDay = lastLive ? mytDay(lastLive.at) : null;
  const liveTitle = liveDay === mytDay(now) ? c.live.today : liveDay === mytDay(new Date(now.getTime() - 86400000)) ? c.live.yesterday : c.live.older;
  const quiet = !count && !findMe.length && !noCars;

  const line = count ? c.line(followLeft, waitingCount) : findMe.length ? c.lineFindMe : c.lineQuiet;

  const renderWaiting = (x) => {
    if (x.kind === "booking") {
      const car = findCar(x.carId) || x.car;
      const isDone = !!confirmed[x.id];
      const msg = isDone ? bookingConfirmed(x, now) : bookingAsk(x, now);
      return (
        <Row key={x.id} id={x.id} openId={openId} setOpenId={setOpenId} car={car} icon={CalendarCheck}
          name={c.wait.booking(x)} why={[x.car?.model, fmtWhen(x.when, now, c)].filter(Boolean).join(" · ")}
          tag={isDone ? c.booking.tagDone : c.booking.tag}>
          <p className="cg-body">{msg}</p>
          {isDone
            ? waLink(x.phone, msg) && <button type="button" className="cg-btn cg-red" onClick={() => openWa(waLink(x.phone, msg))}>{c.booking.send}</button>
            : (
              <>
                <button type="button" className="cg-btn cg-red" onClick={async () => { if (await on.confirmBooking(x)) setConfirmed((p) => ({ ...p, [x.id]: x })); }}>{c.booking.confirm}</button>
                <div className="cg-ghosts">
                  {waLink(x.phone, msg) && <button type="button" className="cg-ghost" onClick={() => openWa(waLink(x.phone, msg))}>{c.booking.whatsapp}</button>}
                  <button type="button" className="cg-ghost" onClick={() => leave(on.reschedule)}>{c.booking.reschedule}</button>
                </div>
              </>
            )}
        </Row>
      );
    }
    return (
      <Row key={x.id} id={x.id} openId={openId} setOpenId={setOpenId} icon={MessageCircle}
        name={x.notif.title || c.wait[x.kind]} why={fmtWhen(x.when, now, c)} tag={c.act.reply}>
        {x.notif.body && <p className="cg-body">{x.notif.body}</p>}
        <button type="button" className="cg-btn cg-red" onClick={() => leave(() => on.openNotif(x.notif))}>{c.act[x.kind]}</button>
      </Row>
    );
  };

  const renderFollow = (r) => {
    const why = r.kind === "viewing" ? c.follow.viewing(fmtTime(r.when, c))
      : r.asksDocs ? c.follow.docs(r.loan.missing.length)
      : r.why;
    const url = waLink(r.phone, r.message);
    return (
      <Row key={r.id} id={r.id} openId={openId} setOpenId={setOpenId} car={findCar(r.carId) || r.car} icon={MessageCircle}
        name={r.name || c.wait.enquiry} why={[r.car?.model || r.carName, why].filter(Boolean).join(" · ")}
        tag={sent[r.id] ? c.follow.opened : c.follow.send}>
        <LoanBlock loan={r.loan} c={c} lang={lang} />
        <p className="cg-body">{r.message}</p>
        {url
          ? (
            <button type="button" className="cg-btn cg-red" onClick={() => {
              openWa(url); // straight from the tap, or the browser blocks it
              setSent((p) => ({ ...p, [r.id]: r }));
              setOpenId(null);
              on.contacted(r);
            }}>{r.asksDocs ? c.follow.askDocs : c.follow.wa}</button>
          )
          : <p className="cg-body" style={{ marginTop: 8 }}>{c.follow.noPhone}</p>}
        {r.leadId && <div className="cg-ghosts"><button type="button" className="cg-ghost" onClick={() => leave(() => on.openLead(r.leadId))}>{c.follow.openLead}</button></div>}
      </Row>
    );
  };

  const doneText = (d) => (d.kind === "keep" ? c.done.keep(d.label) : d.kind === "snooze" ? c.done.snooze(d.label) : c.done.confirmed(d.label));

  return createPortal(
    <div className="cg" role="dialog" aria-modal="true" aria-label="Drevo Concierge"
      style={{ clipPath: grown || !clip ? FULL : clip, transition: still ? "none" : `clip-path ${grown ? OPEN_MS : CLOSE_MS}ms ${EASE}, opacity 200ms ease`, opacity: !clip && !grown && !still ? 0 : 1 }}>
      <style>{CONCIERGE_CSS}</style>
      {/* The square's red, fading off as the screen grows out of it. */}
      {clip && !still && <div aria-hidden style={{ position: "absolute", inset: 0, background: "#dc2626", pointerEvents: "none", zIndex: 1, opacity: grown ? 0 : 1, transition: "opacity 260ms ease 80ms" }} />}
      <div className="cg-col">
        <div className="cg-scroll">
          <div className="cg-brand">
            <span className="cg-gem"><Gem size={11} /></span>{c.brand}
            {count > 0 && <span className="cg-count">{c.countToday(count)}</span>}
          </div>
          <div className="cg-a">
            <h1 className="cg-title">{noCars ? c.noCars.title : `${c.greet[greetKey(now)]}${firstName(sellerName) ? `, ${firstName(sellerName)}` : ""}.`}</h1>
            <p className="cg-body">{noCars && !count && !findMe.length ? c.noCars.body : line}</p>
            {noCars && <button type="button" className="cg-btn cg-red" onClick={() => leave(on.addCar)}>{c.noCars.cta}</button>}
          </div>

          <div className="cg-b">
            {findMe.length > 0 && (
              <>
                <div className="cg-label">{c.sec.looking}</div>
                <div className="cg-list">
                  {(allLooking ? findMe : findMe.slice(0, LOOKING_MAX)).map((p) => (
                    <Row key={p.id} id={`fm:${p.id}`} openId={openId} setOpenId={setOpenId} icon={Search} hero
                      name={postTitle(p)} why={postBudget(p)} tag={p.i_replied ? c.looking.answered : c.looking.tag}>
                      <p className="cg-body">{c.looking.note} {t("fmCard.seats", { n: p.reply_count })}</p>
                      <button type="button" className="cg-btn cg-red" onClick={() => leave(() => on.openFindMe(p.id))}>{c.looking.go}</button>
                    </Row>
                  ))}
                </div>
                {!allLooking && findMe.length > LOOKING_MAX && <div className="cg-ghosts"><button type="button" className="cg-ghost" onClick={() => setAllLooking(true)}>{c.looking.more(findMe.length - LOOKING_MAX)}</button></div>}
              </>
            )}
            {waiting.length > 0 && (
              <>
                <div className="cg-label">{c.sec.waiting}</div>
                <div className="cg-list">{waiting.map(renderWaiting)}</div>
                {cards.moreNeeds > 0 && <p className="cg-body" style={{ marginTop: 8 }}>{c.wait.more(cards.moreNeeds)}</p>}
              </>
            )}
            {followShown.length > 0 && (
              <>
                <div className="cg-label">{c.sec.follow}</div>
                <div className="cg-list">{followShown.map(renderFollow)}</div>
                {followMore > 0 && <div className="cg-ghosts"><button type="button" className="cg-ghost" onClick={() => leave(on.seeAll)}>{c.follow.more(followMore)}</button></div>}
              </>
            )}
            {quiet && (
              <div className="cg-list" style={{ marginTop: 14 }}>
                <button type="button" className="cg-row hero" onClick={() => leave(on.addLead)}>
                  <span className="cg-thumb"><Radio size={18} aria-hidden /></span>
                  <span className="cg-txt"><span className="cg-ft">{c.live.ask}</span><span className="cg-fs">{c.live.askSub}</span></span>
                  <span className="cg-tag">{c.live.add}</span>
                </button>
              </div>
            )}
          </div>

          <div className="cg-c">
            {liveCar && (
              <div className="cg-card">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="cg-label" style={{ marginTop: 0 }}>{liveTitle}</div>
                  <span className="cg-big">{[liveCar.brand, liveCar.model].filter(Boolean).join(" ")}</span>
                  <span className="cg-fs">{c.live.sub}</span>
                  <span className="cg-fs">{c.live.stats(lastLive.minutes, lastLive.variants, lastLive.colours)}</span>
                </div>
                {firstImage(liveCar) && <img src={cdnImg(firstImage(liveCar), 260, 70)} alt={carName(liveCar)} width="128" height="84" style={{ width: 128, height: 84, borderRadius: 12, objectFit: "cover", flex: "none" }} />}
              </div>
            )}
            {silent && (
              <>
                <div className="cg-label">{c.sec.worth}</div>
                <div className="cg-list">
                  <Row id={silent.id} openId={openId} setOpenId={setOpenId} car={silent.car} icon={Radio}
                    name={c.silent.name(silent.car)} why={c.silent.why(silent.step)} tag={c.silent.tag}>
                    <p className="cg-body">{c.silent.note} {c.silent.plus(silent.count)}</p>
                    <button type="button" className="cg-btn cg-red" onClick={() => on.share(silent.car)}>{c.silent.share}</button>
                    <div className="cg-ghosts">
                      <button type="button" className="cg-ghost" onClick={() => leave(() => on.poster(silent.car))}>{c.silent.poster}</button>
                      <button type="button" className="cg-ghost" onClick={() => on.quiet(silent, "keep")}>{c.silent.keep}</button>
                      <button type="button" className="cg-ghost" onClick={() => on.quiet(silent, "snooze")}>{c.silent.snooze}</button>
                    </div>
                  </Row>
                </div>
              </>
            )}
            {cards.done.length > 0 && (
              <>
                <div className="cg-label" style={{ color: "#848b98" }}>{c.sec.done}</div>
                {cards.done.map((d) => (
                  <div className="cg-done" key={d.id}>
                    <span>{doneText(d)}</span>
                    {(d.kind === "keep" || d.kind === "snooze") && <button type="button" className="cg-ghost" onClick={() => on.undo(d)}>{c.done.undo}</button>}
                  </div>
                ))}
              </>
            )}
          </div>

          <ConciergePosters cars={cars} seller={seller} lang={lang?.startsWith("ms") ? "ms" : "en"} copy={c} onShow={setPoster} />
          {poster && <button type="button" className="cg-btn cg-red" onClick={() => leave(() => on.poster(poster.car, poster.style))}>{c.poster.use}</button>}
        </div>

        <button type="button" className="cg-x" aria-label={c.close} onClick={fold}><X size={22} /></button>
      </div>
    </div>,
    document.body,
  );
}
