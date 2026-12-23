import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Radio, CalendarCheck, Calculator, Car, Check, Gem, X } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { OPS_WHATSAPP } from "../../utils/planConfig";
import { SALESMAN_PREMIUM_FEATURE_LINES } from "../../utils/plans";
import { renewPlans, renewedUntil } from "../../utils/renewPlans";
import { useModalHistory } from "../../hooks/useModalHistory";
import { SaveQrButton } from "./PremiumPayBox";

// The renewal pop-up (owner, 2026-12-09). Opens by itself ONLY in the last 3
// days before a standalone seller's Premium ends (PremiumDueBanner decides),
// at most once a day, never again after "No" for that end date.
// Steps: ask (what you lose, Live first) -> all features -> plans -> pay (QR) | no.
// Every loss line is a real Premium feature (SALESMAN_PREMIUM_FEATURE_LINES, the
// same list as the pricing page) or a real count (cars the lapse hides).
// Prices: src/utils/renewPlans.js. Payment is still by hand: the seller scans the
// QR, WhatsApps the owner, the owner logs "RM x for n months" in the console.
// premiumDark surface, portalled, page scroll locked while open.

const FOUNDING_SPOTS_FALLBACK = null;

// Title / sub-line from a feature line: "Loan desk: affordability..." -> two parts.
function splitLine(line) {
  const i = line.indexOf(": ");
  if (i <= 0) return [line, ""];
  const sub = line.slice(i + 2);
  return [line.slice(0, i), sub.charAt(0).toUpperCase() + sub.slice(1)];
}

