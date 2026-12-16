import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { Loader2, Car, MessageCircle, ClipboardCheck } from "lucide-react";
import { supabase } from "../supabaseClient";
import { cdnImg } from "../utils/img";
import { sellerWaUrl } from "../utils/sellerWhatsApp";
import { trackEvent } from "../utils/analytics";
import { quoteFigures, fmtRM } from "../utils/quoteMaths";
import { QUOTE_COPY } from "../components/quote/quoteCopy";

/*
 * /q/:token (QUOTE-1, owner 2026-12-16). The buyer's monthly payment quote, sent by an advisor
 * from the Quote tab on WhatsApp.
 *
 * - The token is a password: it is hashed in the DB and only passed as an argument (quote_open).
 *   The page gets the car, the figures and the seller's public page facts; never a phone number,
 *   never who the advisor wrote it for.
 * - The monthly is worked out here from the stored figures with the same maths as Live
 *   (quoteFigures), so it matches what the advisor saw when sending.
 * - Opening counts once per browser tab (sessionStorage), so a reload is not a second open.
 *   The seller's own open does not count (the function checks the signed-in user).
 * - Both buttons go through /api/wa by the seller's page name: the number never reaches this page.
 *   The loan check button asks the seller for the real check link, which is tied to a lead
 *   (/semak-loan/:token), so the buyer answers it on their own phone after that.
 */

const C = { page: "#FAF9F6", ink: "#0f1115", sec: "#5b5f68", muted: "#8a8e96", line: "#E7E5DF", chip: "#ECEAE4", card: "#FFFFFF", wa: "#16a34a" };
const FONT = "var(--xd-font-body, Outfit, system-ui, sans-serif)";
const fmtDate = (iso, lang) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(lang === "en" ? "en-MY" : "ms-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
};

