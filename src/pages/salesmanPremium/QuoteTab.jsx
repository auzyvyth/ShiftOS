// Quote tab (QUOTE-1, owner 2026-12-16: "Build the Quote tab"). Premium only, hidden until
// DB_QUOTES (src/utils/quoteMaths.js) is on.
//
// The advisor picks one of their cars (a model card: a variant too), checks the rebate, deposit,
// years and rate, and sends a link on WhatsApp. The buyer's page (/q/:token) shows the same
// monthly, worked out by the same maths as Live (quoteFigures).
//
// Starting figures come from what the advisor already set up, so a quote takes seconds:
//   rebate:    their running brand deal for the model (page_site.promos), else the rebate typed in Live
//   insurance: the figure typed in Live, else the price list's premium, else the tariff estimate (NCD 0)
//   rate:      the rate set in Live for this car or its group
// Nothing here writes back to Live.
//
// Below the form: quotes sent, opened-with-no-WhatsApp first (the ones worth a follow-up).
// The link itself is kept only on this device (the database stores its hash), for "Copy link".
//
// LITE-TASTE (owner 2026-12-21, migration 20261226a): Lite opens this same tab in a sheet from a lead
// (pages/salesmanLite/LiteQuoteSheet.jsx) with `allowance` (my_plan_allowances): the line on top says how many of the
// month's free quotes are left, and create_quote refuses 'lite_quote_limit' when they are used up. `onQuoted` lets
// the sheet re-read the allowance. Premium passes neither and sees no change.
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Send, Copy, Check, MessageCircle, Eye, Clock, Loader2, RefreshCw } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { premiumDark as PD } from "../../theme/tokens";
import LiteAllowanceNote from "../../components/premium/LiteAllowanceNote";
import { useNewCarInfo } from "../../components/newcar/NewCarListingInfo";
import { useMyOffers } from "../../hooks/useMyOffers";
import { findOffer } from "../../utils/pageSite";
import { DEFAULT_EIR, LOCAL_NEW_EIR, isLocalNew } from "../../utils/financing";
import { carLabel, rebateKey, savedRebates, tenuresFor, rateWarning, RATE_MAX, clampRateInput, fmtRate } from "../../utils/liveMaths";
import { initialLiveRebates, initialLiveInsFigures, initialLiveCarRates, initialLiveRate, LIVE_RATE_LOCAL_KEY } from "../../components/live/liveCopy";
import { motorPremium, insuranceRegion } from "../../utils/motorInsurance";
import {
  quoteFigures, quoteProblem, depositFromPct, quoteStatus, sortQuotes, quoteMessage, fmtRM,
  QUOTE_TENURES, QUOTE_DEFAULT_YEARS, QUOTE_DEPOSITS, QUOTE_DEFAULT_DEPOSIT, QUOTE_LABEL_MAX,
  savedQuoteTokens, saveQuoteToken,
} from "../../utils/quoteMaths";
import Select from '../../components/popups/Select';
import { openWhatsApp, opensWhatsAppDirectly } from "../../utils/openWhatsApp";

const QUOTE_SELECT = "id, listing_id, variant_id, car, price, rebate, insurance, deposit, years, rate, basis, buyer_label, created_at, opened_count, first_opened_at, last_opened_at, wa_taps, loan_taps, last_tap_at";
const digits = (v, max = 7) => String(v ?? "").replace(/\D/g, "").slice(0, max);
const linkFor = (token) => `${window.location.origin}/q/${token}`;

