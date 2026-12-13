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
 * Same look as the buyer's loan check form (LoanCheckLinkPage.jsx, owner
 * 2026-12-12): warm light page, white cards, Outfit, the Drevo wordmark and an
 * EN | BM switch. The buyer meets both pages from the same salesman, so they
 * must read as one product. Colours = that page's `C` / `TONE`.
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

// The loan check form's palette (LoanCheckLinkPage.jsx C / TONE), kept in step by hand.
const C = {
  page: "#FAF9F6", ink: "#0f1115", sec: "#5b5f68", muted: "#8a8e96", line: "#E7E5DF", chip: "#ECEAE4",
  red: "#DC2626", card: "#FFFFFF", good: "#166534", goodFill: "#16A34A",
};
const FONT = "var(--xd-font-body, Outfit, system-ui, sans-serif)";
const TONE = {
  Approved:  { bg: "#F0FDF4", br: "#BBF7D0", pillBg: "#DCFCE7", pillFg: "#166534" },
  Declined:  { bg: "#FEF2F2", br: "#FECACA", pillBg: "#B91C1C", pillFg: "#FFFFFF" },
  Pending:   { bg: "#FFF7ED", br: "#FED7AA", pillBg: "#FFEDD5", pillFg: "#9A3412" },
  Submitted: { bg: C.card, br: C.line, pillBg: "#F1F0EC", pillFg: "#3d4048" },
};

const label = (s) => ({ margin: "0 0 10px", fontSize: 12, letterSpacing: "0.06em", textTransform: "uppercase", color: C.muted, fontWeight: 600, ...s });
const listBox = { listStyle: "none", padding: 0, margin: 0, background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, overflow: "hidden" };
const listRow = (i) => ({ display: "flex", alignItems: "center", gap: 11, padding: "12px 14px", borderTop: i ? `1px solid ${C.line}` : 0, fontSize: 14 });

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
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, padding: "60px 0", color: C.sec }}>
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
          <h1 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 700 }}>{t("ls.invalidTitle")}</h1>
          <p style={{ margin: 0, fontSize: 15, color: C.sec, lineHeight: 1.6 }}>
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
          <span style={{ fontSize: 16, fontWeight: 700, color: outstanding.length === 0 ? C.good : C.ink }}>
            {t("ls.docsReceived", { done: done.length, total: required.length })}
          </span>
          {outstanding.length === 0 && <span style={{ fontSize: 13, color: C.good }}>{t("ls.everythingIn")}</span>}
        </div>
        <div style={{ height: 6, borderRadius: 99, background: "#E3E1DB", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${pct}%`, background: outstanding.length === 0 ? C.goodFill : C.red, borderRadius: 99, transition: "width .3s" }} />
        </div>
      </div>

      {outstanding.length > 0 && (
        <section style={{ marginBottom: 20 }}>
          <p style={label()}>{t("ls.stillNeeded")}</p>
          <ul style={listBox}>
            {outstanding.map((k, i) => (
              <li key={k} style={listRow(i)}>
                <Circle size={18} style={{ color: C.muted, flexShrink: 0 }} />
                <span style={{ color: C.ink, fontWeight: 500 }}>{t(`ls.doc.${k}`)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {done.length > 0 && (
        <section style={{ marginBottom: 22 }}>
          <p style={label()}>{t("ls.received")}</p>
          <ul style={listBox}>
            {done.map((k, i) => (
              <li key={k} style={listRow(i)}>
                <span style={{ width: 22, height: 22, borderRadius: 11, background: "#DCFCE7", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Check size={13} style={{ color: C.good }} strokeWidth={3} />
                </span>
                <span style={{ color: C.sec }}>{t(`ls.doc.${k}`)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );

  const statusSection = attempts.length > 0 && (
    <section style={{ marginBottom: 22 }}>
      <p style={label()}>{t("ls.whereStands")}</p>

      <p style={{ margin: "0 0 12px", fontSize: 15, color: C.ink, lineHeight: 1.6 }}>
        {approved.length > 0
          ? <Trans i18nKey="ls.approvedBy" values={{ names: approved.map((a) => a.name).join(t("ls.and")) }} components={{ b: <strong style={{ color: C.good }} /> }} />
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
            <div key={`${a.name}-${i}`} style={{ padding: "14px 16px", borderRadius: 14, background: tone.bg, border: `1px solid ${tone.br}` }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 9, flexWrap: "wrap" }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: C.ink }}>{a.name}</span>
                <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, color: tone.pillFg, background: tone.pillBg }}>
                  {t(`ls.tone.${TONE[st] ? st : "Submitted"}`)}
                </span>
              </div>

              {/* Numbers only ever appear on an approval — the RPC strips them
                  from everything else, so nothing here can look like a quote. */}
              {st === "Approved" && a.monthly > 0 && (
                <p style={{ margin: "8px 0 0", fontSize: 14, color: "#3d4048", lineHeight: 1.55 }}>
                  <Trans i18nKey="ls.aboutMonthly" values={{ rm: rm(a.monthly) }} components={{ b: <strong style={{ color: C.ink }} /> }} />
                  {a.tenure ? t("ls.overYears", { n: a.tenure }) : ""}
                  {a.rate != null ? t("ls.atRate", { rate: Number(a.rate).toFixed(2), basis: rateLabel(a.rate_basis) }) : ""}
                  {a.loan_amount > 0 ? t("ls.financingAmt", { rm: rm(a.loan_amount) }) : ""}.
                </p>
              )}

              {a.reason && (
                <p style={{ margin: "7px 0 0", fontSize: 14, color: "#3d4048", lineHeight: 1.6 }}>{a.reason}</p>
              )}
            </div>
          );
        })}
      </div>

      {approved.length > 0 && (
        <p style={{ margin: "12px 0 0", fontSize: 12.5, color: C.sec, lineHeight: 1.6 }}>
          {t("ls.figuresNote")}
        </p>
      )}
    </section>
  );

  return (
    <Shell>
      <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet>

      <p style={label({ margin: "4px 0 6px" })}>
        {t("ls.eyebrow")}
      </p>
      <h1 style={{ margin: "0 0 8px", fontSize: 26, fontWeight: 700, letterSpacing: "-0.01em", color: C.ink, lineHeight: 1.2 }}>
        {firstName ? t("ls.titleName", { name: firstName }) : t("ls.titleNoName")}
      </h1>
      {row.car_model && (
        <p style={{ margin: "0 0 4px", fontSize: 15, color: C.sec, lineHeight: 1.6 }}>
          {t("ls.forCar", { car: row.car_model })}
          {row.loan_amount > 0 ? t("ls.financingLine", { rm: rm(row.loan_amount) }) : ""}
          {row.loan_tenure ? t("ls.over", { n: row.loan_tenure }) : ""}.
        </p>
      )}
      {/* Without this a page that has not moved in a week reads as broken. */}
      {updated && (
        <p style={{ display: "flex", alignItems: "center", gap: 5, margin: "0 0 22px", fontSize: 12.5, color: C.muted }}>
          <Clock size={12} /> {t("ls.updated", { when: updated })}
        </p>
      )}

      {docsFirst ? <>{docsSection}{statusSection}</> : <>{statusSection}{docsSection}</>}

      {waDigits.length >= 9 && (
        <a
          href={`https://wa.me/${waDigits.startsWith("6") ? waDigits : "6" + waDigits}?text=${encodeURIComponent(waMsg)}`}
          target="_blank" rel="noopener noreferrer"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
            minHeight: 52, padding: "12px 22px", borderRadius: 14, textDecoration: "none",
            background: C.red, color: "#fff", fontSize: 16, fontWeight: 700,
          }}
        >
          <MessageCircle size={17} /> {t("ls.message", { name: row.salesman_name?.split(" ")[0] || t("ls.yourSalesperson") })}
        </a>
      )}

      <div style={{ display: "flex", gap: 9, marginTop: 20, padding: 14, borderRadius: 14, background: C.card, border: `1px solid ${C.line}` }}>
        <ShieldCheck size={16} style={{ color: C.sec, flexShrink: 0, marginTop: 1 }} />
        <p style={{ margin: 0, fontSize: 13, color: C.sec, lineHeight: 1.6 }}>
          {t("ls.safety")}
        </p>
      </div>
    </Shell>
  );
}

