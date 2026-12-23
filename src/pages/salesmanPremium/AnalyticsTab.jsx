import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BarChart2, Plus, TrendingUp, ChevronDown, ChevronUp, ChevronRight, Target,
} from "lucide-react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { premiumDark as PD, panelType as T } from "../../theme/tokens";
import ChannelBreakdown from "../../components/ChannelBreakdown";
import PostStatsCard from "../../components/pro/PostStatsCard";
import { SubTabs } from "./shared";
import useStageHistory from "../../hooks/useStageHistory";
import { buildSalesPerformance, formatDuration, sourceLabel } from "../../utils/salesPerformance";

// Performance tab.
//
// Two halves, because "performance" was answering only one of the two questions
// a rep has. They are sibling sub-views rather than one long scroll:
//
//   Selling  — how am I converting? Funnel drop-off, reply speed, why deals
//              die, which sources are worth the hour. All of it derived from
//              `leads` + stage history in src/utils/salesPerformance.js.
//   Listings — how are my cars performing? The traffic metrics this tab used
//              to be, unchanged.
//
// Everything in Selling is new. Premium previously showed marketing traffic and
// nothing else, so the paid tier could say less about a rep's actual selling
// than Salesman Lite could. What it deliberately does NOT do is list who to
// call — "This week" on the dashboard owns that, and a second call list here
// would just be the same names in a worse place.
//
// premiumDark (SIMPLE-2, 2026-10-25): tone instead of borders, red for fills
// and the one thing to fix, mint the only green. Each fact once: "sold this
// month" and the 30-day WhatsApp taps live on the Dashboard tiles, so this tab
// keeps what only it knows (commission + cars sold all time, the tap-through
// rate, per car and per platform). The Inbox count ("Enquiries") was a fourth
// tile here and has nothing to do with how the cars perform.
//
// Colour rule: grey by default, red ONLY for the one thing to fix (weakest
// funnel step, a low tap-through). Green/red appear on a signed trend and
// nowhere else. Every number used to carry a green/amber/red verdict plus blue
// bars, so nothing stood out. Order is "what to fix" first, then the numbers
// behind it, with the supporting detail folded under "More detail".
const CARD = { background: PD.card, borderRadius: PD.radius.card, overflow: "hidden" };
const CARD_HEADER = {
  padding: "14px 18px", borderBottom: `1px solid ${PD.line}`,
  fontSize: T.size.sm, letterSpacing: T.track.label, textTransform: "uppercase", color: PD.textMuted, fontWeight: T.weight.semibold,
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
};
const EYEBROW = { fontSize: T.size.xs, fontWeight: T.weight.semibold, color: PD.textMuted, textTransform: "uppercase", letterSpacing: T.track.label };
const STAT = { fontWeight: T.weight.bold, color: PD.text, letterSpacing: T.track.tight, lineHeight: 1 };

