import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { Check, ChevronDown, ShieldCheck, Loader2, Car } from "lucide-react";
import { publicClient } from "../supabaseClient";
import Turnstile from "../components/Turnstile";
import { apiUrl } from "../utils/apiUrl";
import { cdnImg } from "../utils/img";
import { sellerWaUrl } from "../utils/sellerWhatsApp";
import { trackEvent } from "../utils/analytics";
import { linkCopy } from "../components/loans/loanLinkCopy";
import { cleanLinkAnswers, linkResult, LINK_STEPS } from "../utils/loanLinkSubmit";
import { DEPOSIT_OPTIONS, YEAR_OPTIONS, isSalaried } from "../utils/loanReadiness";

/*
 * /semak-loan/:token (LOANCHECK-1 v2, 2026-12-11). The salesman sends this link;
 * the BUYER answers the loan check on their own phone, in BM or English.
 *
 * - The token is a password: it is hashed in the DB and only ever passed as an
 *   argument (loan_check_link_get / _progress). This page shows the seller's
 *   name, photo and area and the car, nothing about the buyer.
 * - The result shown here is worked out in the browser for speed; the one that
 *   is SAVED is worked out again on the server (api/enquiry.js kind 'loan_link')
 *   on the car's price from the database.
 * - PDPA: nothing is saved until the buyer ticks the required consent; the
 *   marketing tick is optional and recorded apart. Formal copy on purpose
 *   (loanLinkCopy.js).
 */

const C = {
  page: "#FAF9F6", ink: "#0f1115", sec: "#5b5f68", muted: "#8a8e96", line: "#E7E5DF", chip: "#ECEAE4",
  red: "#DC2626", card: "#FFFFFF",
};
const TONE = {
  red: { bg: "#FEF2F2", line: "#FECACA", pillBg: "#B91C1C", pillFg: "#FFFFFF" },
  amber: { bg: "#FFF7ED", line: "#FED7AA", pillBg: "#FFEDD5", pillFg: "#9A3412" },
  info: { bg: "#FFFFFF", line: C.line, pillBg: "#F1F0EC", pillFg: "#3d4048" },
  good: { bg: "#F0FDF4", line: "#BBF7D0", pillBg: "#DCFCE7", pillFg: "#166534" },
};
const BAND = { comfortable: ["#DCFCE7", "#166534"], tight: ["#FFEDD5", "#9A3412"], heavy: ["#FEE2E2", "#B91C1C"] };
const OUT = { ready: ["#DCFCE7", "#14532D"], fix: ["#FFEDD5", "#7C2D12"], hold: ["#FEE2E2", "#991B1B"] };
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString("en-MY");
const FONT = "var(--xd-font-body, Outfit, system-ui, sans-serif)";
const EMPTY = { dep: 10, years: 7, pay: "", commit: "" };