const CSS = `
.rn-scrim{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.62);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);display:flex;align-items:flex-end;justify-content:center}
.rn-sheet{position:relative;width:100%;max-width:440px;max-height:92vh;overflow-y:auto;border-radius:30px 30px 0 0;padding:10px 20px calc(22px + env(safe-area-inset-bottom));color:var(--sp-text,#f4f5f8);font-family:var(--xd-font-body,Outfit,system-ui,sans-serif);
  background:radial-gradient(420px 220px at 50% -40px,rgba(225,29,42,.20),rgba(225,29,42,0) 70%),linear-gradient(#121419,#0c0d11);box-shadow:0 -1px 0 rgba(255,255,255,.08) inset,0 -20px 60px rgba(0,0,0,.5)}
@media (min-width:700px){.rn-scrim{align-items:center}.rn-sheet{border-radius:30px;max-height:88vh}}
.rn-x{position:absolute;top:10px;right:10px;width:36px;height:36px;display:flex;align-items:center;justify-content:center;border:0;border-radius:999px;background:rgba(255,255,255,.06);color:var(--sp-sec,#a3a9b5);cursor:pointer}
.rn-grab{width:40px;height:4px;border-radius:9px;background:#2e323b;margin:0 auto 16px}
.rn-brand{display:flex;align-items:center;gap:8px;font-size:10.5px;letter-spacing:.22em;font-weight:700;color:var(--sp-sec,#a3a9b5)}
.rn-gem{width:18px;height:18px;border-radius:6px;background:linear-gradient(135deg,#ff3b47,#9f1019);box-shadow:0 0 14px rgba(225,29,42,.55);display:grid;place-items:center;color:#fff}
.rn-count{margin-left:auto;font-family:'Bebas Neue',Outfit,sans-serif;font-size:15px;letter-spacing:.08em;color:#fff;background:rgba(225,29,42,.16);padding:3px 10px 1px;border-radius:999px;box-shadow:inset 0 0 0 1px rgba(225,29,42,.45)}
.rn-title{font-size:25px;font-weight:700;margin:12px 0 6px;line-height:1.18;letter-spacing:-.02em}
.rn-body{font-size:13.5px;color:var(--sp-sec,#a3a9b5);line-height:1.55;margin:0}
.rn-feat{margin:14px 0 0;display:flex;flex-direction:column;gap:7px}
.rn-f{display:flex;gap:12px;align-items:center;background:linear-gradient(180deg,#171a21,#13161c);border-radius:16px;padding:11px 12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.rn-f.hero{padding:13px 12px;background:linear-gradient(135deg,#221318,#15171d 60%);box-shadow:inset 0 0 0 1px rgba(225,29,42,.28)}
.rn-well{width:34px;height:34px;border-radius:11px;background:#1f222a;display:grid;place-items:center;flex-shrink:0;color:#e4e7ec}
.rn-f.hero .rn-well{background:linear-gradient(135deg,#ff3b47,#a3101b);box-shadow:0 6px 16px rgba(225,29,42,.35);color:#fff}
.rn-ft{font-size:14px;font-weight:600;line-height:1.3}
.rn-fs{font-size:11.8px;color:var(--sp-sec,#a3a9b5);margin-top:2px;line-height:1.4}
.rn-lose{margin-left:auto;font-size:10px;letter-spacing:.1em;font-weight:700;color:#ff6b6b;flex-shrink:0}
.rn-more{display:flex;align-items:center;gap:6px;width:100%;background:none;border:none;color:var(--sp-text,#f4f5f8);font:inherit;font-size:13px;font-weight:600;padding:12px 2px 0;cursor:pointer}
.rn-founder{margin-top:14px;flex-wrap:wrap;border-radius:18px;padding:13px 14px;background:linear-gradient(135deg,rgba(225,29,42,.14),rgba(225,29,42,.03));box-shadow:inset 0 0 0 1px rgba(225,29,42,.32);display:flex;align-items:center;gap:12px}
.rn-fl{font-size:10px;letter-spacing:.18em;font-weight:700;color:#ff6b6b;text-transform:uppercase}
.rn-fp{display:flex;align-items:baseline;gap:8px;margin-top:2px}
.rn-strike{font-size:14px;color:var(--sp-muted,#7d8492);text-decoration:line-through;text-decoration-color:rgba(255,107,107,.8);text-decoration-thickness:2px}
.rn-big{font-family:'Bebas Neue',Outfit,sans-serif;font-size:34px;line-height:.9}
.rn-per{font-size:12px;color:var(--sp-sec,#a3a9b5);white-space:nowrap}
.rn-spots{margin-left:auto;text-align:right}
.rn-dots{display:flex;gap:3px;justify-content:flex-end}
.rn-dots i{width:6px;height:14px;border-radius:3px;background:#2a2d35}
.rn-dots i.t{background:linear-gradient(#ff4a55,#b4141f)}
.rn-sl{font-size:11px;color:var(--sp-sec,#a3a9b5);margin-top:5px;white-space:nowrap}
.rn-btn{display:block;width:100%;height:54px;border-radius:999px;border:none;font:inherit;font-size:15.5px;font-weight:700;cursor:pointer;text-align:center;text-decoration:none;line-height:54px}
.rn-primary{margin-top:16px;color:#fff;background:linear-gradient(180deg,#f0303c,#c3121d);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 10px 28px rgba(225,29,42,.38)}
.rn-ghost{background:transparent;color:var(--sp-muted,#7d8492);margin-top:4px;font-weight:600;font-size:14px;height:44px;line-height:44px}
.rn-back{font:inherit;font-size:13px;color:var(--sp-sec,#a3a9b5);display:flex;align-items:center;gap:4px;background:none;border:none;padding:0;cursor:pointer}
.rn-plans{display:flex;flex-direction:column;gap:11px;margin:16px 0 0}
.rn-plan{position:relative;border-radius:18px;padding:14px 14px 13px;display:flex;align-items:center;gap:12px;background:linear-gradient(180deg,#171a21,#12151b);box-shadow:inset 0 1px 0 rgba(255,255,255,.04);border:none;width:100%;color:inherit;font:inherit;text-align:left;cursor:pointer}
.rn-plan.on{background:linear-gradient(135deg,#25131a,#15171d 65%);box-shadow:inset 0 0 0 1.5px #e11d2a,0 10px 30px rgba(225,29,42,.18)}
.rn-radio{width:20px;height:20px;border-radius:50%;box-shadow:inset 0 0 0 2px #3a3e48;flex-shrink:0}
.rn-plan.on .rn-radio{box-shadow:inset 0 0 0 6px #e11d2a;background:#fff}
.rn-pn{font-size:15px;font-weight:700}
.rn-pd{font-size:11.8px;color:var(--sp-sec,#a3a9b5);margin-top:3px}
.rn-pr{margin-left:auto;text-align:right;flex-shrink:0}
.rn-pp{display:flex;align-items:baseline;gap:7px;justify-content:flex-end}
.rn-pa{font-family:'Bebas Neue',Outfit,sans-serif;font-size:27px;line-height:1}
.rn-pst{font-size:12.5px;color:var(--sp-muted,#7d8492);text-decoration:line-through;text-decoration-color:rgba(255,107,107,.8);text-decoration-thickness:1.5px}
.rn-save{display:inline-block;margin-top:5px;font-size:11px;font-weight:700;color:#0b1a14;background:#6ee7b7;padding:2px 8px;border-radius:999px;white-space:nowrap}
.rn-ribbon{position:absolute;top:-9px;left:46px;font-size:9.5px;font-weight:800;letter-spacing:.14em;color:#fff;background:linear-gradient(180deg,#f0303c,#c3121d);padding:3px 9px;border-radius:999px;box-shadow:0 4px 12px rgba(225,29,42,.4)}
.rn-std{font-size:10.5px;color:var(--sp-muted,#7d8492);letter-spacing:.06em;margin-top:8px;text-transform:uppercase}
.rn-fine{font-size:11.5px;color:var(--sp-muted,#7d8492);line-height:1.5;margin:10px 2px 0;text-align:center}
.rn-payamt{font-family:'Bebas Neue',Outfit,sans-serif;font-size:64px;line-height:.9;text-align:center;margin-top:10px}
.rn-paysub{font-size:12.5px;color:var(--sp-sec,#a3a9b5);margin-top:4px;text-align:center}
.rn-qrwrap{margin:16px auto 0;width:212px;padding:10px;border-radius:22px;background:linear-gradient(135deg,#ff3b47,#8f0e17);box-shadow:0 18px 40px rgba(225,29,42,.3)}
.rn-qr{background:#fff;border-radius:14px;display:block;width:100%;height:auto}
.rn-qrl{font-size:9.5px;letter-spacing:.16em;color:#fff;text-align:center;font-weight:700;margin-top:8px}
.rn-center{display:flex;flex-direction:column;align-items:center;text-align:center}
.rn-sum{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--sp-sec,#a3a9b5);margin-top:14px;padding:10px 14px;border-radius:14px;background:var(--sp-card,#14171d)}
.rn-sum b{color:#6ee7b7;font-weight:700;white-space:nowrap}
.rn-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
.rn-chip{background:var(--sp-raised,#171a21);border:none;border-radius:999px;padding:9px 13px;font:inherit;font-size:12.5px;color:var(--sp-sec,#a3a9b5);cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.rn-chip.on{color:var(--sp-text,#f4f5f8);box-shadow:inset 0 0 0 1.5px #4a4f5a}
.rn-keep{margin-top:14px;display:flex;flex-direction:column;gap:6px}
.rn-keep div{display:flex;gap:10px;align-items:center;font-size:13px;padding:9px 12px;border-radius:13px;background:var(--sp-card,#14171d)}
.rn-keep svg{color:#6ee7b7;flex-shrink:0}
.rn-q{font-size:14px;font-weight:600;margin:18px 0 0}
.rn-q span{color:var(--sp-muted,#7d8492);font-weight:400}
`;

