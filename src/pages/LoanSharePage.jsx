import React, { useEffect, useState } from "react";
import { rateLabel } from '../utils/financing';
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { Check, Circle, MessageCircle, ShieldCheck, Loader2, Clock } from "lucide-react";
import { supabase } from "../supabaseClient";
import { useTranslation, Trans } from "react-i18next";
import i18n from "../i18n/config";

/*
 * What the buyer sees when their salesman sends them the loan link.
 *
 * It answers the two questions a buyer asks over and over by WhatsApp, so the
 * salesman answers them once: "what do you still need from me" and "which bank
 * said what". Every time an outcome is recorded in the loan desk this page
 * already says so — nobody has to be messaged.
 *
 * Read-only by design. The buyer cannot tick a document or change a status —
 * the salesman ticks a document when it is actually in hand, so the list can
 * never lie to them.
 *
 * Everything comes from the get_loan_share RPC, which is deliberately narrow:
 * no IC, no income, no commitments, no private notes. Rate and monthly are
 * stripped server-side from any bank that has not approved, because a monthly
 * figure against a bank that has not answered reads as a promise. Whoever holds
 * this URL is treated as the buyer, so the narrowing is in SQL, not here.
 *
 * Public marketplace surface, so it follows the dark public theme (DESIGN.md),
 * not the dealer dashboard's light one.
 */

// Must stay in step with DOC_SETS in components/loans/LoanDesk.jsx — the
// salesman's checklist and the buyer's must never show a different list.
const DOC_SETS = {
  "Salaried":      ["doc_ic_front", "doc_ic_back", "doc_payslip_1", "doc_payslip_2", "doc_payslip_3", "doc_epf", "doc_bank_statement"],
  "Self-employed": ["doc_ic_front", "doc_ic_back", "doc_ssm", "doc_bank_statement", "doc_tax_form"],
  "Commission":    ["doc_ic_front", "doc_ic_back", "doc_payslip_1", "doc_payslip_2", "doc_payslip_3", "doc_bank_statement", "doc_epf"],
};

const rm = (n) => "RM " + Math.round(Number(n) || 0).toLocaleString("en-MY");

// Postgres hands back "2026-08-26 16:58:53+00"; iOS Safari refuses the space.
const parseTs = (v) => {
  if (!v) return null;
  const d = new Date(String(v).replace(" ", "T"));
  return isNaN(d.getTime()) ? null : d;
};

