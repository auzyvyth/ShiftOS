import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, MessageCircle, Send, Banknote, Pencil, ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../supabaseClient";
import { loanLinkState, docsMissing } from "../../utils/loanLinkState";
import { assessReadiness, QUESTIONS, isSalaried, appliedElsewhere } from "../../utils/loanReadiness";
import { buyerMessage } from "./loanCheckCopy";
import { useCardVariants, RebateAskSheet } from "../newcar/LeadVariantPick";
import { netOfRebate } from "../../utils/loanLinkSubmit";
import { openWhatsApp, opensWhatsAppDirectly } from "../../utils/openWhatsApp";

/*
 * LOANCHECK-1 v2 (2026-12-11), Salesman Premium, premiumDark only.
 * - LoanCardBlock: the loan line on a lead card (state, urgency, DSR, next step).
 * - LoanLinkPanel: the loan check section of the lead side panel: send the
 *   link, see how far the buyer got, the full result, the documents, consent.
 * State rules: src/utils/loanLinkState.js. Words: loanCheckCopy.js `link`.
 * Never an approval chance: DSR % + band, the bank decides.
 */

const rm = (n) => `RM ${Math.round(Number(n) || 0).toLocaleString("en-MY")}`;
const waNumber = (phone) => {
  const d = String(phone || "").replace(/\D/g, "");
  return d.length >= 9 ? (d.startsWith("6") ? d : `6${d}`) : "";
};

function Gauge({ dsr, PD, height = 6 }) {
  const pct = Math.min(99, Math.max(1, Math.round((dsr || 0) * 100)));
  return (
    <span aria-hidden="true" style={{ position: "relative", display: "flex", height, borderRadius: height, overflow: "hidden", background: PD.hover }}>
      <span style={{ width: "35%", background: "rgba(110,231,183,0.35)" }} />
      <span style={{ width: "25%", background: "rgba(255,255,255,0.14)" }} />
      <span style={{ width: "40%", background: "rgba(220,38,38,0.35)" }} />
      <span style={{ position: "absolute", left: `${pct}%`, top: -1, bottom: -1, width: 2, marginLeft: -1, background: PD.text, borderRadius: 1 }} />
    </span>
  );
}

const stateTone = (st, PD) => (
  st.state === "ready" ? PD.up : st.state === "hold" ? PD.accentText : st.state === "fix" ? PD.text : PD.textSec
);

function Dot({ st, PD }) {
  const base = { width: 9, height: 9, borderRadius: "50%", flexShrink: 0, boxSizing: "border-box" };
  if (st.state === "ready") return <span aria-hidden="true" style={{ ...base, background: PD.up }} />;
  if (st.state === "hold") return <span aria-hidden="true" style={{ ...base, background: PD.accent }} />;
  if (st.state === "fix") return <span aria-hidden="true" style={{ ...base, border: `2px solid ${PD.accent}` }} />;
  return <span aria-hidden="true" style={{ ...base, background: PD.textMuted, opacity: st.state === "waiting" ? 0.6 : 1 }} />;
}

function UrgencyTag({ urgency, L, PD }) {
  if (!urgency) return null;
  const now = urgency === "now";
  return (
    <span style={{ flexShrink: 0, fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: now ? PD.accent : "transparent", color: now ? PD.onAccent : PD.accentText, boxShadow: now ? "none" : `inset 0 0 0 1px ${PD.accentText}` }}>
      {L.urgency[urgency]}
    </span>
  );
}

const stateWord = (st, L) => (st.state === "fix" ? L.state.fix(st.fixCount || 1) : L.state[st.state]);
const metaLine = (st, L, timeAgo) => {
  const m = st.meta || {};
  const w = m.at ? timeAgo(new Date(m.at).toISOString()) : "";
  if (m.kind === "stopped") return L.meta.stopped(w, m.step ? L.step[m.step] : null);
  return L.meta[m.kind]?.(w) || "";
};