export default function LoanCheckLinkPage() {
  const { token } = useParams();
  // NEWS-4: the seller trying the link on themselves (their practice lead).
  const practice = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("practice") === "1";
  const [info, setInfo] = useState(null); // { status, seller, car, lang }
  const [lang, setLang] = useState("ms");
  const [screen, setScreen] = useState("intro");
  const [consent, setConsent] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [a, setA] = useState(EMPTY);
  const [captcha, setCaptcha] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const stamped = useRef(new Set());

  useEffect(() => {
    let off = false;
    publicClient.rpc("loan_check_link_get", { p_token: token }).then(({ data, error }) => {
      if (off) return;
      if (error || !data) { setInfo({ status: "invalid" }); return; }
      setInfo(data);
      if (data.lang === "en" || data.lang === "ms") setLang(data.lang);
    });
    return () => { off = true; };
  }, [token]);

  // What the salesman sees on the lead ("opened", "stopped at step 2"). Best
  // effort: a failed stamp never stops the buyer.
  const stamp = (step, extra = {}) => {
    if (stamped.current.has(step) && !extra.force) return;
    stamped.current.add(step);
    publicClient.rpc("loan_check_link_progress", { p_token: token, p_step: step, p_lang: lang, p_marketing: extra.marketing ?? null })
      .then(({ error }) => { if (error) console.warn("[loan link] progress:", error.message); });
  };
  useEffect(() => {
    if (info?.status === "open") stamp("opened");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info?.status]);

  const sellerName = info?.seller?.name || "";
  const t = useMemo(() => linkCopy(lang, sellerName), [lang, sellerName]);
  // The server sends the price AFTER the seller's rebate (LEAD-REBATE); the
  // rebate and the list price come along only to be shown.
  const price = Number(info?.car?.price) || 0;
  const rebate = Number(info?.car?.rebate) || 0;
  const listPrice = Number(info?.car?.list_price) || 0;
  const answers = useMemo(() => cleanLinkAnswers(a), [a]);
  const carBrand = info?.car?.brand || "";
  const carCondition = info?.car?.condition || "";
  const r = useMemo(() => linkResult(answers, { price, brand: carBrand, condition: carCondition }), [answers, price, carBrand, carCondition]);
  const set = (k, v) => setA((p) => ({ ...p, [k]: v }));
  const go = (s) => { setScreen(s); if (LINK_STEPS.includes(s) || s === "result") stamp(s); window.scrollTo?.(0, 0); };

  const send = async () => {
    if (sending) return;
    setSending(true); setSendError(false);
    try {
      const res = await fetch(apiUrl("/api/enquiry"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "loan_link", linkToken: token, answers, lang, marketing, token: captcha }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setScreen("sent");
    } catch (e) {
      console.error("[loan link] send failed:", e?.message);
      setSendError(true);
    } finally {
      setSending(false);
    }
  };

  const shell = (children, bar) => (
    <div style={{ minHeight: "100dvh", background: C.page, color: C.ink, fontFamily: FONT, display: "flex", justifyContent: "center" }}>
      <Helmet><title>{t.h1} | Drevo</title><meta name="robots" content="noindex, nofollow" /><html lang={lang} /></Helmet>
      <div style={{ width: "100%", maxWidth: 480, display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px 12px" }}>
          <img src="/drevo-logo-dark.png" width="688" height="120" alt="Drevo" style={{ height: 22, width: "auto" }} />
          <div role="group" aria-label="Language" style={{ display: "flex", background: C.chip, borderRadius: 999, padding: 3, gap: 2 }}>
            {[["en", "EN"], ["ms", "BM"]].map(([k, label]) => (
              <button key={k} type="button" aria-pressed={lang === k} onClick={() => setLang(k)}
                style={{ minWidth: 44, height: 32, border: 0, borderRadius: 999, background: lang === k ? C.ink : "transparent", color: lang === k ? "#fff" : C.sec, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                {label}
              </button>
            ))}
          </div>
        </header>
        {practice && (
          <p role="note" style={{ margin: "0 20px 12px", padding: "10px 12px", borderRadius: 12, background: "#E8F0FE", color: "#1E3A8A", fontSize: 13, lineHeight: 1.45 }}>
            <strong>{lang === "en" ? "Step 5 of 5 · practice" : "Langkah 5 daripada 5 · latihan"}</strong><br />
            {lang === "en" ? "You're the buyer now. Answer like a buyer would, then go back to Drevo and watch your lead card." : "Kali ini, jadi pembeli. Jawab seperti pembeli, kemudian kembali ke Drevo dan lihat kad lead."}
          </p>
        )}
        <main style={{ flex: 1, padding: "0 20px 24px" }}>{children}</main>
        {bar}
      </div>
    </div>
  );

  // After sending (or on a finished link): reply to the seller while still keen.
  // Through /api/wa by the seller's page name: the number never reaches this page.
  // CHAT-FIXES (2026-12-21): opened from a Drevo chat card (?dari=chat), the last screen takes the buyer back to
  // that chat instead of out to WhatsApp; the chat card then shows "Semakan selesai" (useChatFlows re-reads on return).
  const fromChat = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("dari") === "chat";
  const waBtn = () => {
    if (fromChat) {
      return (
        <button type="button" onClick={() => (window.history.length > 1 ? window.history.back() : window.location.assign("/"))}
          style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 22, minHeight: 52, padding: "12px 22px", borderRadius: 12, border: `1.5px solid ${C.red}`, background: "#fff", color: C.red, fontSize: 16, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          {t.backToChat}
        </button>
      );
    }
    const sl = info?.seller;
    const href = sl?.slug && sl?.has_whatsapp ? sellerWaUrl({ slug: sl.slug, text: t.waText }) : null;
    if (!href) return null;
    return (
      <a href={href} target="_blank" rel="noopener noreferrer"
        onClick={() => trackEvent(null, "whatsapp_click", { salesman_slug: sl.slug, metadata: { source: "loan_link" } })}
        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 22, minHeight: 52, padding: "12px 22px", borderRadius: 14, background: C.red, color: "#fff", fontSize: 16, fontWeight: 700, textDecoration: "none" }}>
        {t.waSeller}
      </a>
    );
  };

  if (!info) return shell(<p style={{ color: C.sec, display: "flex", gap: 8, alignItems: "center", marginTop: 40 }}><Loader2 size={16} className="animate-spin" /> {t.loading}</p>);
  if (info.status !== "open" && screen !== "sent") {
    const done = info.status === "done";
    return shell(
      <div style={{ marginTop: 40, textAlign: "center" }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 10px" }}>{done ? t.doneTitle : t.badTitle}</h1>
        <p style={{ fontSize: 15, color: C.sec, lineHeight: 1.6, margin: 0 }}>{done ? t.doneBody : t.badBody}</p>
        {done && waBtn()}
      </div>,
    );
  }

  const idx = LINK_STEPS.indexOf(screen);
  const payKeys = ["earn", "job", ...(isSalaried(a) ? ["confirmed"] : [])];
  const recordKeys = ["late", "ccris", "history", "guarantor", "elsewhere"];
  const ready = screen === "intro" ? consent
    : screen === "pay" ? answers.pay >= 500 && payKeys.every((k) => a[k])
    : screen === "record" ? recordKeys.every((k) => a[k])
    : true;
  const next = { intro: "pay", pay: "record", record: "car", car: "result" }[screen];
  const prev = { pay: "intro", record: "pay", car: "record", result: "car" }[screen];
  const primaryLabel = { intro: t.start, pay: t.next, record: t.next, car: t.see, result: sending ? t.sending : t.send }[screen];
  const onPrimary = () => {
    if (screen === "intro") stamp("consent", { marketing, force: true });
    if (screen === "result") send(); else go(next);
  };

  const chips = (key, entries) => (
    <div key={key} style={{ marginBottom: 22 }}>
      <p style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 600, lineHeight: 1.4 }}>{t.q[key][0]}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {entries.map(([v, label]) => {
          const on = a[key] === v;
          return (
            <button key={String(v)} type="button" aria-pressed={on} onClick={() => set(key, v)}
              style={{ minHeight: 44, padding: "10px 16px", borderRadius: 12, border: `1.5px solid ${on ? C.ink : C.line}`, background: on ? C.ink : C.card, color: on ? "#fff" : C.ink, fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
              {label}
            </button>
          );
        })}
      </div>
      {key === "ccris" && <p style={{ margin: "8px 0 0", fontSize: 12.5, color: C.sec }}>{t.ccrisNote}</p>}
    </div>
  );
  const fromCopy = (key) => chips(key, Object.entries(t.q[key][1]));
  const moneyField = (key, label, hint) => (
    <label style={{ display: "block", marginBottom: 22 }}>
      <span style={{ display: "block", fontSize: 15, fontWeight: 600, marginBottom: 8 }}>{label}</span>
      <div style={{ display: "flex", alignItems: "center", background: C.card, border: `1.5px solid ${C.line}`, borderRadius: 12, padding: "0 14px" }}>
        <span style={{ color: C.sec, fontSize: 15, marginRight: 6 }}>RM</span>
        <input inputMode="numeric" value={a[key]} onChange={(e) => set(key, e.target.value.replace(/[^0-9,]/g, ""))}
          style={{ flex: 1, border: 0, outline: "none", background: "transparent", fontSize: 17, padding: "13px 0", fontFamily: "inherit", color: C.ink, minWidth: 0 }} />
      </div>
      {hint && <span style={{ display: "block", fontSize: 12.5, color: C.sec, marginTop: 6, lineHeight: 1.5 }}>{hint}</span>}
    </label>
  );

  const bar = screen !== "sent" && (
    <div style={{ position: "sticky", bottom: 0, background: C.page, borderTop: `1px solid ${C.line}`, padding: "12px 20px calc(12px + env(safe-area-inset-bottom))" }}>
      {screen === "result" && <Turnstile onToken={setCaptcha} action="enquiry" />}
      {sendError && <p role="alert" style={{ margin: "0 0 8px", fontSize: 13, color: "#B91C1C" }}>{t.sendFailed}</p>}
      <div style={{ display: "flex", gap: 10 }}>
        {prev && (
          <button type="button" onClick={() => go(prev)} style={{ height: 52, padding: "0 18px", borderRadius: 14, border: `1.5px solid ${C.line}`, background: C.card, color: C.ink, fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>{t.back}</button>
        )}
        <button type="button" disabled={!ready || sending} onClick={onPrimary}
          style={{ flex: 1, minHeight: 52, padding: "8px 14px", lineHeight: 1.25, borderRadius: 14, border: 0, background: ready ? C.red : "#E3E1DB", color: ready ? "#fff" : C.muted, fontSize: screen === "result" ? 14 : 15, fontWeight: 600, cursor: ready ? "pointer" : "default", fontFamily: "inherit" }}>
          {primaryLabel}
        </button>
      </div>
      <p style={{ margin: "8px 0 0", fontSize: 12, color: C.muted, textAlign: "center" }}>
        {screen === "pay" && answers.pay < 500 && a.pay ? t.payMin : screen === "result" ? t.noteSend : t.noteIntro}
      </p>
    </div>
  );

  const seller = info.seller || {};
  const car = info.car || {};

  if (screen === "sent") {
    return shell(
      <div style={{ marginTop: 48, textAlign: "center" }}>
        <span style={{ display: "inline-flex", width: 56, height: 56, borderRadius: 28, background: "#DCFCE7", alignItems: "center", justifyContent: "center", marginBottom: 16 }}><Check size={28} color="#166534" /></span>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 10px" }}>{t.sentTitle}</h1>
        <p style={{ fontSize: 15, color: C.sec, lineHeight: 1.6, margin: 0 }}>{t.sentBody}</p>
        {waBtn()}
      </div>,
    );
  }

  if (screen === "intro") {
    return shell(
      <>
        <div style={{ display: "flex", alignItems: "center", gap: 12, background: C.card, borderRadius: 16, padding: 14, border: `1px solid ${C.line}`, marginBottom: 18 }}>
          {seller.photo
            ? <img src={cdnImg(seller.photo, 112, 70)} alt="" width="56" height="56" style={{ width: 56, height: 56, borderRadius: 28, objectFit: "cover", flexShrink: 0 }} />
            : <span style={{ width: 56, height: 56, borderRadius: 28, background: C.chip, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 18, flexShrink: 0 }}>{(sellerName || "?").slice(0, 1).toUpperCase()}</span>}
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{sellerName}</p>
            <p style={{ margin: "2px 0 0", fontSize: 13, color: C.sec }}>{[t.role, seller.area].filter(Boolean).join(", ")}</p>
          </div>
        </div>
        <h1 style={{ fontSize: 26, lineHeight: 1.2, fontWeight: 700, margin: "0 0 10px", letterSpacing: "-0.01em" }}>{t.h1}</h1>
        <p style={{ fontSize: 15, color: C.sec, lineHeight: 1.6, margin: "0 0 20px" }}>{t.sub}</p>
        {car.label && (
          <div style={{ display: "flex", gap: 12, alignItems: "center", background: C.card, borderRadius: 16, padding: 12, border: `1px solid ${C.line}`, marginBottom: 22 }}>
            {car.photo
              ? <img src={cdnImg(car.photo, 200, 70)} alt="" width="84" height="62" style={{ width: 84, height: 62, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
              : <span style={{ width: 84, height: 62, borderRadius: 10, background: C.chip, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Car size={20} color={C.sec} /></span>}
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 12, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>{t.theCar}</p>
              <p style={{ margin: "2px 0 0", fontSize: 15, fontWeight: 600 }}>{car.label}</p>
              {price > 0 && <p style={{ margin: "2px 0 0", fontSize: 15, fontWeight: 700 }}>RM {fmt(price)}</p>}
              {price > 0 && rebate > 0 && listPrice > 0 && <p style={{ margin: "2px 0 0", fontSize: 12.5, color: C.sec }}>{t.rebateLine(`RM ${fmt(rebate)}`, `RM ${fmt(listPrice)}`)}</p>}
            </div>
          </div>
        )}
        {[[consent, setConsent, t.consent, t.required], [marketing, setMarketing, t.marketing, t.optional]].map(([on, setOn, text, tag], i) => (
          <label key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "14px 0", borderTop: `1px solid ${C.line}`, cursor: "pointer" }}>
            <input type="checkbox" checked={on} onChange={() => setOn(!on)} style={{ width: 22, height: 22, marginTop: 1, accentColor: C.ink, flexShrink: 0 }} />
            <span style={{ fontSize: 14, lineHeight: 1.55 }}>{text} <span style={{ color: i === 0 ? C.red : C.muted, fontWeight: 600 }}>{tag}</span></span>
          </label>
        ))}
        <button type="button" onClick={() => setShowNotice(!showNotice)} aria-expanded={showNotice}
          style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: 0, padding: "10px 0", color: C.ink, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
          <ShieldCheck size={16} /> {t.noticeLink} <ChevronDown size={15} style={{ transform: showNotice ? "rotate(180deg)" : "none" }} />
        </button>
        {showNotice && (
          <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14 }}>
            {t.notice.split("\n").map((line) => <p key={line} style={{ margin: "0 0 8px", fontSize: 13, color: C.sec, lineHeight: 1.6 }}>{line}</p>)}
          </div>
        )}
      </>,
      bar,
    );
  }

  const steps = idx >= 0 && (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        {[0, 1, 2].map((i) => <div key={i} style={{ flex: 1, height: 4, borderRadius: 4, background: i <= idx ? C.red : "#E3E1DB" }} />)}
      </div>
      <p style={{ margin: 0, fontSize: 13, color: C.sec }}>{t.stepOf(idx + 1)}</p>
      <h1 style={{ margin: "2px 0 0", fontSize: 24, fontWeight: 700 }}>{t.titles[idx]}</h1>
    </div>
  );

  if (screen === "pay") return shell(<>{steps}{moneyField("pay", t.pay)}{moneyField("commit", t.commit, t.commitHint)}{payKeys.map(fromCopy)}</>, bar);
  if (screen === "record") return shell(<>{steps}{recordKeys.map(fromCopy)}</>, bar);
  if (screen === "car") {
    return shell(
      <>
        {steps}
        {rebate > 0 && listPrice > 0 && (
          <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, marginBottom: 18 }}>
            <p style={{ margin: 0, fontSize: 13, color: C.sec }}>{t.afterRebate}</p>
            <p style={{ margin: "2px 0 0", fontSize: 18, fontWeight: 700 }}>RM {fmt(price)}</p>
            <p style={{ margin: "2px 0 0", fontSize: 12.5, color: C.sec }}>{t.rebateLine(`RM ${fmt(rebate)}`, `RM ${fmt(listPrice)}`)}</p>
          </div>
        )}
        {chips("dep", DEPOSIT_OPTIONS.map((p) => [p, `${p}% · RM ${fmt((price * p) / 100)}`]))}
        {chips("years", YEAR_OPTIONS.map((y) => [y, t.yrs(y)]))}
        <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14 }}>
          <p style={{ margin: 0, fontSize: 13, color: C.sec }}>{t.estMonthly}</p>
          <p style={{ margin: "2px 0 0", fontSize: 22, fontWeight: 700 }}>RM {fmt(r.monthly)}<span style={{ fontSize: 14, fontWeight: 500, color: C.sec }}>{t.perMonth}</span></p>
        </div>
      </>,
      bar,
    );
  }

  // RESULT
  const order = { red: 0, amber: 1, info: 2 };
  const flags = [...r.flags].sort((x, y) => order[x.tone] - order[y.tone]).map((f) => {
    const c = t.flags[f.key];
    const p = { ...f.params, dep: f.params.deposit != null ? fmt(f.params.deposit) : undefined };
    return { key: f.key, title: typeof c[0] === "function" ? c[0](p) : c[0], fix: typeof c[1] === "function" ? c[1](p) : c[1], pill: t.pills[f.tone], ...TONE[f.tone] };
  });
  if (!r.flags.some((f) => f.tone !== "info")) flags.push({ key: "nothing", title: t.nothing[0], fix: t.nothing[1], pill: t.pills.good, ...TONE.good });
  const out = t.outcome[r.outcome];
  const oc = OUT[r.outcome];
  const band = BAND[r.band] || BAND.comfortable;
  const pct = r.dsr == null ? null : Math.round(r.dsr * 100);

  return shell(
    <>
      <div style={{ background: C.ink, color: "#fff", borderRadius: 18, padding: "18px 18px 16px", marginBottom: 14 }}>
        <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.7)" }}>{t.estMonthly}</p>
        <p style={{ margin: "4px 0 0", fontSize: 30, fontWeight: 700, letterSpacing: "-0.01em" }}>RM {fmt(r.monthly)}<span style={{ fontSize: 15, fontWeight: 500, color: "rgba(255,255,255,0.7)" }}>{t.perMonth}</span></p>
        <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "rgba(255,255,255,0.7)" }}>{t.term(`RM ${fmt(r.deposit)}`, answers.years)}</p>
      </div>
      {pct != null && (
        <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 18, padding: 16, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{t.dsrLabel}</p>
            <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: band[0], color: band[1] }}>{t.bands[r.band]}</span>
          </div>
          <p style={{ margin: "6px 0 10px", fontSize: 30, fontWeight: 700 }}>{pct}%</p>
          <div style={{ position: "relative", height: 10, borderRadius: 5, display: "flex", overflow: "hidden" }}>
            <div style={{ width: "35%", background: "#BBF7D0" }} /><div style={{ width: "25%", background: "#FED7AA" }} /><div style={{ width: "40%", background: "#FECACA" }} />
          </div>
          <div style={{ position: "relative", height: 12 }}>
            <span style={{ position: "absolute", left: `${Math.min(99, Math.max(1, pct))}%`, top: 0, transform: "translateX(-50%)", width: 0, height: 0, borderLeft: "6px solid transparent", borderRight: "6px solid transparent", borderBottom: `8px solid ${C.ink}` }} />
          </div>
          <p style={{ margin: "2px 0 0", fontSize: 12.5, color: C.sec, lineHeight: 1.55 }}>{t.dsrExplain}</p>
        </div>
      )}
      <div style={{ background: oc[0], color: oc[1], borderRadius: 14, padding: "14px 16px", fontSize: 15, fontWeight: 700, marginBottom: 14 }}>
        {typeof out === "function" ? out(r.fixCount) : out}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 22 }}>
        {flags.map((f) => (
          <div key={f.key} style={{ background: f.bg, border: `1px solid ${f.line}`, borderRadius: 14, padding: 16 }}>
            <span style={{ display: "inline-block", fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: f.pillBg, color: f.pillFg, marginBottom: 8 }}>{f.pill}</span>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.4 }}>{f.title}</p>
            <p style={{ margin: "6px 0 0", fontSize: 14, color: "#3d4048", lineHeight: 1.6 }}>{f.fix}</p>
          </div>
        ))}
      </div>
      <h2 style={{ fontSize: 17, fontWeight: 700, margin: "0 0 10px" }}>{t.docsTitle}</h2>
      <ul style={{ listStyle: "none", padding: 0, margin: "0 0 22px", background: C.card, border: `1px solid ${C.line}`, borderRadius: 14 }}>
        {r.docs.map((d, i) => (
          <li key={d} style={{ display: "flex", gap: 10, alignItems: "center", padding: "12px 14px", borderTop: i ? `1px solid ${C.line}` : 0, fontSize: 14 }}>
            <span style={{ width: 22, height: 22, borderRadius: 11, background: C.chip, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 600, flexShrink: 0 }}>{i + 1}</span>
            {t.docs[d]}
          </li>
        ))}
      </ul>
      <p style={{ fontSize: 12.5, color: C.sec, lineHeight: 1.6, margin: 0 }}>{t.disclaimer}</p>
    </>,
    bar,
  );
}
