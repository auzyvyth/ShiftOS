// QUOTE-FROM-LEAD (owner, 2026-12-20: "move the quote tab in here ... send the quote, the
// already made quote, using the saved info that the live presentation already keeps").
// In the Premium lead panel, a lead saved from Live gets its quote in one tap: the car,
// variant and rebate from the lead, the deposit, years, rate and insurance from the Live
// line in its note (liveFiguresFromNote). Send on WhatsApp when the lead has a number, or
// copy the message for a TikTok DM. No Live line = this block does not show (the Quote tab
// is still there for any other quote).
//
// One quote per lead and figures: the token is kept on this device (the database stores only
// its hash), so a second tap reuses the same link and the panel can say how often the buyer
// opened it. A changed rebate makes a new quote.
import React, { useEffect, useState } from "react";
import { Send, Copy, Check, Loader2, Eye, Image as ImageIcon } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { SITE_URL } from "../../config/site";
import { liveFiguresFromNote, leadQuoteArgs } from "../../utils/liveLeads";
import { quoteFigures, quoteMessage, saveQuoteToken, fmtRM } from "../../utils/quoteMaths";
import { waLink } from "../../utils/thisWeek";
import { opensWhatsAppDirectly } from "../../utils/openWhatsApp";

const STORE = "xd_lead_quotes"; // { [leadId]: { key, id, token, text } }, this device only
const readStore = () => { try { return JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { return {}; } };
const writeStore = (leadId, v) => {
  try {
    const all = readStore();
    all[leadId] = v;
    // Keep the newest 200 leads.
    const keys = Object.keys(all);
    if (keys.length > 200) keys.slice(0, keys.length - 200).forEach((k) => delete all[k]);
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch { /* storage blocked: the link still goes out, just not remembered */ }
};

// onPoster(initial): opens the loan poster sheet (single, 2 in 1, 3 in 1) on these figures.
export default function LeadQuoteBlock({ lead, carLabel, userId, lang = "ms", PD, t, onPoster = null }) {
  const figs = liveFiguresFromNote(lead?.notes);
  const args = leadQuoteArgs(lead, figs);
  const key = args ? JSON.stringify(args) : "";
  const saved = lead?.id ? readStore()[lead.id] : null;
  const current = saved && saved.key === key ? saved : null;
  const [made, setMade] = useState(current);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const [opened, setOpened] = useState(null);
  useEffect(() => { setMade(current); setCopied(false); setManual(false); setErr(""); }, [lead?.id, key]); // eslint-disable-line react-hooks/exhaustive-deps
  // How often the buyer opened the link already sent (the seller's own row, RLS).
  useEffect(() => {
    setOpened(null);
    if (!made?.id) return undefined;
    let alive = true;
    supabase.from("quotes").select("opened_count").eq("id", made.id).maybeSingle()
      .then(({ data }) => { if (alive && data) setOpened(Number(data.opened_count) || 0); }, () => {});
    return () => { alive = false; };
  }, [made?.id]);
  if (!args) return null;

  const make = async () => {
    if (made) return made;
    const { data, error } = await supabase.rpc("create_quote", args);
    if (error || !data?.token) throw error || new Error("no_token");
    if (userId) saveQuoteToken(userId, data.id, data.token);
    const url = `${SITE_URL}/q/${data.token}`;
    const fx = quoteFigures({ price: Number(data.price) || 0, rebate: args.p_rebate, insurance: args.p_insurance, deposit: args.p_deposit, years: args.p_years, rate: args.p_rate, basis: args.p_basis });
    // The label the server priced (year, brand, model, variant), so a model card names its variant.
    const { data: q } = await supabase.from("quotes").select("car").eq("id", data.id).maybeSingle().then((r) => r, () => ({ data: null }));
    const text = quoteMessage({ lang, car: q?.car?.label || carLabel, monthly: fx.monthly, years: args.p_years, url, buyer: lead.buyer_name });
    const row = { key, id: data.id, token: data.token, text, monthly: fx.monthly, price: Number(data.price) || 0 };
    writeStore(lead.id, row);
    setMade(row);
    return row;
  };
  const failed = (e) => {
    console.error("leadQuote:", e);
    const m = String(e?.message || "");
    setErr(m.includes("too_many") ? t("tooMany") : m.includes("pick_variant") ? t("pickVariant") : m.includes("not_allowed") ? t("notAllowed") : t("err"));
  };
  const sendWa = async () => {
    setErr("");
    // Open the window inside the tap (pop-up blockers), then point it at WhatsApp.
    const w = made || opensWhatsAppDirectly() ? null : window.open("", "_blank");
    setBusy(true);
    try {
      const row = await make();
      const href = waLink(lead.phone, row.text);
      if (w) w.location.href = href; else window.open(href, "_blank");
    } catch (e) { if (w) w.close(); failed(e); } finally { setBusy(false); }
  };
  const copy = async () => {
    setErr("");
    setBusy(true);
    try {
      const row = await make();
      try { await navigator.clipboard.writeText(row.text); setCopied(true); setManual(false); setTimeout(() => setCopied(false), 2000); }
      catch { setManual(true); }
    } catch (e) { failed(e); } finally { setBusy(false); }
  };

  const hasPhone = !!waLink(lead.phone, "x");
  const btn = (primary) => ({
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, padding: "0 16px",
    borderRadius: 99, border: primary ? "none" : `1px solid ${PD.line}`, background: primary ? PD.accent : PD.raised,
    color: primary ? PD.onAccent : PD.text, fontSize: 14, fontWeight: 700, cursor: busy ? "default" : "pointer", fontFamily: "inherit", opacity: busy ? 0.6 : 1,
  });
  const working = [
    args.p_rebate > 0 ? t("rebate", { amount: fmtRM(args.p_rebate) }) : null,
    t("deposit", { amount: fmtRM(args.p_deposit) }),
    t("years", { count: args.p_years }),
    `${args.p_rate}% ${args.p_basis === "flat" ? "flat" : "EIR"}`,
    args.p_insurance > 0 ? t("insurance", { amount: fmtRM(args.p_insurance) }) : null,
  ].filter(Boolean).join(" · ");

  return (
    <div>
      <p style={{ margin: "0 0 8px", fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{t("title")}</p>
      <div style={{ padding: 14, borderRadius: 16, background: PD.raised }}>
        <p style={{ margin: 0, fontSize: 13, color: PD.textSec }}>{t("fromLive")}</p>
        <p style={{ margin: "4px 0 0", fontSize: 13.5, fontWeight: 600, color: PD.text, lineHeight: 1.45 }}>{working}</p>
        {made?.monthly > 0 && (
          <p style={{ margin: "6px 0 0", fontSize: 13, color: PD.text }}>{t("monthly", { amount: fmtRM(made.monthly), count: args.p_years })}</p>
        )}
        {opened !== null && (
          <p style={{ margin: "6px 0 0", fontSize: 12.5, color: opened > 0 ? PD.up : PD.textMuted, display: "flex", alignItems: "center", gap: 6 }}>
            <Eye size={13} />{opened > 0 ? t("opened", { count: opened }) : t("notOpened")}
          </p>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          {hasPhone && (
            <button type="button" className="lk-red" style={btn(true)} disabled={busy} onClick={sendWa}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}{made ? t("sendAgain") : t("send")}
            </button>
          )}
          <button type="button" style={btn(!hasPhone)} className={hasPhone ? undefined : "lk-red"} disabled={busy} onClick={copy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}{copied ? t("copied") : t("copy")}
          </button>
          {/* The same figures as a loan poster (owner, 2026-12-20): single, 2 in 1 or 3 in 1. */}
          {onPoster && (
            <button type="button" style={btn(false)} onClick={() => onPoster({
              ...(made?.price > 0 ? { price: made.price } : {}),
              deposit: args.p_deposit, rate: args.p_rate, basis: args.p_basis,
              rebate: args.p_rebate > 0 ? args.p_rebate : "", insurance: args.p_insurance > 0 ? args.p_insurance : "",
            })}>
              <ImageIcon size={15} />{t("poster")}
            </button>
          )}
        </div>
        {!hasPhone && <p style={{ margin: "8px 0 0", fontSize: 12, color: PD.textMuted, lineHeight: 1.45 }}>{t("noPhone")}</p>}
        {manual && made?.text && (
          <textarea readOnly value={made.text} onFocus={(e) => e.currentTarget.select()} rows={5}
            style={{ width: "100%", boxSizing: "border-box", marginTop: 10, padding: 10, borderRadius: 12, border: `1px solid ${PD.line}`, background: PD.card, color: PD.text, fontSize: 13, fontFamily: "inherit" }} />
        )}
        {err && <p style={{ margin: "8px 0 0", fontSize: 12.5, color: PD.accentText }}>{err}</p>}
      </div>
    </div>
  );
}