export function LoanCardBlock({ check, lead, lc, PD, timeAgo, onOpen }) {
  const L = lc.link;
  const st = loanLinkState(check, lead);
  if (!st) return null;
  const away = check?.outcome ? appliedElsewhere(check.answers) : null;
  return (
    <button onClick={onOpen}
      style={{ width: "100%", display: "block", textAlign: "left", background: PD.raised, border: "none", borderRadius: PD.radius.row, padding: "10px 12px", marginBottom: 12, cursor: "pointer", fontFamily: "inherit" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Dot st={st} PD={PD} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 600, color: stateTone(st, PD), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{stateWord(st, L)}</span>
        <UrgencyTag urgency={st.urgency} L={L} PD={PD} />
      </span>
      {st.dsr != null && (
        <span style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: PD.text, fontVariantNumeric: "tabular-nums" }}>{Math.round(st.dsr * 100)}%</span>
          <span style={{ flex: 1, minWidth: 40 }}><Gauge dsr={st.dsr} PD={PD} /></span>
          <span style={{ fontSize: 11, color: st.band === "heavy" ? PD.accentText : PD.textSec, whiteSpace: "nowrap" }}>{L.band[st.band]}</span>
        </span>
      )}
      {away && (
        <span style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: PD.accentText, marginTop: 8 }}>{L.elsewhere[away][0]}</span>
      )}
      <span style={{ display: "block", fontSize: 11, color: PD.textMuted, marginTop: 6 }}>{metaLine(st, L, timeAgo)}</span>
      <span style={{ display: "block", fontSize: 11.5, color: PD.textSec, marginTop: 2 }}>{L.next[st.next]}</span>
    </button>
  );
}

const ANSWER_KEYS = [...QUESTIONS.income.map((q) => q.key), ...QUESTIONS.credit.map((q) => q.key)];