export default function AnalyticsTab({
 carStatsMap, commission, soldCount, myListings,
 channelMap, commissionDetails, isMobile, onAddListing, leads = [], onOpenTab,
 minipageStats = { visits: 0, cardClicks: 0, byChannel: [] },
 // BROKER-2: a broker's registrations (broker_my_regs). The sold ones are income of their own,
 // shown beside the car commission and never added into it: it is owed by a dealer, not a sale of theirs.
 brokerRegs = [],
 onBrokerReceived,
 // POST-STATS: the seller's id when they may post to social (Pro, or testing), have an account
 // connected AND the deployed zernio-seller knows about statistics (its status sends `stats` per
 // account), else null and no card (SalesmanPremium.jsx socialAccess).
 postStatsUserId = null,
}) {
  const [sub, setSub] = useState("selling");
  const [showBroker, setShowBroker] = useState(false);
  // One state per dealer car: claimed (waiting for the dealer) > owed > paid by the dealer (broker answers) >
  // not received (dealer told) > received. Money owed = sold and not yet received.
  const brokerRows = (brokerRegs || []).filter((r) => (r.status === "sold" && Number(r.commission_amount) > 0) || (r.status === "registered" && r.sale_claimed_at));
  const brokerSold = brokerRows.filter((r) => r.status === "sold");
  const brokerPaid = brokerSold.filter((r) => r.received_at).reduce((s, r) => s + Number(r.commission_amount), 0);
  const brokerOwed = brokerSold.filter((r) => !r.received_at).reduce((s, r) => s + Number(r.commission_amount), 0);
  const brokerState = (r) => {
    if (r.status === "registered") return { text: t("salesmanPremium.bk.waiting"), ask: false };
    if (r.received_at) return { text: t("salesmanPremium.bk.received", { date: new Date(r.received_at).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) }), ask: false };
    if (r.not_received_at) return { text: t("salesmanPremium.bk.notReceivedTold"), ask: false, chase: true };
    if (r.paid_at) return { text: t("salesmanPremium.bk.dealerPaid", { date: new Date(r.paid_at).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) }), ask: true };
    return { text: t("salesmanPremium.bk.owed"), ask: false };
  };
  const [brokerBusy, setBrokerBusy] = useState(null);
  const answerReceived = async (r, received) => {
    if (!onBrokerReceived || brokerBusy) return;
    setBrokerBusy(r.id);
    try { await onBrokerReceived(r, received); } finally { setBrokerBusy(null); }
  };
  // Which slice of "where did my traffic come from" is on screen. Car pages and
  // the mini page are two different journeys — a tap from an Instagram bio link
  // lands on the mini page, a shared listing link lands on a car — so they are
  // shown apart as well as together rather than silently summed into one bar.
  const [trafficView, setTrafficView] = useState("all");
  const [openInsights, setOpenInsights] = useState(() => new Set());
  const [showDetail, setShowDetail] = useState(false);
  const [showSales, setShowSales] = useState(false);
  const toggleInsight = (key) => setOpenInsights((prev) => {
    const next = new Set(prev);
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });

  const leadIds = leads.map((l) => l.id);
  const { rows: stageRows, loading: historyLoading, error: historyError } = useStageHistory(leadIds);
  const perf = buildSalesPerformance(leads, stageRows);
  const speed0 = perf.speed;
  const { t, i18n } = useTranslation();
  const isMs = i18n.language?.startsWith("ms");
  // Units on durations ("2h", "3d") follow the panel language: BM uses j(am)
  // and h(ari).
  const fmtDur = (mins) => {
    const out = formatDuration(mins);
    return isMs ? out.replace(/h$/, "j").replace(/d$/, "h") : out;
  };
  const srcLabel = (src) => t(`salesmanPremium.perf.src.${src}`, { defaultValue: sourceLabel(src) });
  const reasonLabel = (r) => (r === "Not recorded"
    ? t("salesmanPremium.perf.notRecorded")
    : t(`salesmanPremium.lostReasons.${r}`, { defaultValue: r }));
  // Insight copy lives in salesPerformance.js in English (the tests read it);
  // its `i18n` block carries the raw numbers so it can be said in BM too.
  const insText = (ins, part) => {
    if (!ins.i18n) return ins[part];
    const v = { ...ins.i18n.vars };
    if (v.stage) v.stage = t(`salesmanPremium.stages.${v.stage}`);
    if (v.reason) { v.reason = reasonLabel(v.reason); v.reasonLower = v.reason.toLowerCase(); }
    if (v.best) v.best = srcLabel(v.best);
    if (v.worst) v.worst = srcLabel(v.worst);
    if (ins.i18n.id === "reply_speed") v.median = fmtDur(speed0.medianMins);
    return t(`salesmanPremium.perf.ins.${ins.i18n.id}.${part}`, { ...v, defaultValue: ins[part] });
  };
  const ctaText = (ins) => (ins.cta ? t("salesmanPremium.perf.openPipeline") : null);

  // Area chart with a gradient fill, same shape as the Dashboard tab's traffic
  // and commission charts, so the two tabs read as one product. The old version
  // was a hand-rolled SVG polyline with a neon drop-shadow on a 40px canvas —
  // at that height the glow was most of what you saw.
  // `id` must be unique per rendered chart: several metrics share one hue, and
  // two <linearGradient> defs with the same id is a duplicate DOM id.
  const Spark = ({ data, hue, id, height = 46 }) => {
    const rows = (data || []).map((v, i) => ({ i, v }));
    if (!rows.length || rows.every((r) => r.v === 0)) {
      return <div style={{ height, marginTop: 8 }} />;
    }
    const gid = `sparkFill-${id}`;
    return (
      <div style={{ height, margin: "8px -4px -4px" }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={hue} stopOpacity={0.28} />
                <stop offset="100%" stopColor={hue} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area
              type="monotone" dataKey="v" stroke={hue} strokeWidth={1.75}
              fill={`url(#${gid})`} dot={false} isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  };

  // Daily views summed across every car (d0 = 6 days ago → d6 = today).
  const viewsD = Array(7).fill(0).map((_, i) =>
    Object.values(carStatsMap).reduce((s, v) => s + (v.daily?.[i] || 0), 0),
  );
  const totalViews = Object.values(carStatsMap).reduce((s, v) => s + (v.views || 0), 0);
  const totalWA = Object.values(carStatsMap).reduce((s, v) => s + (v.enquiries || 0), 0);
  const cvrNum = totalViews > 0 ? (totalWA / totalViews) * 100 : 0;
  const cvr = totalViews > 0 ? cvrNum.toFixed(1) : null;

  // The one place a traffic number is allowed a colour: it's a verdict, not a
  // category. Below 5% of viewers tapping through is a listing problem.
  // Only a LOW rate is flagged: it is the one reading that asks for action.
  const cvrLow = totalViews >= 20 && cvrNum < 5;

  const money = (n) => `RM ${Number(n || 0).toLocaleString("en-MY")}`;

  // Sparklines are grey: they show a shape, not a verdict.
  const TRAFFIC_HUE = PD.textMuted;

  const hasListings = myListings.length > 0;
  const forSale = myListings.filter((car) => car.status !== "sold");

  // Car-page traffic by platform, summed across every car.
  const carChannelRows = Object.values(channelMap).flat();
  // Mini-page traffic by platform. The RPC calls them visits/card_clicks; they
  // are the same two ideas as views/enquiries, so they are renamed once here
  // rather than teaching ChannelBreakdown a second row shape.
  const miniChannelRows = (minipageStats.byChannel || []).map((r) => ({
    channel: r.channel,
    views: Number(r.visits) || 0,
    enquiries: Number(r.card_clicks) || 0,
  }));
  const TRAFFIC_VIEWS = [
    { key: "all", label: t("salesmanPremium.perf.all") },
    { key: "cars", label: t("salesmanPremium.perf.carPages") },
    { key: "minipage", label: t("salesmanPremium.perf.miniPage") },
  ];
  // ChannelBreakdown already sums duplicate channels, so "All" is a plain
  // concat — no need to merge by hand.
  const trafficRows = trafficView === "cars" ? carChannelRows
    : trafficView === "minipage" ? miniChannelRows
    : [...carChannelRows, ...miniChannelRows];

  // A card that cannot say anything useful yet says WHAT unlocks it, rather
  // than drawing an empty chart or a row of zeroes.
  const NotYet = ({ children }) => (
    <p style={{ margin: 0, padding: "18px", fontSize: T.size.base, color: PD.textMuted, lineHeight: 1.6 }}>
      {children}
    </p>
  );

  // Tabular figures on every number that changes, so a column of them does
  // not wobble (DASHBOARD_DESIGN.md §3).
  const NUM = { fontVariantNumeric: "tabular-nums" };

  // One row shape for every list on this tab: name + a muted detail line on
  // the left, one number on the right. It replaces the fixed-width column
  // grids that pushed four numbers across a 375px phone.
  const Row = ({ label, detail, value, valueColor, last }) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "11px 18px", borderBottom: last ? "none" : `1px solid ${PD.line}` }}>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: T.size.base, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</p>
        {detail && <p style={{ ...NUM, margin: "2px 0 0", fontSize: T.size.sm, color: PD.textMuted }}>{detail}</p>}
      </div>
      <span style={{ ...NUM, flexShrink: 0, fontSize: T.size.base, fontWeight: T.weight.bold, color: valueColor || PD.text }}>{value}</span>
    </div>
  );

  const Bar = ({ pct, hue }) => (
    <div style={{ height: 6, borderRadius: PD.radius.pill, background: PD.hover, overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: hue, borderRadius: PD.radius.pill }} />
    </div>
  );

  // Neutral bar colour. Red is kept for the one thing the rep should fix, so
  // it only means something if nothing else on the page is coloured.
  const BAR = PD.textMuted;

  const renderSelling = () => {
    const { funnel, speed, loss, sources, closeRate, insights } = perf;

    if (!perf.hasLeads) {
      return (
        <div style={{ ...CARD, padding: "22px 20px", textAlign: "center" }}>
          <Target size={20} color={PD.textMuted} style={{ marginBottom: 8 }} />
          <p style={{ margin: 0, fontSize: T.size.base, fontWeight: T.weight.semibold, color: PD.text }}>
            {t("salesmanPremium.perf.noLeadsTitle")}
          </p>
          <p style={{ margin: "4px 0 0", fontSize: T.size.sm, color: PD.textMuted, lineHeight: 1.5 }}>
            {t("salesmanPremium.perf.noLeadsBody")}
          </p>
        </div>
      );
    }

    const [focus, ...rest] = insights;
    const others = rest.slice(0, 2);
    const funnelTop = funnel.rows[0]?.reached || 1;

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

        {/* ── 1. The one thing to fix. Insights are already ranked most costly
            first (buildInsights), so the top one is shown open with its action
            and the next two sit underneath, collapsed. ── */}
        <div style={CARD}>
          <div style={{ padding: isMobile ? "16px" : "18px 20px" }}>
            <p style={{ ...EYEBROW, margin: 0 }}>{focus.tone === "good" ? t("salesmanPremium.perf.whereStand") : t("salesmanPremium.perf.fixFirst")}</p>
            <p style={{ ...NUM, margin: "8px 0 0", fontSize: T.size.lg, fontWeight: T.weight.bold, color: PD.text, lineHeight: 1.35 }}>
              {insText(focus, "title")}
            </p>
            <p style={{ margin: "6px 0 0", fontSize: T.size.base, color: PD.textSec, lineHeight: 1.6 }}>{insText(focus, "body")}</p>
            {focus.cta && onOpenTab && (
              <button className="lk-red"
                onClick={() => onOpenTab(focus.ctaTab)}
                style={{ marginTop: 14, display: "inline-flex", alignItems: "center", gap: 6, fontSize: T.size.base, fontWeight: T.weight.bold, padding: "9px 16px", borderRadius: PD.radius.pill, border: "none", color: PD.onAccent, cursor: "pointer", fontFamily: "inherit" }}
              >
                {ctaText(focus)} <ChevronRight size={14} />
              </button>
            )}
          </div>
          {others.length > 0 && (
            <div style={{ borderTop: `1px solid ${PD.line}` }}>
              <p style={{ ...EYEBROW, margin: 0, padding: "12px 18px 4px" }}>{t("salesmanPremium.perf.alsoLook")}</p>
              {others.map((ins, i) => {
                const open = openInsights.has(ins.key);
                return (
                  <div key={ins.key} style={{ borderBottom: i < others.length - 1 ? `1px solid ${PD.line}` : "none" }}>
                    <button
                      onClick={() => toggleInsight(ins.key)}
                      aria-expanded={open}
                      style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "11px 18px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}
                    >
                      <span style={{ ...NUM, flex: 1, minWidth: 0, fontSize: T.size.base, fontWeight: T.weight.semibold, color: PD.text }}>{insText(ins, "title")}</span>
                      {open
                        ? <ChevronUp size={15} style={{ color: PD.textMuted, flexShrink: 0 }} />
                        : <ChevronDown size={15} style={{ color: PD.textMuted, flexShrink: 0 }} />}
                    </button>
                    {open && (
                      <div style={{ padding: "0 18px 13px" }}>
                        <p style={{ margin: 0, fontSize: T.size.base, color: PD.textSec, lineHeight: 1.6 }}>{insText(ins, "body")}</p>
                        {ins.cta && onOpenTab && (
                          <button
                            onClick={() => onOpenTab(ins.ctaTab)}
                            style={{ marginTop: 10, fontSize: T.size.sm, fontWeight: T.weight.semibold, padding: "6px 12px", borderRadius: PD.radius.pill, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" }}
                          >
                            {ctaText(ins)}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── 2. Close rate: one number, its trend, and the counts behind it
            on one line. It used to be four equal tiles, each in its own colour. ── */}
        <div style={CARD}>
          <div style={CARD_HEADER}>
            <span>{t("salesmanPremium.perf.closeRate")}</span>
            <span style={{ fontSize: T.size.xs, fontWeight: T.weight.normal, letterSpacing: 0, textTransform: "none", color: PD.textMuted }}>
              {t("salesmanPremium.perf.allTime")}
            </span>
          </div>
          <div style={{ padding: "16px 18px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span style={{ ...STAT, ...NUM, fontSize: T.size.statLg }}>
                {closeRate.rate !== null ? `${closeRate.rate}%` : "—"}
              </span>
              {closeRate.trend !== null && (
                <span style={{ ...NUM, fontSize: T.size.sm, fontWeight: T.weight.semibold, color: closeRate.trend >= 0 ? PD.up : PD.accentText }}>
                  {closeRate.trend >= 0 ? "+" : "−"}{t("salesmanPremium.perf.pts", { n: Math.abs(closeRate.trend) })}
                  <span style={{ fontWeight: T.weight.normal, color: PD.textMuted }}> {t("salesmanPremium.perf.last30vs", { current: closeRate.current, previous: closeRate.previous })}</span>
                </span>
              )}
            </div>
            <p style={{ ...NUM, margin: "8px 0 0", fontSize: T.size.sm, color: PD.textMuted }}>
              {t("salesmanPremium.perf.closeCounts", { won: closeRate.won, lost: closeRate.lost, total: closeRate.total })}
            </p>
          </div>
        </div>

        {/* ── 3. Funnel. Grey bars; the weakest step is the only red thing. ── */}
        <div style={CARD}>
          <div style={CARD_HEADER}>
            <span>{t("salesmanPremium.perf.whereStop")}</span>
            <span style={{ fontSize: T.size.xs, fontWeight: T.weight.normal, letterSpacing: 0, textTransform: "none", color: PD.textMuted }}>
              {t("salesmanPremium.perf.furthest")}
            </span>
          </div>
          {historyError ? (
            <NotYet>
              {t("salesmanPremium.perf.historyError")}
            </NotYet>
          ) : (
            <div style={{ padding: "6px 18px 14px" }}>
              {funnel.rows.map((row) => {
                const isWeak = funnel.weakest?.stage === row.stage;
                const pct = Math.round((row.reached / funnelTop) * 100);
                return (
                  <div key={row.stage} style={{ padding: "8px 0" }}>
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, marginBottom: 5 }}>
                      <span style={{ fontSize: T.size.base, color: PD.text, fontWeight: isWeak ? T.weight.semibold : T.weight.normal, minWidth: 0 }}>
                        {t(`salesmanPremium.stages.${row.stage}`, { defaultValue: row.label })}
                        {isWeak && (
                          <span style={{ marginLeft: 8, fontSize: T.size.xs, fontWeight: T.weight.bold, color: PD.accentText, textTransform: "uppercase", letterSpacing: T.track.label }}>
                            {t("salesmanPremium.perf.weakest")}
                          </span>
                        )}
                      </span>
                      <span style={{ ...NUM, fontSize: T.size.base, fontWeight: T.weight.bold, color: PD.text, flexShrink: 0 }}>
                        {row.reached}
                      </span>
                    </div>
                    <Bar pct={pct} hue={isWeak ? PD.accent : BAR} />
                    {row.dropOffPct !== null && row.lostHere > 0 && (
                      <p style={{ ...NUM, margin: "5px 0 0", fontSize: T.size.sm, color: isWeak ? PD.accentText : PD.textMuted }}>
                        {t("salesmanPremium.perf.stoppedHere", { n: row.lostHere, pct: row.dropOffPct })}
                      </p>
                    )}
                  </div>
                );
              })}
              <p style={{ margin: "8px 0 0", fontSize: T.size.sm, color: PD.textMuted, lineHeight: 1.5 }}>
                {historyLoading
                  ? t("salesmanPremium.perf.loadingHistory")
                  : t("salesmanPremium.perf.funnelNote")}
              </p>
            </div>
          )}
        </div>

        {/* ── 4. Supporting detail, folded away. Reply speed, loss reasons and
            lead sources explain the number above; they are not what the rep
            opened the tab for, so they no longer compete with it. ── */}
        <button
          onClick={() => setShowDetail((v) => !v)}
          aria-expanded={showDetail}
          style={{ ...CARD, width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "14px 18px", border: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}
        >
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontSize: T.size.base, fontWeight: T.weight.semibold, color: PD.text }}>{t("salesmanPremium.perf.moreDetail")}</span>
            <span style={{ display: "block", marginTop: 2, fontSize: T.size.sm, color: PD.textMuted }}>{t("salesmanPremium.perf.moreDetailSub")}</span>
          </span>
          {showDetail ? <ChevronUp size={16} color={PD.textMuted} /> : <ChevronDown size={16} color={PD.textMuted} />}
        </button>

        {showDetail && (
          <>
            <div style={CARD}>
              <div style={CARD_HEADER}><span>{t("salesmanPremium.perf.replySpeed")}</span></div>
              {speed.tracked === 0 ? (
                <NotYet>
                  {t("salesmanPremium.perf.noReplyTimes")}
                </NotYet>
              ) : (
                <>
                  <Row label={t("salesmanPremium.perf.typicalReply")} detail={t("salesmanPremium.perf.medianAcross", { n: speed.tracked })} value={fmtDur(speed.medianMins)} />
                  <Row
                    label={t("salesmanPremium.perf.within1h")}
                    detail={speed.fast.settled ? t("salesmanPremium.perf.closedOf", { won: speed.fast.won, settled: speed.fast.settled }) : t("salesmanPremium.perf.noneSettled")}
                    value={speed.fast.closeRate !== null ? `${speed.fast.closeRate}%` : "—"}
                  />
                  <Row
                    label={t("salesmanPremium.perf.later")}
                    detail={speed.slow.settled ? t("salesmanPremium.perf.closedOf", { won: speed.slow.won, settled: speed.slow.settled }) : t("salesmanPremium.perf.noneSettled")}
                    value={speed.slow.closeRate !== null ? `${speed.slow.closeRate}%` : "—"}
                    last={speed.coverage >= 100}
                  />
                  {speed.coverage < 100 && (
                    <p style={{ margin: 0, padding: "10px 18px", fontSize: T.size.sm, color: PD.textMuted }}>
                      {t("salesmanPremium.perf.basedOn", { pct: speed.coverage })}
                    </p>
                  )}
                </>
              )}
            </div>

            <div style={CARD}>
              <div style={CARD_HEADER}><span>{t("salesmanPremium.perf.whyLost")}</span></div>
              {loss.lostTotal === 0 ? (
                <NotYet>{t("salesmanPremium.perf.noLost")}</NotYet>
              ) : (
                <div style={{ padding: "6px 18px 14px" }}>
                  {loss.rows.map((row) => (
                    <div key={row.reason} style={{ padding: "8px 0" }}>
                      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, marginBottom: 5 }}>
                        <span style={{ fontSize: T.size.base, color: row.recorded ? PD.text : PD.textMuted, minWidth: 0 }}>{reasonLabel(row.reason)}</span>
                        <span style={{ ...NUM, fontSize: T.size.base, fontWeight: T.weight.bold, color: PD.text, flexShrink: 0 }}>
                          {row.count} <span style={{ fontSize: T.size.sm, fontWeight: T.weight.normal, color: PD.textMuted }}>({row.pct}%)</span>
                        </span>
                      </div>
                      <Bar pct={row.pct} hue={row.recorded ? BAR : PD.textMuted} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={CARD}>
              <div style={CARD_HEADER}>
                <span>{t("salesmanPremium.perf.leadSources")}</span>
                <span style={{ fontSize: T.size.xs, fontWeight: T.weight.normal, letterSpacing: 0, textTransform: "none", color: PD.textMuted }}>
                  {t("salesmanPremium.perf.closeRate")}
                </span>
              </div>
              {sources.rows.map((row, idx) => (
                <Row
                  key={row.source}
                  label={srcLabel(row.source)}
                  detail={`${t("salesmanPremium.perf.nLeads", { count: row.total })}${row.valueWon ? ` · ${t("salesmanPremium.perf.moneyWon", { amount: money(row.valueWon) })}` : ""}`}
                  value={row.closeRate !== null ? `${row.closeRate}%` : "—"}
                  valueColor={row.closeRate === null ? PD.textMuted : undefined}
                  last={idx === sources.rows.length - 1}
                />
              ))}
              <p style={{ margin: 0, padding: "10px 18px", borderTop: `1px solid ${PD.line}`, fontSize: T.size.sm, color: PD.textMuted, lineHeight: 1.5 }}>
                {t("salesmanPremium.perf.sourceNote")}
              </p>
            </div>
          </>
        )}
      </div>
    );
  };

  // Desktop (owner, 2026-10-25: "too wide"): two half-width columns. Left =
  // tap-through, then by car, then by platform; right = the views chart on
  // top, empty below. A phone stacks them, the chart right after tap-through.
  const listGrid = isMobile
    ? { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gridTemplateAreas: postStatsUserId ? '"tap" "chart" "post" "car" "plat"' : '"tap" "chart" "car" "plat"', gap: 12, alignItems: "start" }
    : { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gridTemplateAreas: postStatsUserId ? '"tap chart" "car chart" "plat post"' : '"tap chart" "car chart" "plat ."', gridTemplateRows: "auto auto 1fr", gap: 12, alignItems: "start" };
  const views7 = viewsD.reduce((a, b) => a + b, 0);

  const renderListings = () => (
    <div style={hasListings ? listGrid : undefined}>
      {/* One card where there were four tiles. WhatsApp taps (30 days) is a
          Dashboard tile and "Enquiries" was the Inbox count, so what is left
          is the one figure only this tab has: how many viewers tap through.
          Taps and views ride along as its working. */}
      {hasListings && (
        <div style={{ ...CARD, gridArea: "tap", padding: isMobile ? "16px" : "18px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={EYEBROW}>{t("salesmanPremium.perf.tapThrough")}</span>
            {cvrLow && (
              <span style={{ fontSize: T.size.xs, fontWeight: T.weight.bold, padding: "2px 8px", borderRadius: PD.radius.pill, background: PD.raised, color: PD.accentText }}>
                {t("salesmanPremium.perf.low")}
              </span>
            )}
          </div>
          <p style={{ ...STAT, ...NUM, margin: "8px 0 0", fontSize: isMobile ? T.size.stat : T.size.statLg }}>{cvr !== null ? `${cvr}%` : "—"}</p>
          <p style={{ ...NUM, margin: "6px 0 0", fontSize: T.size.sm, color: PD.textSec }}>
            {t("salesmanPremium.perf.nWaTaps", { count: totalWA })} · {t("salesmanPremium.dash.nViews", { count: totalViews })} · {t("salesmanPremium.dash.last30")}
          </p>
        </div>
      )}

      {/* The views line, on its own card so it can be big enough to read. */}
      {hasListings && (
        <div style={{ ...CARD, gridArea: "chart", padding: isMobile ? "16px" : "18px 20px" }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <span style={EYEBROW}>{t("salesmanPremium.perf.listingViews")}</span>
            <span style={{ fontSize: T.size.sm, color: PD.textMuted }}>{t("salesmanPremium.perf.last7")}</span>
          </div>
          <p style={{ ...STAT, ...NUM, margin: "8px 0 0", fontSize: isMobile ? T.size.stat : T.size.statLg }}>{views7}</p>
          <Spark data={viewsD} hue={PD.chart.views} id="views" height={isMobile ? 90 : 150} />
        </div>
      )}

      {/* Seller Pro: views and likes of each social post. Right column under the chart. */}
      {postStatsUserId && (
        <PostStatsCard userId={postStatsUserId} cars={myListings} isMobile={isMobile} style={{ gridArea: hasListings ? "post" : undefined }} />
      )}

      {/* Nothing listed yet — every number above is a zero and no chart can
          have anything in it. Say the one thing that changes that. */}
      {!hasListings && (
        <div style={{ ...CARD, padding: "22px 20px", marginBottom: 12, textAlign: "center" }}>
          <TrendingUp size={20} color={PD.textMuted} style={{ marginBottom: 8 }} />
          <p style={{ margin: 0, fontSize: T.size.base, fontWeight: T.weight.semibold, color: PD.text }}>
            {t("salesmanPremium.perf.noTrafficTitle")}
          </p>
          <p style={{ margin: "4px 0 0", fontSize: T.size.sm, color: PD.textMuted, lineHeight: 1.5 }}>
            {t("salesmanPremium.perf.noTrafficBody")}
          </p>
          {onAddListing && (
            <button className="lk-red"
              onClick={onAddListing}
              style={{ marginTop: 14, display: "inline-flex", alignItems: "center", gap: 6, fontSize: T.size.base, fontWeight: T.weight.bold, padding: "9px 16px", borderRadius: PD.radius.pill, border: "none", color: PD.onAccent, cursor: "pointer", fontFamily: "inherit" }}
            >
              <Plus size={14} /> {t("salesmanPremium.perf.addListing")}
            </button>
          )}
        </div>
      )}

      {forSale.length > 0 && (
        <div style={{ ...CARD, gridArea: "car" }}>
          <div style={CARD_HEADER}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
              <BarChart2 size={13} /> {t("salesmanPremium.perf.tapByCar")}
            </span>
            {/* Same rolling window as the tiles above — this table reads the
                same carStatsMap, so it was mislabelled for the same reason. */}
            <span style={{ fontSize: T.size.xs, fontWeight: T.weight.normal, letterSpacing: 0, textTransform: "none", color: PD.textMuted }}>
              {t("salesmanPremium.perf.last30")}
            </span>
          </div>
          {/* Most-viewed first. Rows, not a 4-column grid, so a phone never
              squeezes three number columns beside a car name. */}
          {/* Cars still for sale: a sold car's tap-through has nothing left to fix. */}
          {[...forSale]
            .sort((a, b) => (carStatsMap[b.id]?.views || 0) - (carStatsMap[a.id]?.views || 0))
            .map((car, idx, arr) => {
              const s = carStatsMap[car.id] ?? {};
              const v = s.views || 0;
              const w = s.enquiries || 0;
              const rate = v > 0 ? (w / v) * 100 : null;
              const low = v >= 20 && rate !== null && rate < 5;
              return (
                <Row
                  key={car.id}
                  label={[car.year, car.brand, car.model].filter(Boolean).join(" ")}
                  detail={`${t("salesmanPremium.dash.nViews", { count: v })} · ${t("salesmanPremium.perf.nWaTaps", { count: w })}`}
                  value={rate !== null ? `${rate.toFixed(1)}%` : "—"}
                  valueColor={low ? PD.accentText : rate === null ? PD.textMuted : undefined}
                  last={idx === arr.length - 1}
                />
              );
            })}
        </div>
      )}

      {/* Where the traffic actually came from. Two sources, shown apart and
          together: car listing pages (a shared car link) and the mini page
          (drevo.my/s/<slug> — the Instagram/TikTok bio link). The Analytics
          tab previously showed only the car half, so every visit that arrived
          through a bio link was invisible here even though the dashboard
          already had the numbers. */}
      {(carChannelRows.length > 0 || miniChannelRows.length > 0) && (
        <div style={{ ...CARD, gridArea: hasListings ? "plat" : undefined, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
            <span style={EYEBROW}>{t("salesmanPremium.perf.trafficByPlatform")}</span>
            <div style={{ display: "flex", gap: 2, padding: 3, background: PD.raised, borderRadius: PD.radius.pill, flexWrap: "wrap" }}>
              {TRAFFIC_VIEWS.map(({ key, label }) => {
                const on = trafficView === key;
                return (
                  <button
                    key={key}
                    aria-pressed={on}
                    onClick={() => setTrafficView(key)}
                    style={{
                      fontSize: T.size.sm, fontWeight: T.weight.semibold, padding: "5px 12px",
                      borderRadius: PD.radius.pill, cursor: "pointer", fontFamily: "inherit", border: "none",
                      background: on ? PD.hover : "transparent",
                      color: on ? PD.text : PD.textMuted,
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          <ChannelBreakdown
            theme="premium"
            rows={trafficRows}
            metric="views"
            title=""
            viewsLabel={trafficView === "minipage" ? t("salesmanPremium.dash.visitsLower") : t("salesmanPremium.perf.viewsLower")}
            enquiriesLabel={trafficView === "minipage" ? t("salesmanPremium.dash.clicksLower") : "WA"}
            emptyHint={
              trafficView === "minipage"
                ? t("salesmanPremium.perf.emptyMini")
                : t("salesmanPremium.perf.emptyCars")
            }
          />
          <p style={{ margin: "10px 0 0", fontSize: T.size.sm, color: PD.textMuted, lineHeight: 1.5 }}>
            {t("salesmanPremium.perf.platformNote")}
          </p>
        </div>
      )}

    </div>
  );

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
        <p style={{ margin: 0, fontSize: T.size.xl, fontWeight: T.weight.bold, color: PD.text, letterSpacing: T.track.tight }}>
          {t("salesmanPremium.perf.title")}
        </p>
        <span style={{ fontSize: T.size.sm, color: PD.textMuted }}>
          {sub === "selling" ? t("salesmanPremium.perf.subSelling") : null}
        </span>
      </div>

      {/* Sales first: true of both halves, so it sits above the switcher.
          Commission and cars sold are ALL TIME (SalesmanPremium.jsx
          refreshSales). "Sold this month" is the Dashboard's tile, not repeated. */}
      <div style={{ ...CARD, marginBottom: 12, fontVariantNumeric: "tabular-nums" }}>
        <div style={{ padding: isMobile ? "16px" : "18px 20px" }}>
          <p style={{ ...EYEBROW, margin: 0 }}>{t("salesmanPremium.perf.commissionAll")}</p>
          <p style={{ ...STAT, margin: "6px 0 0", fontSize: T.size.hero }}>
            {commission !== null ? money(commission) : "—"}
          </p>
          <p style={{ margin: "8px 0 0", fontSize: T.size.base, color: PD.textSec }}>
            <b style={{ color: PD.text }}>{soldCount}</b> {t("salesmanPremium.perf.carsLower")} · {t("salesmanPremium.perf.allTimeLower")}
          </p>
        </div>
        {brokerRows.length > 0 && (
          <>
            <button
              onClick={() => setShowBroker((v) => !v)}
              aria-expanded={showBroker}
              style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px 18px", background: "transparent", border: "none", borderTop: `1px solid ${PD.line}`, cursor: "pointer", fontFamily: "inherit", color: PD.textSec, fontSize: T.size.base, fontWeight: T.weight.semibold }}
            >
              <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, minWidth: 0 }}>
                <span>{t("salesmanPremium.bk.header")} <b style={{ color: PD.text }}>{money(brokerPaid + brokerOwed)}</b></span>
                <span style={{ fontSize: T.size.sm, fontWeight: T.weight.medium, color: PD.textMuted }}>
                  {brokerPaid > 0 ? t("salesmanPremium.bk.receivedAmt", { amount: money(brokerPaid) }) : ""}{brokerPaid > 0 && brokerOwed > 0 ? " · " : ""}{brokerOwed > 0 ? t("salesmanPremium.bk.notYetAmt", { amount: money(brokerOwed) }) : ""}{brokerSold.length === 0 ? t("salesmanPremium.bk.waiting") : ""}
                </span>
              </span>
              {showBroker ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {showBroker && brokerRows.map((r) => {
              const st = brokerState(r);
              const wa = st.chase && r.dealer_phone ? `https://wa.me/${r.dealer_phone}?text=${encodeURIComponent(t("salesmanPremium.bk.chaseMsg", { car: r.car_label }))}` : null;
              return (
              <div key={r.id} style={{ padding: "11px 18px", borderTop: `1px solid ${PD.line}`, display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: T.size.base, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.car_label}</span>
                    <span style={{ display: "block", fontSize: T.size.sm, color: PD.textMuted }}>{r.dealer_name} · {r.buyer_name} · {st.text}</span>
                  </span>
                  <span style={{ flexShrink: 0, fontSize: T.size.base, fontWeight: T.weight.bold, color: r.received_at ? PD.up : PD.text }}>
                    {r.status === "sold" ? `+${money(r.commission_amount)}` : "—"}
                  </span>
                </div>
                {st.ask && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" disabled={brokerBusy === r.id} onClick={() => answerReceived(r, true)}
                      className="lk-red" style={{ flex: 1, minHeight: 40, borderRadius: 10, border: "none", color: "#fff", fontWeight: T.weight.semibold, fontFamily: "inherit", cursor: "pointer" }}>{t("salesmanPremium.bk.btnReceived")}</button>
                    <button type="button" disabled={brokerBusy === r.id} onClick={() => answerReceived(r, false)}
                      style={{ flex: 1, minHeight: 40, borderRadius: 10, border: "none", background: PD.raised, color: PD.text, fontWeight: T.weight.semibold, fontFamily: "inherit", cursor: "pointer" }}>{t("salesmanPremium.bk.btnNotReceived")}</button>
                  </div>
                )}
                {wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer"
                    style={{ minHeight: 40, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 10, background: PD.raised, color: PD.text, fontWeight: T.weight.semibold, textDecoration: "none" }}>{t("salesmanPremium.bk.settle")}</a>
                )}
              </div>
              );
            })}
          </>
        )}
        {commissionDetails.length > 0 && (
          <>
            <button
              onClick={() => setShowSales((v) => !v)}
              aria-expanded={showSales}
              style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px 18px", background: "transparent", border: "none", borderTop: `1px solid ${PD.line}`, cursor: "pointer", fontFamily: "inherit", color: PD.textSec, fontSize: T.size.base, fontWeight: T.weight.semibold }}
            >
              {t("salesmanPremium.perf.recentSales")}
              {showSales ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {showSales && commissionDetails.map((c, i) => (
              <div
                key={i}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "11px 18px", borderTop: `1px solid ${PD.line}` }}
              >
                <span style={{ fontSize: T.size.base, color: PD.text, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {[c.year, c.brand, c.model].filter(Boolean).join(" ")}
                </span>
                <span style={{ flexShrink: 0, fontSize: T.size.base, fontWeight: T.weight.bold, color: PD.up }}>
                  +{money(c.commission_amount)}
                </span>
              </div>
            ))}
          </>
        )}
      </div>

      <SubTabs
        premium
        value={sub}
        onChange={setSub}
        items={[
          { key: "selling", label: t("salesmanPremium.perf.selling") },
          { key: "listings", label: t("salesmanPremium.perf.listings") },
        ]}
      />

      {sub === "selling" ? renderSelling() : renderListings()}
    </div>
  );
}