function Shell({ children }) {
  // EN | BM like the loan check form. It switches the app language on this
  // device (the buyer's own phone), the same i18n the page already reads.
  const { i18n: inst } = useTranslation();
  const lang = String(inst.language || "en").startsWith("ms") ? "ms" : "en";
  return (
    <div style={{ minHeight: "100dvh", background: C.page, color: C.ink, fontFamily: FONT, display: "flex", justifyContent: "center" }}>
      <Helmet><html lang={lang} /></Helmet>
      <div style={{ width: "100%", maxWidth: 480, minWidth: 0, overflowWrap: "anywhere" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px 12px" }}>
          <img src="/drevo-logo-dark.png" width="688" height="120" alt="Drevo" style={{ height: 22, width: "auto" }} />
          <div role="group" aria-label="Language" style={{ display: "flex", background: C.chip, borderRadius: 999, padding: 3, gap: 2 }}>
            {[["en", "EN"], ["ms", "BM"]].map(([k, text]) => (
              <button key={k} type="button" aria-pressed={lang === k} onClick={() => inst.changeLanguage(k)}
                style={{ minWidth: 44, height: 32, border: 0, borderRadius: 999, background: lang === k ? C.ink : "transparent", color: lang === k ? "#fff" : C.sec, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                {text}
              </button>
            ))}
          </div>
        </header>
        <main style={{ padding: "4px 20px 48px" }}>{children}</main>
      </div>
    </div>
  );
}