export function LoanLinkPanel({ lead, check, lc, PD, timeAgo, dateLocale, sellerName, carLabel: baseLabel, carPrice: basePrice, variantCardId, onReprice, onSaveRebate, onRowChange, onInPerson, onStartApplication, applyLabel = null, appWord = null, practice = false, onLinkMade = null }) {
  const L = lc.link;
  // LEAD-VARIANT: on a new-car model card the price is the picked variant's
  // (seller's zone), never the card's "from" price. No pick = no link.
  const vr = useCardVariants(variantCardId || null, lead.new_car_model_id);
  const needVariant = !!variantCardId && vr.needs && !vr.picked;
  const carLabel = vr.picked && baseLabel ? `${baseLabel.replace(/\s+$/, "")} ${vr.picked.variant}`.trim() : baseLabel;
  // LEAD-REBATE: the rebate on the lead comes off first (same rule as the server).
  const carPrice = netOfRebate(vr.picked ? vr.picked.price : basePrice, lead.car_rebate);
  const st = loanLinkState(check, lead);
  const [token, setToken] = useState(null);
  const [making, setMaking] = useState(false);
  const [msgLang, setMsgLang] = useState(check?.buyer_lang || "ms");
  const [savingDoc, setSavingDoc] = useState(null);
  const phone = waNumber(lead.phone);
  const firstName = String(lead.buyer_name || "").trim().split(/\s+/)[0] || "";
  // NEWS-4: the seller's practice lead marks the buyer page "practice" (?practice=1).
  const linkFor = (t) => `${window.location.origin}/semak-loan/${t}${practice ? "?practice=1" : ""}`;
  const url = token ? linkFor(token) : "";
  const hasResult = !!check?.outcome;
  // LEAD-VARIANT: a check finished on another price (the variant was picked or
  // changed afterwards) is re-worked on the picked variant's price, once.
  const repriced = useRef(null);
  const newPrice = vr.picked ? netOfRebate(vr.picked.price, lead.car_rebate) : null;
  useEffect(() => {
    if (!hasResult || !newPrice || !onReprice || Number(check?.answers?.price) === Number(newPrice)) return;
    const key = `${check.id}:${newPrice}`;
    if (repriced.current === key) return;
    repriced.current = key;
    onReprice(newPrice);
  }, [hasResult, newPrice, check?.id, check?.answers?.price, onReprice]);
  const answers = useMemo(() => check?.answers || {}, [check?.answers]);
  const result = useMemo(() => (hasResult ? assessReadiness({ ...answers, eir: answers.eir || 6.5 }) : null), [hasResult, answers]);
  const docs = check?.docs?.length ? check.docs : [];
  const received = check?.docs_received || [];
  const missing = docsMissing(docs, received);
  const fmtDate = (v) => (v ? new Date(v).toLocaleDateString(dateLocale, { day: "numeric", month: "short", year: "numeric" }) : "");
  const linkMsg = (lang, link = url) => (lang === "en" ? L.linkMsg : L.linkMsgMs)(firstName, sellerName, link, carLabel);
  const waUrl = (text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  // A finished check is replaced only after the seller says so (it clears the
  // buyer's answers and result: migration 20261212d).
  const [confirmReplace, setConfirmReplace] = useState(false);

  const reload = async () => {
    const { data } = await supabase.from("loan_checks").select("*").eq("lead_id", lead.id).maybeSingle();
    if (data) onRowChange(data);
  };

  // ONE tap: make the link and open WhatsApp with the message. The WhatsApp tab
  // is opened INSIDE the tap and pointed at wa.me once the link exists: a tab
  // opened after the wait is blocked by the browser. No phone = link only.
  // LEAD-REBATE: a new-car lead with no rebate is asked once before sending
  // ("Kereta ni ada rebat?"). "No rebate" holds for this panel only.
  const [askRebate, setAskRebate] = useState(false);
  const [noRebate, setNoRebate] = useState(false);
  const listPrice = !variantCardId ? null : vr.picked ? vr.picked.price : !vr.needs && vr.variants.length === 1 ? vr.variants[0].price : null;
    // The practice lead (NEWS-4, now on model cards too) never asks: one less screen in the walkthrough.
  const shouldAskRebate = !practice && !!onSaveRebate && listPrice > 0 && !lead.car_rebate && !noRebate;

  const makeLink = async (opts = {}) => {
    if (making || needVariant) return;
    if (hasResult && !confirmReplace) { setConfirmReplace(true); return; }
    if (shouldAskRebate && !opts.rebateAnswered) { setAskRebate(true); return; }
    setAskRebate(false);
    setConfirmReplace(false);
    // Opened inside the tap (popup blockers), filled once the link exists.
    const direct = opensWhatsAppDirectly();
    const win = phone && !direct ? window.open("", "_blank") : null;
    setMaking(true);
    if (opts.rebate) {
      const saved = await onSaveRebate(opts.rebate, listPrice);
      if (!saved) { setMaking(false); win?.close(); return; }
    }
    const { data, error } = await supabase.rpc("loan_check_link_create", {
      p_lead_id: lead.id, p_car_label: carLabel || null, p_price: Number(carPrice) || null,
    });
    setMaking(false);
    if (error || !data) {
      const m = error?.message || "";
      win?.close();
      toast.error(m.includes("pick_variant") ? L.pickVariant : m.includes("no_car") ? L.noCar : m.includes("too_many") ? L.tooMany : L.failed);
      return;
    }
    setToken(data);
    if (win) {
      win.opener = null;
      win.location.href = waUrl(linkMsg(msgLang, linkFor(data)));
    } else if (phone && direct) {
      openWhatsApp(waUrl(linkMsg(msgLang, linkFor(data))));
    }
    onLinkMade?.(linkFor(data));
    reload();
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(linkMsg(msgLang)); toast.success(L.copied); } catch { /* clipboard blocked */ }
  };
  const openWa = (text) => window.open(waUrl(text), "_blank", "noopener,noreferrer");

  const toggleDoc = async (d) => {
    if (!check?.id || savingDoc) return;
    const next = received.includes(d) ? received.filter((x) => x !== d) : [...received, d];
    setSavingDoc(d);
    const { data, error } = await supabase.from("loan_checks").update({ docs_received: next }).eq("id", check.id).select("*").maybeSingle();
    setSavingDoc(null);
    if (error || !data) { toast.error(L.failed); return; }
    onRowChange(data);
  };

  const docMsg = hasResult ? buyerMessage(check.buyer_lang || msgLang, {
    name: lead.buyer_name ? String(lead.buyer_name).trim() : "",
    car: carLabel, docs: missing, flags: result?.flags || [], seller: sellerName,
  }) : "";

  const label = { margin: "0 0 6px", fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" };
  const row = { background: PD.raised, borderRadius: PD.radius.row, padding: "11px 12px" };
  const pillBtn = (primary) => ({
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 12.5, fontWeight: 600, padding: "9px 14px",
    borderRadius: 99, border: "none", cursor: "pointer", fontFamily: "inherit",
    background: primary ? PD.accent : PD.hover, color: primary ? PD.onAccent : PD.text,
  });
  const langSwitch = (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, color: PD.textMuted }}>
      {L.msgLang}
      <span style={{ display: "inline-flex", background: PD.hover, borderRadius: 99, padding: 2 }}>
        {[["ms", "BM"], ["en", "EN"]].map(([k, t]) => (
          <button key={k} type="button" aria-pressed={msgLang === k} onClick={() => setMsgLang(k)}
            style={{ border: "none", borderRadius: 99, padding: "3px 9px", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", background: msgLang === k ? PD.text : "transparent", color: msgLang === k ? PD.card : PD.textSec }}>{t}</button>
        ))}
      </span>
    </span>
  );

  // Send / resend the link: above everything until there is a result, then
  // below it (a finished check needs the result first, a new link rarely).
  const sendBlock = (
    <>
      {askRebate && (
        <RebateAskSheet listingId={variantCardId} variantId={lead.new_car_model_id} carLabel={carLabel} price={listPrice} PD={PD}
          labels={{ title: L.rebateAskTitle, sub: L.rebateAskSub, save: L.rebateAskSave, none: L.rebateAskNone, tooBig: L.rebateAskTooBig, after: L.rebateAskAfter, close: L.close }}
          onClose={() => setAskRebate(false)}
          onNone={() => { setNoRebate(true); makeLink({ rebateAnswered: true }); }}
          onSend={(n) => makeLink({ rebateAnswered: true, rebate: n })} />
      )}
      {!token && (
        <div style={row}>
          {!needVariant && !confirmReplace && <div style={{ marginBottom: 8 }}>{langSwitch}</div>}
          {confirmReplace ? (
            <>
              <p style={{ margin: "0 0 8px", fontSize: 12.5, color: PD.text, lineHeight: 1.5 }}>{L.resendConfirm(firstName)}</p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button onClick={() => makeLink()} disabled={making} style={pillBtn(true)}>
                  {making ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} {making ? L.making : L.resend}
                </button>
                <button onClick={() => setConfirmReplace(false)} style={pillBtn(false)}>{L.cancel}</button>
              </div>
            </>
          ) : (
            <>
              <button data-tour-id="loan-send" onClick={() => makeLink()} disabled={making || needVariant} className={st || needVariant ? undefined : "lk-red"} style={{ ...pillBtn(!st && !needVariant), width: "100%", opacity: making || needVariant ? 0.6 : 1, cursor: needVariant ? "default" : "pointer" }}>
                {making ? <Loader2 size={13} className="animate-spin" /> : phone ? <MessageCircle size={13} /> : <Send size={13} />} {making ? L.making : st ? L.resend : phone ? L.send : L.create}
              </button>
              <p style={{ margin: "8px 0 0", fontSize: 11.5, color: needVariant ? PD.accentText : PD.textMuted, lineHeight: 1.5 }}>{needVariant ? L.pickVariant : st ? L.resendNote : L.sendHint}</p>
            </>
          )}
        </div>
      )}
      {token && (
        <div style={{ ...row, display: "flex", flexDirection: "column", gap: 8 }}>
          <p style={{ margin: 0, fontSize: 12, color: PD.textSec, wordBreak: "break-all" }}>{url}</p>
          {langSwitch}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {phone && <button onClick={() => openWa(linkMsg(msgLang))} style={pillBtn(false)}><MessageCircle size={13} /> {L.whatsappAgain}</button>}
            <button onClick={copyLink} style={pillBtn(false)}><Copy size={13} /> {L.copy}</button>
          </div>
        </div>
      )}

    </>
  );

  // Timeline of the link (only for a link check).
  const timeline = check?.link_sent_at ? [
    ["sent", check.link_sent_at], ["opened", check.opened_at], ["consent", check.consent_at], ["done", check.completed_at],
  ] : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Status line */}
      {st && (
        <div style={{ ...row, display: "flex", alignItems: "center", gap: 8 }}>
          <Dot st={st} PD={PD} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: stateTone(st, PD) }}>{stateWord(st, L)}</span>
            <span style={{ display: "block", fontSize: 11, color: PD.textMuted, marginTop: 2 }}>{metaLine(st, L, timeAgo)} · {appWord || L.next[st.next]}</span>
          </span>
          <UrgencyTag urgency={st.urgency} L={L} PD={PD} />
        </div>
      )}

      {timeline && (
        <div style={{ ...row, display: "flex", justifyContent: "space-between", gap: 6 }}>
          {timeline.map(([k, at]) => (
            <span key={k} style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
              <span style={{ display: "inline-flex", width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", background: at ? PD.up : PD.hover }}>
                {at && <Check size={11} color={PD.card} strokeWidth={3} />}
              </span>
              <span style={{ display: "block", fontSize: 10.5, color: at ? PD.textSec : PD.textMuted, marginTop: 4 }}>{L.timeline[k]}</span>
              <span style={{ display: "block", fontSize: 10, color: PD.textMuted }}>{at ? timeAgo(at) : "—"}</span>
            </span>
          ))}
        </div>
      )}

      {!hasResult && sendBlock}

      {/* The result */}
      {hasResult && result && (
        <>
          <div style={{ ...row, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <span>
              <span style={{ display: "block", fontSize: 11, color: PD.textMuted }}>{L.monthly}</span>
              <span style={{ display: "block", fontSize: 18, fontWeight: 700, color: PD.text, fontVariantNumeric: "tabular-nums" }}>{rm(check.monthly ?? result.monthly)}</span>
              <span style={{ display: "block", fontSize: 11, color: PD.textMuted }}>{L.depositYears(answers.dep ?? 0, answers.years ?? 7)}</span>
            </span>
            {st?.dsr != null && (
              <span>
                <span style={{ display: "block", fontSize: 11, color: PD.textMuted }}>{L.dsr}</span>
                <span style={{ display: "block", fontSize: 18, fontWeight: 700, color: st.band === "heavy" ? PD.accentText : PD.text, fontVariantNumeric: "tabular-nums" }}>{Math.round(st.dsr * 100)}% <span style={{ fontSize: 11, fontWeight: 500, color: PD.textSec }}>{L.band[st.band]}</span></span>
                <span style={{ display: "block", marginTop: 6 }}><Gauge dsr={st.dsr} PD={PD} /></span>
              </span>
            )}
          </div>

          {/* ELSEWHERE-1: already applied with another dealer, above everything else. */}
          {appliedElsewhere(answers) && (
            <div style={{ ...row, padding: "10px 12px", boxShadow: `inset 0 0 0 1px ${PD.accent}` }}>
              <span style={{ display: "inline-block", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, marginBottom: 6, background: PD.accent, color: PD.onAccent }}>
                {L.elsewherePill}
              </span>
              <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: PD.text }}>{L.elsewhere[appliedElsewhere(answers)][0]}</span>
              <span style={{ display: "block", fontSize: 12, color: PD.textSec, marginTop: 3, lineHeight: 1.5 }}>{L.elsewhere[appliedElsewhere(answers)][1]}</span>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {[...result.flags].sort((a, b) => ({ red: 0, amber: 1, info: 2 }[a.tone] - { red: 0, amber: 1, info: 2 }[b.tone])).map((f) => {
              const c = lc.flags[f.key];
              const p = { ...f.params };
              return (
                <div key={f.key} style={{ ...row, padding: "10px 12px" }}>
                  <span style={{ display: "inline-block", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, marginBottom: 6,
                    background: f.tone === "red" ? PD.accent : "transparent", color: f.tone === "red" ? PD.onAccent : f.tone === "amber" ? PD.accentText : PD.textSec,
                    boxShadow: f.tone === "amber" ? `inset 0 0 0 1px ${PD.accentText}` : f.tone === "info" ? `inset 0 0 0 1px ${PD.line}` : "none" }}>
                    {L.tone[f.tone]}
                  </span>
                  <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: PD.text }}>{c.title(p)}</span>
                  <span style={{ display: "block", fontSize: 12, color: PD.textSec, marginTop: 3, lineHeight: 1.5 }}>{c.fix(p)}</span>
                </div>
              );
            })}
            {!result.flags.some((f) => f.tone !== "info") && (
              <div style={{ ...row, padding: "10px 12px" }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: PD.up }}>{L.noIssues}</span>
              </div>
            )}
          </div>

          {/* Their answers */}
          <div>
            <p style={label}>{L.answers}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 1, borderRadius: PD.radius.row, overflow: "hidden" }}>
              {[[L.pay, answers.pay ? rm(answers.pay) : "—"], [L.commit, rm(answers.commit)],
                ...ANSWER_KEYS.filter((k) => (k !== "confirmed" || isSalaried(answers)) && (k !== "elsewhere" || answers.elsewhere)).map((k) => [lc.q[k], lc.o[k]?.[answers[k]] || "—"])].map(([q, v]) => (
                <div key={q} style={{ display: "flex", gap: 10, padding: "8px 12px", background: PD.raised, fontSize: 12 }}>
                  <span style={{ flex: 1, minWidth: 0, color: PD.textMuted }}>{q}</span>
                  <span style={{ flexShrink: 0, maxWidth: "45%", textAlign: "right", color: PD.text, fontWeight: 600 }}>{v}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Documents */}
          {docs.length > 0 && (
            <div>
              <p style={label}>{L.docs(docs.length - missing.length, docs.length)}</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 1, borderRadius: PD.radius.row, overflow: "hidden" }}>
                {docs.map((d) => {
                  const have = received.includes(d);
                  return (
                    <button key={d} onClick={() => toggleDoc(d)} disabled={!!savingDoc} aria-pressed={have}
                      style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", background: PD.raised, border: "none", textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}>
                      <span style={{ width: 18, height: 18, borderRadius: 5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: have ? PD.up : "transparent", boxShadow: have ? "none" : `inset 0 0 0 1.5px ${PD.textMuted}` }}>
                        {savingDoc === d ? <Loader2 size={10} className="animate-spin" color={PD.text} /> : have && <Check size={12} color={PD.card} strokeWidth={3} />}
                      </span>
                      <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: have ? PD.textMuted : PD.text, textDecoration: have ? "line-through" : "none" }}>{lc.docs[d]?.label || d}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Consent record (a link check only) */}
          {check.consent_at && (
            <div style={{ ...row, display: "flex", gap: 9, alignItems: "flex-start" }}>
              <ShieldCheck size={14} color={PD.textMuted} style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 11.5, color: PD.textSec, lineHeight: 1.6 }}>
                {L.consentGiven(fmtDate(check.consent_at))}<br />
                <span style={{ color: check.marketing_consent ? PD.textSec : PD.accentText }}>{check.marketing_consent ? L.marketingYes : L.marketingNo}</span><br />
                {check.delete_after && <span style={{ color: PD.textMuted }}>{L.deleteOn(fmtDate(check.delete_after))}</span>}
              </span>
            </div>
          )}

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {/* Already sent to a bank: the application is the one action (red),
                and it opens that application, not a blank form. */}
            {applyLabel ? (
              <button className="lk-red" onClick={() => onStartApplication(check)} style={pillBtn(true)}><Banknote size={13} /> {applyLabel}</button>
            ) : (<>
              {phone && missing.length > 0 && (
                <button className="lk-red" onClick={() => openWa(docMsg)} style={pillBtn(true)}><MessageCircle size={13} /> {L.requestDocs}</button>
              )}
              {check.outcome !== "hold" && (
                <button onClick={() => onStartApplication(check)} style={pillBtn(!phone || missing.length === 0)}><Banknote size={13} /> {L.startApp}</button>
              )}
            </>)}
          </div>
        </>
      )}

      {hasResult && sendBlock}

      <button onClick={onInPerson} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", padding: "2px 0", color: PD.textMuted, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>
        <Pencil size={11} /> {hasResult ? L.edit : L.inPerson}
      </button>
    </div>
  );
}