const REASONS = ["expensive", "notUsing", "noBuyers", "hassle", "other"];

export default function RenewSheet({ open, onClose, onDeclined, profile, end, daysLeft, carsHidden = 0, cap = 10 }) {
  const { t, i18n } = useTranslation();
  const ms = i18n.language === "ms";
  const [step, setStep] = useState("ask");
  const [months, setMonths] = useState(6);
  const [reason, setReason] = useState(null);
  const [spotsLeft, setSpotsLeft] = useState(FOUNDING_SPOTS_FALLBACK);
  const [taken, setTaken] = useState(null);
  const [founder, setFounder] = useState(false);

  useModalHistory(open, onClose);

  // Page scroll lock while open.
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  useEffect(() => { if (open) setStep("ask"); }, [open]);

  // Real numbers only: founding spots left (RPC; absent until the migration is
  // applied, then the bars just don't show) and whether THIS seller has paid
  // before (their own payments, RLS allows it).
  useEffect(() => {
    if (!open || !profile?.id) return undefined;
    let alive = true;
    supabase.rpc("premium_founding_spots").then(({ data, error }) => {
      if (!alive || error || !data) return;
      const row = Array.isArray(data) ? data[0] : data;
      if (row && Number.isFinite(row.spots_left)) { setSpotsLeft(row.spots_left); setTaken(row.taken); }
    });
    supabase.from("subscription_payments").select("id").eq("user_id", profile.id).is("voided_at", null).limit(1)
      .then(({ data }) => { if (alive && data?.length) setFounder(true); });
    return () => { alive = false; };
  }, [open, profile?.id]);

  const plans = useMemo(() => renewPlans({ founder, spotsLeft }), [founder, spotsLeft]);
  const plan = plans.find((p) => p.months === months) || plans[1];
  const founding = plans[0].founding;
  const total = (taken ?? 0) + (spotsLeft ?? 0);

  if (!open || !end) return null;

  const locale = ms ? "ms-MY" : "en-MY";
  const fmt = (d, o) => d.toLocaleDateString(locale, o);
  const weekday = fmt(end, { weekday: "long" });
  const date = fmt(end, { weekday: "short", day: "numeric", month: "short" });
  const lines = SALESMAN_PREMIUM_FEATURE_LINES.map((l) => (ms ? l.ms : l.en));
  const [liveT, liveS] = splitLine(lines[0]);
  const [weekT] = splitLine(lines[2]);
  const [loanT, loanS] = splitLine(lines[5]);
  const until = (m) => fmt(renewedUntil(end, m), m >= 12 ? { day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short" });
  const planName = (m) => t(`renew.plan${m}`);
  const ref = profile?.slug || profile?.full_name || profile?.email || "";
  const waText = t("renew.waPaid", { amount: plan.pay, plan: planName(plan.months), page: ref });

  const decline = () => {
    onDeclined?.();
    // The reason goes to the owner's log (activity_log is the seller's own
    // dealer_id for a standalone seller; insert policy allows it).
    supabase.from("activity_log").insert({
      dealer_id: profile.id, actor_id: profile.id, actor_name: profile.full_name || profile.slug || "Seller",
      actor_role: profile.role, table_name: "profiles", record_id: profile.id, action: "premium_renew_no",
      summary: `Premium renewal: no${reason ? ` (${reason})` : ""}`,
    }).then(({ error }) => { if (error) console.warn("[renew]", error.message); });
    onClose();
  };

  const Brand = ({ children, center }) => (
    <div className="rn-brand" style={center ? { justifyContent: "center" } : undefined}>
      <span className="rn-gem"><Gem size={11} /></span>{children}
    </div>
  );
  const Back = ({ to }) => (
    <button type="button" className="rn-back" onClick={() => setStep(to)}><ChevronLeft size={16} />{t("renew.back")}</button>
  );

  let body;
  if (step === "ask") {
    body = (
      <>
        <Brand>DREVO PREMIUM<span className="rn-count">{t("renew.daysLeft", { count: daysLeft })}</span></Brand>
        <div className="rn-title">{t("renew.askTitle", { day: weekday })}</div>
        <p className="rn-body">{t("renew.askBody", { date })}</p>
        <div className="rn-feat">
          <div className="rn-f hero">
            <span className="rn-well"><Radio size={18} /></span>
            <div><div className="rn-ft">{liveT}</div><div className="rn-fs">{liveS}</div></div>
            <span className="rn-lose">{t("renew.lose")}</span>
          </div>
          {carsHidden > 0 && (
            <div className="rn-f">
              <span className="rn-well"><Car size={18} /></span>
              <div><div className="rn-ft">{t("renew.carsHidden", { count: carsHidden })}</div><div className="rn-fs">{t("renew.carsHiddenSub", { cap })}</div></div>
            </div>
          )}
          <div className="rn-f">
            <span className="rn-well"><CalendarCheck size={18} /></span>
            <div><div className="rn-ft">{weekT}</div></div>
          </div>
          <div className="rn-f">
            <span className="rn-well"><Calculator size={18} /></span>
            <div><div className="rn-ft">{loanT}</div><div className="rn-fs">{loanS}</div></div>
          </div>
        </div>
        <button type="button" className="rn-more" onClick={() => setStep("all")}>
          {t("renew.seeAll", { count: lines.length })} <ChevronRight size={14} />
        </button>
        <div className="rn-founder">
          <div>
            <div className="rn-fl">{founding ? t("renew.founderPrice") : t("renew.standardPrice")}</div>
            <div className="rn-fp">
              {plans[0].save > 0 && <span className="rn-strike">RM{plans[0].standard}</span>}
              <span className="rn-big">RM{plans[0].pay}</span><span className="rn-per">{t("renew.perMonth")}</span>
            </div>
          </div>
          {founding && spotsLeft != null && total > 0 && (
            <div className="rn-spots">
              <div className="rn-dots">{Array.from({ length: total }, (_, i) => <i key={i} className={i < taken ? "t" : ""} />)}</div>
              <div className="rn-sl">{t("renew.spotsLeft", { left: spotsLeft, total })}</div>
            </div>
          )}
        </div>
        <button type="button" className="rn-btn rn-primary" onClick={() => setStep("plans")}>{t("renew.yes")}</button>
        <button type="button" className="rn-btn rn-ghost" onClick={() => setStep("no")}>{t("renew.no")}</button>
      </>
    );
  } else if (step === "all") {
    body = (
      <>
        <Back to="ask" />
        <div className="rn-title" style={{ marginTop: 8 }}>{t("renew.allTitle")}</div>
        <div className="rn-feat">
          {lines.map((l, i) => {
            const [a, b] = splitLine(l);
            return (
              <div key={i} className={`rn-f${i === 0 ? " hero" : ""}`} style={i ? { padding: "9px 12px" } : undefined}>
                <span className="rn-well" style={i ? { width: 28, height: 28, borderRadius: 9 } : undefined}>
                  {i === 0 ? <Radio size={16} /> : <Check size={13} color="#6ee7b7" />}
                </span>
                <div><div className="rn-ft" style={i ? { fontSize: 13, fontWeight: 500 } : undefined}>{i === 0 ? a : l}</div>{i === 0 && b && <div className="rn-fs">{b}</div>}</div>
              </div>
            );
          })}
        </div>
        <button type="button" className="rn-btn rn-primary" onClick={() => setStep("plans")}>{t("renew.yes")}</button>
      </>
    );
  } else if (step === "plans") {
    body = (
      <>
        <Back to="ask" />
        <div className="rn-title" style={{ marginTop: 8 }}>{t("renew.plansTitle")}</div>
        <p className="rn-body">{founding ? t("renew.plansBodyFounder", { list: plans[0].standard }) : t("renew.plansBodyStandard", { list: plans[0].standard })}</p>
        <div className="rn-plans">
          {plans.map((p) => (
            <button type="button" key={p.months} className={`rn-plan${p.months === months ? " on" : ""}`} onClick={() => setMonths(p.months)}>
              {p.months === 6 && <span className="rn-ribbon">{t("renew.ribbon")}</span>}
              <span className="rn-radio" />
              <div>
                <div className="rn-pn">{planName(p.months)}</div>
                <div className="rn-pd">
                  {t("renew.perMonthShort", { amount: Number.isInteger(p.perMonth) ? p.perMonth : p.perMonth.toFixed(2) })}
                  {p.months > 1 && ` · ${t("renew.till", { date: until(p.months) })}`}
                </div>
              </div>
              <div className="rn-pr">
                <div className="rn-pp">
                  {p.save > 0 && <span className="rn-pst">RM{p.standard}</span>}
                  <span className="rn-pa">RM{p.pay}</span>
                </div>
                {p.save > 0 && <span className="rn-save">{t("renew.save", { amount: p.save })}</span>}
              </div>
            </button>
          ))}
        </div>
        <p className="rn-std">{t("renew.stdNote", { list: plans[0].standard })}</p>
        <button type="button" className="rn-btn rn-primary" onClick={() => setStep("pay")}>{t("renew.continue", { amount: plan.pay })}</button>
        <p className="rn-fine">{t("renew.noAutoCharge")}</p>
      </>
    );
  } else if (step === "pay") {
    body = (
      <>
        <Back to="plans" />
        <div style={{ marginTop: 6 }}>
          <Brand center>{planName(plan.months).toUpperCase()} · {(founding ? t("renew.founderPrice") : t("renew.standardPrice")).toUpperCase()}</Brand>
          <div className="rn-payamt">RM{plan.pay}</div>
          <div className="rn-paysub">{t("renew.typeAmount")}</div>
        </div>
        <div className="rn-qrwrap">
          <img className="rn-qr" src="/payment-qr.png" alt={t("payBox.duitnowPaymentQr")} width="220" height="340" />
          <div className="rn-qrl">{t("renew.scanToPay")}</div>
        </div>
        <div className="rn-center"><SaveQrButton /></div>
        {plan.save > 0 && (
          <div className="rn-sum"><span>{t("renew.sumLine", { standard: plan.standard, pay: plan.pay })}</span><b>{t("renew.save", { amount: plan.save })}</b></div>
        )}
        <a className="rn-btn rn-primary" href={`https://wa.me/${OPS_WHATSAPP}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer">
          {t("renew.paid")}
        </a>
        <p className="rn-fine">{t("renew.switchOn")}</p>
      </>
    );
  } else {
    body = (
      <>
        <Back to="ask" />
        <div className="rn-title" style={{ marginTop: 8 }}>{t("renew.noTitle", { day: weekday })}</div>
        <p className="rn-body">{t("renew.youKeep")}</p>
        <div className="rn-keep">
          {["keepPage", "keepLive", "keepLeads"].map((k) => <div key={k}><Check size={15} />{t(`renew.${k}`, { cap })}</div>)}
        </div>
        <p className="rn-q">{t("renew.why")} <span>{t("renew.optional")}</span></p>
        <div className="rn-chips">
          {REASONS.map((r) => (
            <button type="button" key={r} className={`rn-chip${reason === r ? " on" : ""}`} onClick={() => setReason(reason === r ? null : r)}>
              {t(`renew.reason_${r}`)}
            </button>
          ))}
        </div>
        <button type="button" className="rn-btn rn-primary" style={{ background: "#1d2028", boxShadow: "inset 0 1px 0 rgba(255,255,255,.06)" }} onClick={decline}>
          {t("renew.done")}
        </button>
        <button type="button" className="rn-btn rn-ghost" style={{ color: "var(--sp-sec,#a3a9b5)" }} onClick={() => setStep("plans")}>
          {founding ? t("renew.keepFounder") : t("renew.keepPremium")}
        </button>
      </>
    );
  }

  return createPortal(
    <div className="rn-scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} role="dialog" aria-modal="true" aria-label="Drevo Premium">
      <style>{CSS}</style>
      <div className="rn-sheet">
        <div className="rn-grab" />
        {/* FIRST-LOGIN (2026-12-19): a visible way out. Closing is "later": the sheet comes back at most once a day. */}
        <button type="button" className="rn-x" onClick={onClose} aria-label={t("renew.close")}><X size={18} /></button>
        {body}
      </div>
    </div>,
    document.body,
  );
}