export default function QuotePage() {
  const { token } = useParams();
  const [info, setInfo] = useState(null); // { status, car, price, ..., seller } | { status: 'failed' }
  const [lang, setLang] = useState("ms");
  const t = QUOTE_COPY[lang];

  const load = useCallback(() => {
    let count = true;
    const key = `xd_q_open:${String(token || "").slice(0, 12)}`;
    try { count = !window.sessionStorage.getItem(key); } catch { /* storage blocked: count it */ }
    setInfo(null);
    supabase.rpc("quote_open", { p_token: token, p_count: count }).then(({ data, error }) => {
      if (error) { setInfo({ status: "failed" }); return; }
      if (data?.status === "open") { try { window.sessionStorage.setItem(key, "1"); } catch { /* ignore */ } }
      setInfo(data || { status: "invalid" });
    }, () => setInfo({ status: "failed" }));
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const shell = (children) => (
    <div style={{ minHeight: "100dvh", background: C.page, color: C.ink, fontFamily: FONT, display: "flex", justifyContent: "center" }}>
      <Helmet><title>{t.title} | Drevo</title><meta name="robots" content="noindex, nofollow" /><html lang={lang} /></Helmet>
      <div style={{ width: "100%", maxWidth: 480, display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px 12px" }}>
          <img src="/drevo-logo-dark.png" width="688" height="120" alt="Drevo" style={{ height: 22, width: "auto" }} />
          <div role="group" aria-label="Language" style={{ display: "flex", background: C.chip, borderRadius: 999, padding: 3, gap: 2 }}>
            {[["ms", "BM"], ["en", "EN"]].map(([k, label]) => (
              <button key={k} type="button" aria-pressed={lang === k} onClick={() => setLang(k)}
                style={{ minWidth: 44, height: 32, border: 0, borderRadius: 999, background: lang === k ? C.ink : "transparent", color: lang === k ? "#fff" : C.sec, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                {label}
              </button>
            ))}
          </div>
        </header>
        <main style={{ flex: 1, padding: "0 20px 28px" }}>{children}</main>
      </div>
    </div>
  );

  if (!info) return shell(<p style={{ color: C.sec, display: "flex", gap: 8, alignItems: "center", marginTop: 40 }}><Loader2 size={16} className="animate-spin" /></p>);
  if (info.status === "failed") {
    return shell(
      <div style={{ marginTop: 40 }}>
        <p style={{ fontSize: 16, margin: "0 0 14px" }}>{t.failed}</p>
        <button type="button" onClick={load} style={{ minHeight: 44, padding: "0 18px", borderRadius: 12, border: `1px solid ${C.line}`, background: C.card, fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", color: C.ink }}>{t.retry}</button>
      </div>,
    );
  }
  if (info.status !== "open") {
    return shell(
      <div style={{ marginTop: 40 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>{t.invalid}</h1>
        <p style={{ fontSize: 15, color: C.sec, margin: 0 }}>{t.invalidHint}</p>
      </div>,
    );
  }

  const car = info.car || {};
  const seller = info.seller || {};
  const sellerName = seller.name || t.seller;
  const f = quoteFigures(info);
  const carName = car.label || "";
  const canWa = !!(seller.slug && seller.has_whatsapp);
  const tap = (kind) => {
    supabase.rpc("quote_tap", { p_token: token, p_kind: kind }).then(() => {}, () => {});
    trackEvent(supabase, "whatsapp_click", { salesman_slug: seller.slug, car_name: carName || null, metadata: { source: kind === "loan" ? "quote_loan" : "quote" } });
  };
  const row = (label, value, opts = {}) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 0", borderTop: opts.top ? `1px solid ${C.ink}` : `1px solid ${C.line}`, fontWeight: opts.bold ? 700 : 400 }}>
      <span style={{ color: opts.bold ? C.ink : C.sec, fontSize: 14 }}>{label}</span>
      <span style={{ fontSize: 14, fontVariantNumeric: "tabular-nums" }}>{value}</span>
    </div>
  );
  const btn = { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52, padding: "12px 18px", borderRadius: 14, fontSize: 16, fontWeight: 700, textDecoration: "none", fontFamily: "inherit" };

  return shell(
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 12, background: C.card, borderRadius: 16, padding: 12, border: `1px solid ${C.line}`, marginBottom: 14 }}>
        {seller.photo
          ? <img src={cdnImg(seller.photo, 96, 70)} alt="" width="48" height="48" style={{ width: 48, height: 48, borderRadius: 24, objectFit: "cover", flexShrink: 0 }} />
          : <span style={{ width: 48, height: 48, borderRadius: 24, background: C.chip, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 17, flexShrink: 0 }}>{sellerName.slice(0, 1).toUpperCase()}</span>}
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{sellerName}</p>
          {seller.area && <p style={{ margin: "2px 0 0", fontSize: 13, color: C.sec }}>{seller.area}</p>}
        </div>
      </div>

      {car.photo
        ? <img src={cdnImg(car.photo, 960, 72)} alt={carName} width="960" height="600" style={{ width: "100%", height: "auto", aspectRatio: "16 / 10", objectFit: "cover", borderRadius: 16, display: "block", marginBottom: 12, background: C.chip }} />
        : <div style={{ width: "100%", aspectRatio: "16 / 10", borderRadius: 16, background: C.chip, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}><Car size={36} color={C.sec} /></div>}
      <h1 style={{ fontSize: 21, lineHeight: 1.25, fontWeight: 700, margin: "0 0 14px" }}>{carName}</h1>

      <div style={{ background: C.ink, color: "#fff", borderRadius: 18, padding: "18px 18px 16px", marginBottom: 14 }}>
        <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.72)" }}>{t.title}</p>
        <p style={{ margin: "4px 0 0", fontSize: 32, fontWeight: 700, letterSpacing: "-0.01em" }}>{fmtRM(f.monthly)} <span style={{ fontSize: 15, fontWeight: 500, color: "rgba(255,255,255,0.72)" }}>{t.perMonth}</span></p>
        <p style={{ margin: "6px 0 0", fontSize: 13, color: "rgba(255,255,255,0.72)" }}>{t.term(f.years, fmtRM(f.deposit))}</p>
      </div>

      <div style={{ display: "grid", gap: 10, marginBottom: 18 }}>
        {canWa && (
          <a href={sellerWaUrl({ slug: seller.slug, text: t.waText(carName) })} target="_blank" rel="noopener noreferrer" onClick={() => tap("wa")}
            style={{ ...btn, background: C.wa, color: "#fff" }}>
            <MessageCircle size={18} /> {t.wa(sellerName)}
          </a>
        )}
        {canWa && (
          <a href={sellerWaUrl({ slug: seller.slug, text: t.loanText(carName) })} target="_blank" rel="noopener noreferrer" onClick={() => tap("loan")}
            style={{ ...btn, background: C.card, color: C.ink, border: `1px solid ${C.line}` }}>
            <ClipboardCheck size={18} /> {t.loanCheck}
          </a>
        )}
        {canWa && <p style={{ margin: 0, fontSize: 12.5, color: C.muted, textAlign: "center" }}>{t.loanHint}</p>}
      </div>

      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: "12px 16px 6px", marginBottom: 14 }}>
        <p style={{ margin: "0 0 4px", fontSize: 12, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>{t.working}</p>
        {row(t.price, fmtRM(f.price))}
        {f.rebate > 0 && row(t.rebate, `- ${fmtRM(f.rebate)}`)}
        {f.insurance > 0 && row(t.insurance, `+ ${fmtRM(f.insurance)}`)}
        {row(t.deposit, `- ${fmtRM(f.deposit)}`)}
        {row(t.loan, fmtRM(f.loan), { bold: true, top: true })}
        <p style={{ margin: "4px 0 8px", fontSize: 13, color: C.sec }}>{t.rate(f.rate, f.basis, f.years)}</p>
      </div>

      {f.salary && (
        <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 14, marginBottom: 14 }}>
          <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5 }}>{t.salary(fmtRM(f.salary))}</p>
          <p style={{ margin: "6px 0 0", fontSize: 12.5, color: C.sec, lineHeight: 1.5 }}>{t.salaryRule}</p>
        </div>
      )}

      <p style={{ margin: "0 0 4px", fontSize: 12.5, color: C.sec, lineHeight: 1.5 }}>{t.bankNote}</p>
      <p style={{ margin: 0, fontSize: 12.5, color: C.muted }}>{t.madeOn(fmtDate(info.created_at, lang))}</p>
    </>,
  );
}