const card = { background: PD.card, borderRadius: PD.radius.card, padding: 18, border: `1px solid ${PD.line}` };
const label = { display: "block", fontSize: 12.5, fontWeight: 600, color: PD.textSec, margin: "14px 0 6px" };
const input = { width: "100%", boxSizing: "border-box", height: 44, borderRadius: PD.radius.row, border: `1px solid ${PD.line}`, background: PD.raised, color: PD.text, padding: "0 12px", fontSize: 15, fontFamily: "inherit" };
const chip = (on) => ({ minHeight: 38, padding: "0 14px", borderRadius: PD.radius.pill, border: `1px solid ${on ? PD.accent : PD.line}`, background: on ? PD.accent : PD.raised, color: on ? PD.onAccent : PD.text, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" });
const hint = { margin: "6px 0 0", fontSize: 12, color: PD.textMuted };

export default function QuoteTab({ userId, myListings, isMobile, refreshKey, allowance = null, onQuoted = null, onUpgrade = null }) {
  const { t } = useTranslation();
  const q = (k, o) => t(`salesmanPremium.quote.${k}`, o);
  const cars = useMemo(() => (myListings || []).filter((c) => c && c.status !== "sold" && c.status !== "archived" && Number(c.selling_price) > 0), [myListings]);
  const [carId, setCarId] = useState("");
  const car = cars.find((c) => c.id === carId) || null;
  const isCard = !!(car?.new_car_model_id && !car?.new_car_unit);
  const info = useNewCarInfo(isCard ? car.id : null);
  const variants = useMemo(() => (isCard && Array.isArray(info?.variants) ? info.variants.filter((v) => v.price != null) : []), [isCard, info]);
  const [variantId, setVariantId] = useState("");
  const variant = variants.find((v) => v.model_id === variantId) || variants[0] || null;
  const { site } = useMyOffers(userId);

  // The figures the advisor can change. Re-seeded whenever the car or variant changes.
  const [rebate, setRebate] = useState("");
  const [rebateFrom, setRebateFrom] = useState(null); // 'deal' | 'live' | null
  const [insurance, setInsurance] = useState("");
  const [depPct, setDepPct] = useState(QUOTE_DEFAULT_DEPOSIT);
  const [depTyped, setDepTyped] = useState("");
  const [years, setYears] = useState(QUOTE_DEFAULT_YEARS);
  const [rate, setRate] = useState("");
  const [basis, setBasis] = useState("flat");
  const [buyer, setBuyer] = useState("");
  const [lang, setLang] = useState("ms");

  const shown = car ? (isCard && variant ? { ...car, _variantId: variant.model_id, selling_price: Number(variant.price) || 0, variant: variant.variant } : car) : null;
  const price = Number(shown?.selling_price) || 0;
  const tenures = shown ? tenuresFor(QUOTE_TENURES, shown) : QUOTE_TENURES;
  const seedKey = shown ? `${shown.id}:${shown._variantId || ""}` : "";

  useEffect(() => {
    if (!shown) return;
    // Rebate: running brand deal first (per variant when it has one), else Live's saved rebate.
    const offer = findOffer(site, shown.model);
    const dealAmt = offer ? Number(offer.vr?.[String(shown._variantId || "").toLowerCase()] ?? offer.rebate) || 0 : 0;
    const liveAmt = Number(initialLiveRebates(savedRebates)[rebateKey(shown)]) || 0;
    if (dealAmt > 0) { setRebate(String(dealAmt)); setRebateFrom("deal"); }
    else if (liveAmt > 0) { setRebate(String(liveAmt)); setRebateFrom("live"); }
    else { setRebate(""); setRebateFrom(null); }
    // Insurance: Live's typed figure, the price list's premium, else the tariff estimate. NCD 0.
    const typed = initialLiveInsFigures()[shown._variantId ? `${shown.id}:${shown._variantId}` : shown.id];
    const listed = Number(variant?.specs?.insurance_est) || 0;
    const est = motorPremium({ sumInsured: Number(shown.selling_price) || 0, cc: variant?.specs?.engine_cc ?? shown.engine_cc, ncd: 0, region: insuranceRegion(shown.state) });
    const ins = typed !== undefined && typed !== "" ? Number(typed) || 0 : listed > 0 ? listed : est ? est.total : 0;
    setInsurance(ins > 0 ? String(Math.round(ins)) : "");
    // Rate: this car's own Live rate, else its group's.
    const own = initialLiveCarRates()[shown.id];
    const group = isLocalNew(shown) ? initialLiveRate(LOCAL_NEW_EIR, RATE_MAX, LIVE_RATE_LOCAL_KEY) : initialLiveRate(DEFAULT_EIR, RATE_MAX);
    if (own && Number(own.r) > 0) { setRate(String(own.r)); setBasis(own.b === "flat" ? "flat" : "eir"); }
    else { setRate(String(group.eir)); setBasis(group.basis === "flat" ? "flat" : "eir"); }
    setDepTyped("");
    setDepPct(QUOTE_DEFAULT_DEPOSIT);
    const ts = tenuresFor(QUOTE_TENURES, shown);
    setYears(ts.includes(QUOTE_DEFAULT_YEARS) ? QUOTE_DEFAULT_YEARS : ts[ts.length - 1] || QUOTE_DEFAULT_YEARS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedKey, site]);

  const net = Math.max(0, price - (Number(rebate) || 0));
  const deposit = depTyped !== "" ? Number(depTyped) || 0 : depositFromPct(depPct, net);
  const f = quoteFigures({ price, rebate, insurance, deposit, years, rate, basis });
  // A model card waits for its variants, so the price sent is the one on screen.
  const problem = !car ? "pickCar" : isCard && !info ? "loadingVariants" : quoteProblem(f);
  const warn = rateWarning(rate, basis, years);

  // Sent quotes.
  const [quotes, setQuotes] = useState(null);
  const [tokens, setTokens] = useState(() => savedQuoteTokens(userId));
  const [loadErr, setLoadErr] = useState(false);
  const load = () => {
    setLoadErr(false);
    supabase.from("quotes").select(QUOTE_SELECT).eq("seller_id", userId).order("created_at", { ascending: false }).limit(100)
      .then(({ data, error }) => { if (error) setLoadErr(true); else setQuotes(data || []); }, () => setLoadErr(true));
  };
  // refreshKey changes when an "opened" alert arrives (SalesmanPremium), so the list follows it.
  useEffect(() => {
    if (userId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, refreshKey]);

  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState("");
  const [last, setLast] = useState(null); // { url, text } of the quote just made
  const [copied, setCopied] = useState("");

  const send = async () => {
    if (problem || sending) return;
    setSending(true); setSendErr(""); setLast(null);
    // Open the WhatsApp window inside the tap, so a pop-up blocker lets it through; it gets its
    // address once the link exists.
    const direct = opensWhatsAppDirectly();
    const w = direct ? null : window.open("", "_blank");
    try {
      const { data, error } = await supabase.rpc("create_quote", {
        p_listing_id: car.id, p_variant_id: isCard && variant ? variant.model_id : null,
        p_rebate: f.rebate, p_insurance: f.insurance, p_deposit: f.deposit, p_years: f.years,
        p_rate: f.rate, p_basis: f.basis, p_buyer_label: buyer.trim() || null,
      });
      if (error || !data?.token) throw new Error(error?.message || "no_token");
      saveQuoteToken(userId, data.id, data.token);
      setTokens(savedQuoteTokens(userId));
      const url = linkFor(data.token);
      // The monthly from the price the server used (the buyer's page works from that one).
      const fx = quoteFigures({ ...f, price: Number(data.price) > 0 ? Number(data.price) : f.price });
      const text = quoteMessage({ lang, car: carLabel(shown), monthly: fx.monthly, years: fx.years, url, buyer: buyer.trim() });
      const wa = `https://wa.me/?text=${encodeURIComponent(text)}`;
      setLast({ url, text, wa });
      if (w) w.location.href = wa; else if (direct) openWhatsApp(wa);
      setBuyer("");
      load();
      onQuoted?.();
    } catch (e) {
      if (w) w.close();
      const m = String(e?.message || "");
      if (m.includes("lite_quote_limit")) onQuoted?.();
      setSendErr(m.includes("lite_quote_limit") ? "liteLimit" : m.includes("too_many") ? "tooMany" : m.includes("not_allowed") ? "notAllowed" : m.includes("pick_variant") ? "pickVariant" : "sendFailed");
    } finally {
      setSending(false);
    }
  };

  const copy = (key, text) => {
    try { navigator.clipboard.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(""), 1800); }, () => {}); } catch { /* no clipboard */ }
  };

  const statusPill = (s, n) => {
    const tone = s === "opened" ? ["rgba(251,191,36,0.14)", "#fbbf24"] : s === "replied" ? ["rgba(110,231,183,0.14)", PD.up] : ["rgba(255,255,255,0.06)", PD.textSec];
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: PD.radius.pill, background: tone[0], color: tone[1], fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
        {s === "opened" ? <Eye size={12} /> : s === "replied" ? <MessageCircle size={12} /> : <Clock size={12} />}
        {q(`status.${s}`, { count: n })}
      </span>
    );
  };

  const sorted = sortQuotes(quotes || []);
  const chase = sorted.filter((x) => quoteStatus(x) === "opened").length;

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) minmax(0, 1fr)", alignItems: "start", color: PD.text }}>
      <section style={card} aria-labelledby="quote-make">
        <h2 id="quote-make" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{q("title")}</h2>
        <p style={{ margin: "4px 0 0", fontSize: 13.5, color: PD.textSec }}>{q("sub")}</p>
        {allowance && <div style={{ marginTop: 12 }}><LiteAllowanceNote allowance={allowance} onUpgrade={onUpgrade}
          colors={{ text: PD.text, sub: PD.textSec, line: Number(allowance.quotes_left) > 0 ? PD.line : PD.accent, link: PD.accentText }} /></div>}

        <label style={label} htmlFor="quote-car">{q("car")}</label>
        <Select id="quote-car" value={carId} onChange={(e) => { setCarId(e.target.value); setVariantId(""); setLast(null); }} style={input}>
          <option value="">{q("pickCar")}</option>
          {cars.map((c) => <option key={c.id} value={c.id}>{carLabel(c)}</option>)}
        </Select>
        {!cars.length && <p style={hint}>{q("noCars")}</p>}

        {isCard && variants.length > 1 && (
          <>
            <span style={label}>{q("variant")}</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {variants.map((v) => (
                <button key={v.model_id} type="button" aria-pressed={variant?.model_id === v.model_id} onClick={() => setVariantId(v.model_id)} style={chip(variant?.model_id === v.model_id)}>
                  {v.variant || "-"}
                </button>
              ))}
            </div>
          </>
        )}
        {isCard && !variants.length && <p style={hint}><Loader2 size={12} className="animate-spin" style={{ verticalAlign: "-2px" }} /> {q("loadingVariants")}</p>}

        {car && (
          <>
            <p style={{ margin: "14px 0 0", fontSize: 14, color: PD.textSec }}>{q("price")}: <b style={{ color: PD.text }}>{fmtRM(price)}</b></p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={label} htmlFor="quote-rebate">{q("rebate")}</label>
                <input id="quote-rebate" inputMode="numeric" value={rebate} onChange={(e) => { setRebate(digits(e.target.value)); setRebateFrom(null); }} placeholder="0" style={input} />
                {rebateFrom && <p style={hint}>{q(rebateFrom === "deal" ? "fromDeal" : "fromLive")}</p>}
              </div>
              <div>
                <label style={label} htmlFor="quote-ins">{q("insurance")}</label>
                <input id="quote-ins" inputMode="numeric" value={insurance} onChange={(e) => setInsurance(digits(e.target.value, 6))} placeholder="0" style={input} />
                <p style={hint}>{q("insHint")}</p>
              </div>
            </div>

            <span style={label}>{q("deposit")}</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {QUOTE_DEPOSITS.map((p) => (
                <button key={p} type="button" aria-pressed={depTyped === "" && depPct === p} onClick={() => { setDepPct(p); setDepTyped(""); }} style={chip(depTyped === "" && depPct === p)}>
                  {p === 0 ? q("none") : `${p}%`}
                </button>
              ))}
              <input aria-label={q("typeDeposit")} inputMode="numeric" value={depTyped} onChange={(e) => setDepTyped(digits(e.target.value))} placeholder={q("typeDeposit")} style={{ ...input, width: 140, height: 38 }} />
            </div>
            <p style={hint}>{fmtRM(f.deposit)}</p>

            <span style={label}>{q("years")}</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {tenures.map((y) => (
                <button key={y} type="button" aria-pressed={years === y} onClick={() => setYears(y)} style={chip(years === y)}>{q("yrs", { count: y })}</button>
              ))}
            </div>

            <label style={label} htmlFor="quote-rate">{q("rate")}</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="quote-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(clampRateInput(e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 5)))} style={{ ...input, width: 110 }} />
              {["flat", "eir"].map((b) => (
                <button key={b} type="button" aria-pressed={basis === b} onClick={() => setBasis(b)} style={chip(basis === b)}>{b === "flat" ? q("flat") : "EIR"}</button>
              ))}
            </div>
            {warn && <p style={{ ...hint, color: "#fbbf24" }}>{q(`warn.${warn}`)}</p>}

            <label style={label} htmlFor="quote-buyer">{q("buyer")}</label>
            <input id="quote-buyer" value={buyer} maxLength={QUOTE_LABEL_MAX} onChange={(e) => setBuyer(e.target.value.slice(0, QUOTE_LABEL_MAX))} placeholder={q("buyerPh")} style={input} />
            <p style={hint}>{q("buyerHint")}</p>

            <div style={{ marginTop: 16, background: PD.raised, borderRadius: PD.radius.row, padding: 14 }}>
              <p style={{ margin: 0, fontSize: 12.5, color: PD.textSec }}>{q("monthly")}</p>
              <p style={{ margin: "2px 0 0", fontSize: 28, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmtRM(f.monthly)}</p>
              <p style={{ margin: "4px 0 0", fontSize: 12.5, color: PD.textMuted }}>{q("working", { loan: fmtRM(f.loan), rate: fmtRate(f.rate), basis: basis === "flat" ? q("flat") : "EIR", count: f.years })}</p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
              <span style={{ fontSize: 12.5, color: PD.textSec }}>{q("msgLang")}</span>
              {[["ms", "BM"], ["en", "EN"]].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={lang === k} onClick={() => setLang(k)} style={{ ...chip(lang === k), minHeight: 32, padding: "0 12px", fontSize: 13 }}>{l}</button>
              ))}
            </div>
          </>
        )}

        {problem && problem !== "pickCar" && problem !== "loadingVariants" && <p style={{ ...hint, color: "#fbbf24", marginTop: 12 }}>{q(`problem.${problem}`)}</p>}
        <button type="button" onClick={send} disabled={!!problem || sending}
          style={{ marginTop: 14, width: "100%", minHeight: 50, borderRadius: PD.radius.row, border: 0, background: problem ? PD.raised : "#16a34a", color: problem ? PD.textMuted : "#fff", fontSize: 16, fontWeight: 700, cursor: problem ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontFamily: "inherit" }}>
          {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} {q("send")}
        </button>
        {sendErr && <p role="alert" style={{ ...hint, color: PD.accentText }}>{q(`err.${sendErr}`)}</p>}
        {last && (
          <div style={{ marginTop: 12, background: PD.raised, borderRadius: PD.radius.row, padding: 12 }}>
            <p style={{ margin: 0, fontSize: 13.5 }}>{q("made")}</p>
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <a href={last.wa} target="_blank" rel="noopener noreferrer" style={{ ...chip(false), display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}><MessageCircle size={14} /> {q("openWa")}</a>
              <button type="button" onClick={() => copy("last", last.url)} style={{ ...chip(false), display: "inline-flex", alignItems: "center", gap: 6 }}>{copied === "last" ? <Check size={14} /> : <Copy size={14} />} {q(copied === "last" ? "copied" : "copyLink")}</button>
            </div>
          </div>
        )}
      </section>

      <section style={card} aria-labelledby="quote-sent">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <h2 id="quote-sent" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{q("sent")}</h2>
          <button type="button" onClick={load} aria-label={q("refresh")} style={{ background: "transparent", border: 0, color: PD.textSec, cursor: "pointer", padding: 6 }}><RefreshCw size={16} /></button>
        </div>
        {chase > 0 && <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#fbbf24" }}>{q("chase", { count: chase })}</p>}
        {loadErr && <p style={{ ...hint, color: PD.accentText }}>{q("loadFailed")}</p>}
        {quotes === null && !loadErr && <p style={hint}><Loader2 size={12} className="animate-spin" /></p>}
        {quotes && !quotes.length && <p style={{ margin: "10px 0 0", fontSize: 13.5, color: PD.textSec }}>{q("empty")}</p>}
        <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0 }}>
          {sorted.map((x) => {
            const s = quoteStatus(x);
            const fx = quoteFigures(x);
            const token = tokens[x.id];
            const label2 = [x.buyer_label, x.car?.label].filter(Boolean).join(" · ");
            return (
              <li key={x.id} style={{ padding: "12px 0", borderTop: `1px solid ${PD.line}`, opacity: s === "expired" ? 0.55 : 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label2}</p>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, color: PD.textSec }}>{q("rowLine", { monthly: fmtRM(fx.monthly), count: fx.years, date: new Date(x.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) })}</p>
                  </div>
                  {statusPill(s, x.opened_count)}
                </div>
                {token && s !== "expired" && (
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button type="button" onClick={() => copy(x.id, linkFor(token))} style={{ ...chip(false), minHeight: 32, padding: "0 12px", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6 }}>
                      {copied === x.id ? <Check size={13} /> : <Copy size={13} />} {q(copied === x.id ? "copied" : "copyLink")}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