const ago = (v) => {
  const t = i18n.t.bind(i18n);
  const d = parseTs(v);
  if (!d) return null;
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 2) return t("ls.justNow");
  if (mins < 60) return t("ls.minAgo", { n: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t("ls.hourAgo", { count: hrs });
  const days = Math.floor(hrs / 24);
  if (days === 1) return t("ls.yesterday");
  return t("ls.daysAgo", { n: days });
};

// An attempt saved before the status field existed is simply still waiting.
const attemptStatus = (a) => a?.status || "Submitted";

const TONE = {
  Approved:  { fg: "#4ade80", bg: "rgba(34,197,94,0.07)",  br: "rgba(34,197,94,0.2)" },
  Declined:  { fg: "#f87171", bg: "rgba(248,113,113,0.05)", br: "rgba(248,113,113,0.16)" },
  Pending:   { fg: "#fbbf24", bg: "rgba(251,191,36,0.05)",  br: "rgba(251,191,36,0.16)" },
  Submitted: { fg: "rgba(255,255,255,0.55)", bg: "rgba(255,255,255,0.03)", br: "rgba(255,255,255,0.09)" },
};

const label = (s) => ({ margin: "0 0 10px", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(255,255,255,0.4)", fontWeight: 700, ...s });

export default function LoanSharePage() {
  const { t } = useTranslation();
  const { token } = useParams();
  const [row, setRow] = useState(null);
  const [state, setState] = useState("loading"); // loading | ok | missing

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("get_loan_share", { p_token: token });
      if (cancelled) return;
      const r = Array.isArray(data) ? data[0] : data;
      if (error || !r) { console.error("get_loan_share:", error); setState("missing"); return; }
      setRow(r);
      setState("ok");
    })();
    return () => { cancelled = true; };
  }, [token]);

  if (state === "loading") {
    return (
      <Shell>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, padding: "60px 0", color: "rgba(255,255,255,0.5)" }}>
          <Loader2 size={16} style={{ animation: "lsspin 1s linear infinite" }} /> {t("ls.loading")}
        </div>
        <style>{`@keyframes lsspin{to{transform:rotate(360deg)}}`}</style>
      </Shell>
    );
  }

  if (state === "missing") {
    return (
      <Shell>
        <div style={{ textAlign: "center", padding: "50px 0" }}>
          <p style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700, color: "#f3f4f6" }}>{t("ls.invalidTitle")}</p>
          <p style={{ margin: 0, fontSize: 13.5, color: "rgba(255,255,255,0.55)", lineHeight: 1.6 }}>
            {t("ls.invalidBody")}
          </p>
        </div>
      </Shell>
    );
  }

  const required = DOC_SETS[row.buyer_employment_type] || DOC_SETS.Salaried;
  const done = required.filter((k) => row[k]);
  const outstanding = required.filter((k) => !row[k]);
  const pct = Math.round((done.length / required.length) * 100);
  const firstName = (row.buyer_name || "").split(" ")[0];

  const attempts = Array.isArray(row.banks) ? row.banks : [];
  const approved = attempts.filter((a) => attemptStatus(a) === "Approved");
  const waiting = attempts.filter((a) => ["Submitted", "Pending"].includes(attemptStatus(a)));

  const waDigits = (row.salesman_whatsapp || "").replace(/\D/g, "");
  const waMsg = t("ls.waHi", { name: row.salesman_name ? ` ${row.salesman_name}` : "" });
  const updated = ago(row.updated_at);

  // Whichever half is actually waiting on someone goes first: documents while
  // the buyer still owes paperwork, bank progress once it is all in.
  const docsFirst = outstanding.length > 0;

  const docsSection = (
    <>
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 7 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: outstanding.length === 0 ? "#4ade80" : "#f3f4f6" }}>
            {t("ls.docsReceived", { done: done.length, total: required.length })}
          </span>
          {outstanding.length === 0 && <span style={{ fontSize: 12.5, color: "#4ade80" }}>{t("ls.everythingIn")}</span>}
        </div>
        <div style={{ height: 6, borderRadius: 99, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${pct}%`, background: outstanding.length === 0 ? "#22c55e" : "#3b82f6", borderRadius: 99, transition: "width .3s" }} />
        </div>
      </div>

      {outstanding.length > 0 && (
        <section style={{ marginBottom: 20 }}>
          <p style={label()}>{t("ls.stillNeeded")}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {outstanding.map((k) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 11, padding: "13px 14px", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.09)" }}>
                <Circle size={17} style={{ color: "rgba(255,255,255,0.28)", flexShrink: 0 }} />
                <span style={{ fontSize: 14, color: "#f3f4f6" }}>{t(`ls.doc.${k}`)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {done.length > 0 && (
        <section style={{ marginBottom: 22 }}>
          <p style={label()}>{t("ls.received")}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {done.map((k) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 11, padding: "11px 14px", borderRadius: 12, background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.18)" }}>
                <Check size={16} style={{ color: "#4ade80", flexShrink: 0 }} strokeWidth={3} />
                <span style={{ fontSize: 13.5, color: "rgba(255,255,255,0.6)" }}>{t(`ls.doc.${k}`)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );

  const statusSection = attempts.length > 0 && (
    <section style={{ marginBottom: 22 }}>
      <p style={label()}>{t("ls.whereStands")}</p>

      <p style={{ margin: "0 0 12px", fontSize: 14.5, color: "#f3f4f6", lineHeight: 1.55 }}>
        {approved.length > 0
          ? <Trans i18nKey="ls.approvedBy" values={{ names: approved.map((a) => a.name).join(t("ls.and")) }} components={{ b: <strong style={{ color: "#4ade80" }} /> }} />
          : waiting.length > 0
            ? <>{waiting.length === attempts.length
                ? t("ls.sentTo", { count: attempts.length })
                : t("ls.stillWith", { count: waiting.length })}
                {t("ls.bankTime")}</>
            : <>{t("ls.noApproval")}</>}
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {attempts.map((a, i) => {
          const st = attemptStatus(a);
          const tone = TONE[st] || TONE.Submitted;
          return (
            <div key={`${a.name}-${i}`} style={{ padding: "13px 14px", borderRadius: 12, background: tone.bg, border: `1px solid ${tone.br}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
                <span style={{ fontSize: 14.5, fontWeight: 700, color: "#f3f4f6" }}>{a.name}</span>
                <span style={{ padding: "2px 9px", borderRadius: 99, fontSize: 11.5, fontWeight: 700, color: tone.fg, background: "rgba(0,0,0,0.25)", border: `1px solid ${tone.br}` }}>
                  {t(`ls.tone.${TONE[st] ? st : "Submitted"}`)}
                </span>
              </div>

              {/* Numbers only ever appear on an approval — the RPC strips them
                  from everything else, so nothing here can look like a quote. */}
              {st === "Approved" && a.monthly > 0 && (
                <p style={{ margin: "8px 0 0", fontSize: 13.5, color: "rgba(255,255,255,0.72)", lineHeight: 1.5 }}>
                  <Trans i18nKey="ls.aboutMonthly" values={{ rm: rm(a.monthly) }} components={{ b: <strong style={{ color: "#f3f4f6" }} /> }} />
                  {a.tenure ? t("ls.overYears", { n: a.tenure }) : ""}
                  {a.rate != null ? t("ls.atRate", { rate: Number(a.rate).toFixed(2), basis: rateLabel(a.rate_basis) }) : ""}
                  {a.loan_amount > 0 ? t("ls.financingAmt", { rm: rm(a.loan_amount) }) : ""}.
                </p>
              )}

              {a.reason && (
                <p style={{ margin: "7px 0 0", fontSize: 13, color: "rgba(255,255,255,0.6)", lineHeight: 1.55 }}>{a.reason}</p>
              )}
            </div>
          );
        })}
      </div>

      {approved.length > 0 && (
        <p style={{ margin: "12px 0 0", fontSize: 12, color: "rgba(255,255,255,0.4)", lineHeight: 1.55 }}>
          {t("ls.figuresNote")}
        </p>
      )}
    </section>
  );

  return (
    <Shell>
      <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet>

      <p style={{ margin: "0 0 6px", fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: "rgba(255,255,255,0.4)", fontWeight: 700 }}>
        {t("ls.eyebrow")}
      </p>
      <h1 style={{ margin: "0 0 6px", fontFamily: "'Bebas Neue',sans-serif", fontSize: 30, letterSpacing: "0.01em", color: "#fff", lineHeight: 1.1 }}>
        {firstName ? t("ls.titleName", { name: firstName }) : t("ls.titleNoName")}
      </h1>
      {row.car_model && (
        <p style={{ margin: "0 0 4px", fontSize: 13.5, color: "rgba(255,255,255,0.55)", lineHeight: 1.6 }}>
          {t("ls.forCar", { car: row.car_model })}
          {row.loan_amount > 0 ? t("ls.financingLine", { rm: rm(row.loan_amount) }) : ""}
          {row.loan_tenure ? t("ls.over", { n: row.loan_tenure }) : ""}.
        </p>
      )}
      {/* Without this a page that has not moved in a week reads as broken. */}
      {updated && (
        <p style={{ display: "flex", alignItems: "center", gap: 5, margin: "0 0 22px", fontSize: 11.5, color: "rgba(255,255,255,0.35)" }}>
          <Clock size={11} /> {t("ls.updated", { when: updated })}
        </p>
      )}

      {docsFirst ? <>{docsSection}{statusSection}</> : <>{statusSection}{docsSection}</>}

      {waDigits.length >= 9 && (
        <a
          href={`https://wa.me/${waDigits.startsWith("6") ? waDigits : "6" + waDigits}?text=${encodeURIComponent(waMsg)}`}
          target="_blank" rel="noopener noreferrer"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
            padding: "14px", borderRadius: 12, textDecoration: "none",
            background: "#dc2626", color: "#fff", fontSize: 14.5, fontWeight: 700,
          }}
        >
          <MessageCircle size={17} /> {t("ls.message", { name: row.salesman_name?.split(" ")[0] || t("ls.yourSalesperson") })}
        </a>
      )}

      <div style={{ display: "flex", gap: 9, marginTop: 20, padding: "12px 14px", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
        <ShieldCheck size={16} style={{ color: "rgba(255,255,255,0.4)", flexShrink: 0, marginTop: 1 }} />
        <p style={{ margin: 0, fontSize: 12, color: "rgba(255,255,255,0.5)", lineHeight: 1.6 }}>
          {t("ls.safety")}
        </p>
      </div>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div style={{ minHeight: "100vh", background: "#080C14", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "28px 18px 60px", overflowWrap: "anywhere", minWidth: 0 }}>
        <p style={{ margin: "0 0 26px", fontFamily: "'Bebas Neue',sans-serif", fontSize: 18, letterSpacing: "3px", color: "rgba(255,255,255,0.75)" }}>
          DREVO
        </p>
        {children}
      </div>
    </div>
  );
}
