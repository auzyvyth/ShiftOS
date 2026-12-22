// MKT-OVERVIEW (owner, 2026-12-21): Console > Marketplace > Overview. Every buyer-side number for
// drevo.my in ONE tab. It replaced three tabs that each held part of it:
//   Funnel  (visits -> taps -> leads, searches, top cars, DrevoOS sign-up pages)
//   Traffic (engaged / bounced / machines per seller)
//   Volume  (cars for sale, sellers)
// Buyers and Assistant keep their own tabs for their full lists; their headline numbers are here.
//
// How it connects:
//   data      useOverviewData.js -> superadmin database functions (no direct table reads)
//   counting  SQL get_marketplace_overview (migration 20261225a): visitor = one browser tab session,
//             machines left out. Page groups: _mkt_page_group() in SQL + labels.js here.
//   tracking  pages send page_view via src/hooks/useMarketplaceTracking.js; Deals offer taps,
//             Find me requests and chats send events from DealsPage.jsx, FindMeWizard.jsx, useChat.js.
//   fixes     FixList.jsx      share links  ShareLinks.jsx      look + motion  parts.jsx
//
// Look: the dealer dashboard (docs/DASHBOARD_DESIGN.md) on a white surface inside the dark console.
// Owner rules: no tint (colour only on borders and text), no pill shapes, no badges.
import React, { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { channelMeta } from "../../../utils/detectChannel";
import { humanLabel } from "../../../utils/searchTracking";
import FixList from "./FixList";
import ShareLinks from "./ShareLinks";
import { useOverviewData } from "./useOverviewData";
import { PAGE_ORDER, pageLabel } from "./labels";
import {
  Bar, Btn, DOWN, DayLine, Delta, INK, LABEL, LINE, MOTION_CSS, MUTED, NUM, Panel, RED, ROW, Table, Tile, UP, chg, fmt, pct,
} from "./parts";

const RANGES = [7, 30, 90];

function RangePicker({ days, setDays }) {
  return (
    <div className="mo-seg" style={{ display: "inline-flex", border: `1px solid ${LINE}`, borderRadius: 8, overflow: "hidden" }}>
      {RANGES.map((d, ix) => (
        <button key={d} type="button" onClick={() => setDays(d)}
          style={{ fontSize: 12, fontWeight: 600, padding: "6px 12px", background: "transparent", cursor: "pointer", fontFamily: "inherit", border: "none", borderLeft: ix ? `1px solid ${LINE}` : "none", color: days === d ? INK : MUTED, borderBottom: `2px solid ${days === d ? RED : "transparent"}` }}>
          {d} days
        </button>
      ))}
    </div>
  );
}

// The buyer's path, step by step, each bar as wide as its share of all visitors.
function Journey({ t, i }) {
  const steps = [
    { label: "Visited the marketplace", v: t.visitors },
    { label: "Stayed 10 seconds or more", v: t.engaged },
    { label: "Opened a car or a deal", v: t.opened_car },
    { label: "Opened a seller's page", v: t.opened_seller },
    { label: "Contacted a seller", v: t.contacted },
    { label: "Sent a Find me request", v: t.findme },
  ];
  return (
    <Panel i={i} title="What visitors did" note="Each step counts visitors who did it at least once.">
      {steps.map((s, ix) => (
        <Bar key={s.label} i={ix} label={s.label} value={s.v} max={t.visitors}
          color={ix === 4 ? RED : undefined}
          right={<>{fmt(s.v)} <span style={{ color: MUTED }}>{ix ? pct(s.v, t.visitors) : ""}</span></>} />
      ))}
    </Panel>
  );
}

function PagesPanel({ pages, i }) {
  const [open, setOpen] = useState(null);
  const byKey = new Map(pages.map((p) => [p.page, p]));
  // Every marketplace page shows, even with no visits yet, so a page that records nothing is visible.
  const rows = PAGE_ORDER.map((k) => byKey.get(k) || { page: k, visitors: 0, prev: 0, landed: 0, engaged: 0, contacted: 0, channels: {} })
    .map((p) => {
      const ch = Object.entries(p.channels || {}).sort((a, b) => b[1] - a[1]);
      const named = ch.find(([k]) => k !== "direct");
      return { ...p, _key: p.page, top: named ? channelMeta(named[0]).label : ch.length ? "Direct" : "—", ch };
    });
  const sel = rows.find((r) => r.page === open);
  return (
    <Panel i={i} title="Every page" note="Tap a row to see where that page's visitors came from. Direct means the browser gave no clue.">
      <Table
        initialSort="visitors"
        onRow={(r) => setOpen((o) => (o === r.page ? null : r.page))}
        cols={[
          { key: "page", label: "Page", render: (r) => <span style={{ fontWeight: open === r.page ? 700 : 500 }}>{pageLabel(r.page)}</span> },
          { key: "visitors", label: "Visitors", num: true },
          { key: "chg", label: "Change", num: true, sort: false, render: (r) => <Delta value={chg(r.visitors, r.prev)} /> },
          { key: "landed", label: "Started here", num: true },
          { key: "engaged", label: "Stayed", num: true },
          { key: "contacted", label: "Contacted", num: true },
          { key: "top", label: "Top source", muted: true },
        ]}
        rows={rows}
      />
      {sel && (
        <div className="mo-open" style={{ border: `1px solid ${LINE}`, borderRadius: 8, padding: "10px 12px", marginTop: 10 }}>
          <div style={{ ...LABEL, marginBottom: 8 }}>{pageLabel(sel.page)} · where visitors came from</div>
          {sel.ch.length === 0 ? <div style={{ fontSize: 12, color: MUTED }}>No visitors in this period yet.</div>
            : sel.ch.slice(0, 8).map(([k, n], ix) => <Bar key={k} i={ix} label={channelMeta(k).label} value={n} max={sel.ch[0][1]} />)}
        </div>
      )}
    </Panel>
  );
}

function ChannelsPanel({ channels, i }) {
  const rows = channels.filter((c) => c.visitors > 0);
  const max = rows.reduce((m, c) => Math.max(m, c.visitors), 0);
  return (
    <Panel i={i} title="Where visitors came from" note="Red figure: visitors who contacted a seller.">
      {rows.length === 0 ? <div style={{ fontSize: 12, color: MUTED }}>No visitors in this period.</div>
        : rows.slice(0, 10).map((c, ix) => (
          <Bar key={c.channel} i={ix} label={channelMeta(c.channel).label} value={c.visitors} max={max}
            right={<>{fmt(c.visitors)}{c.contacted ? <span style={{ color: DOWN }}> · {fmt(c.contacted)}</span> : null}</>} />
        ))}
    </Panel>
  );
}

function SellersPanel({ sellers, traffic, i }) {
  const eng = new Map((traffic || []).map((r) => [r.seller_slug, r]));
  const rows = (sellers || []).map((s) => ({ ...s, _key: s.slug, engaged: Number(eng.get(s.slug)?.engaged) || 0 }));
  return (
    <Panel i={i} title="Sellers" note="From Drevo means the visitor started on a Drevo page or came through your tagged post, not the seller's own link.">
      <Table
        initialSort="from_drevo"
        cols={[
          { key: "name", label: "Seller", max: 220, render: (r) => r.name || r.slug },
          { key: "reached", label: "Visitors", num: true },
          { key: "from_drevo", label: "From Drevo", num: true },
          { key: "own_link", label: "Own link", num: true },
          { key: "engaged", label: "Stayed", num: true },
          { key: "contacted", label: "Contacted", num: true },
        ]}
        rows={rows}
        empty="No seller was reached in this period."
      />
    </Panel>
  );
}

function SearchPanel({ search, top, i }) {
  if (!search && !top) return null;
  const noMatch = (search?.top_no_match || []).slice(0, 6);
  const cars = (top?.top_cars || []).slice(0, 6);
  return (
    <Panel i={i} title="Search and cars" note="What buyers searched for, and the cars they opened most.">
      {search && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8, marginBottom: 12 }}>
          <Tile i={0} label="Searches" value={search.searches} prev={search.prev?.searches} />
          <Tile i={1} bad label="Found no car" value={search.no_match} prev={search.prev?.no_match} sub={search.searches ? `${pct(search.no_match, search.searches)} of searches` : null} />
          <Tile i={2} label="Cars saved" value={search.saves} prev={search.prev?.saves} />
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
        <div>
          <div style={{ ...LABEL, marginBottom: 6 }}>Searches that found no car</div>
          {noMatch.length === 0 ? <div style={{ fontSize: 12, color: MUTED }}>None in this period.</div>
            : noMatch.map((r, ix) => <Bar key={r.label + ix} i={ix} label={humanLabel(r.label)} value={r.count} max={noMatch[0].count} color={RED} />)}
        </div>
        <div>
          <div style={{ ...LABEL, marginBottom: 6 }}>Most opened cars · WhatsApp taps</div>
          {cars.length === 0 ? <div style={{ fontSize: 12, color: MUTED }}>None in this period.</div>
            : cars.map((c, ix) => <Bar key={c.name + ix} i={ix} label={c.name} value={c.views} max={cars[0].views}
                right={<>{fmt(c.views)}{c.whatsapp ? <span style={{ color: DOWN }}> · {fmt(c.whatsapp)}</span> : null}</>} />)}
        </div>
      </div>
    </Panel>
  );
}

function NowPanel({ stock, leads, machines, assistant, landing, days, onOpenTab, i }) {
  const fails = assistant?.by_kind ? Object.values(assistant.by_kind).reduce((a, n) => a + (Number(n) || 0), 0) : null;
  const line = (label, value, extra) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "7px 0", borderBottom: `1px solid ${ROW}`, fontSize: 13 }}>
      <span style={{ color: INK }}>{label}</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, ...NUM }}>{value}{extra}</span>
    </div>
  );
  return (
    <Panel i={i} title="On the marketplace" note={`Stock is right now; the rest is the last ${days} days.`}>
      {stock && line("Used cars for sale", fmt(stock.cars_for_sale))}
      {stock && line("New-car model cards", fmt(stock.model_cards))}
      {stock && line("Live offers on Deals", `${fmt(stock.live_offers)} from ${fmt(stock.offer_sellers)} sellers`)}
      {stock && line("Open Find me requests", fmt(stock.findme_open))}
      {stock && line("Buyer accounts", `${fmt(stock.buyers_total)} (${fmt(stock.buyers_new)} new)`, <Btn onClick={() => onOpenTab("buyers")}>Open</Btn>)}
      {leads && line("Leads created", fmt(leads.cur), <Delta value={chg(leads.cur, leads.prev)} />)}
      {fails !== null && line("Assistant could not help a buyer", fmt(fails), <Btn onClick={() => onOpenTab("assistant")}>Open</Btn>)}
      {landing && line("DrevoOS sign-up pages", `${fmt(landing?.shiftos?.visits)} + ${fmt(landing?.for_salesmen?.visits)}`)}
      {machines !== undefined && line("Machines left out", fmt(machines))}
    </Panel>
  );
}

export default function MarketplaceOverview({ onOpenTab = () => {} }) {
  const [days, setDays] = useState(30);
  const [d, reload] = useOverviewData(days);
  const ov = d.ov;
  const t = ov?.totals;
  const prev = t?.prev || {};
  const grid2 = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 12 };
  // Remount the animated sections when the range changes, so they rise in again.
  const k = useMemo(() => `${days}-${d.at?.getTime() || 0}`, [days, d.at]);

  return (
    <div className="mo-wrap" style={{ fontFamily: "inherit", colorScheme: "dark" }}>
      <style>{MOTION_CSS}</style>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14, paddingBottom: 12, borderBottom: `1px solid ${LINE}` }}>
        <div>
          <div style={{ fontSize: 26, color: INK, fontFamily: "'Bebas Neue',sans-serif", letterSpacing: "0.06em", lineHeight: 1 }}>Marketplace</div>
          <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>Every page on drevo.my, where its visitors came from and what they did. Machines are left out.</div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <RangePicker days={days} setDays={setDays} />
          <Btn onClick={reload} disabled={d.loading} title="Read again"><RefreshCw size={13} className={d.loading ? "mo-spin" : undefined} /> {d.loading ? "Loading" : "Refresh"}</Btn>
        </div>
      </div>

      {d.error && (
        <Panel tone={RED} title="Could not load">
          <div style={{ fontSize: 13, color: INK }}>{d.error}</div>
          <div style={{ marginTop: 8 }}><Btn onClick={reload}>Try again</Btn></div>
        </Panel>
      )}

      {d.notLive && (
        <Panel tone={LINE} title="Waiting for tonight's database update" style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 13, color: INK, lineHeight: 1.5 }}>
            Visitors per page, share links, sellers and the fix list need database update <code>20261225a</code>, which runs between 12 and 9 AM.
            Searches, top cars and the rest below already work.
          </div>
        </Panel>
      )}

      {d.loading && !d.at ? (
        <div style={{ padding: 60, textAlign: "center", color: MUTED, fontSize: 13 }}>Loading the marketplace…</div>
      ) : (
        <div key={k} style={{ display: "grid", gap: 12 }}>
          {ov && <FixList i={0} fixes={ov.fixes} onOpenTab={onOpenTab} onReload={reload} />}

          {t && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
              <Tile i={1} label={`Visitors · ${days} days`} value={t.visitors} prev={prev.visitors} series={(ov.daily || []).map((x) => x.visitors)} />
              <Tile i={2} label="Stayed 10s or more" value={t.engaged} prev={prev.engaged} sub={pct(t.engaged, t.visitors)} />
              <Tile i={3} accent={RED} label="Contacted a seller" value={t.contacted} prev={prev.contacted} sub={pct(t.contacted, t.visitors)} series={(ov.daily || []).map((x) => x.contacted)} />
              <Tile i={4} label="Find me requests" value={t.findme} prev={prev.findme} />
            </div>
          )}

          {t && (
            <div style={grid2}>
              <Panel i={5} title={`Visitors per day · ${days} days`} note="Red dot: today so far.">
                <DayLine days={ov.daily || []} />
              </Panel>
              <Journey t={t} i={6} />
            </div>
          )}

          {ov && <PagesPanel pages={ov.pages || []} i={7} />}

          {ov && (
            <div style={grid2}>
              <ChannelsPanel channels={ov.channels || []} i={8} />
              <NowPanel i={9} stock={ov.stock} leads={ov.leads} machines={ov.machines} assistant={d.assistant} landing={d.landing} days={days} onOpenTab={onOpenTab} />
            </div>
          )}
          {!ov && (
            <NowPanel i={9} assistant={d.assistant} landing={d.landing} days={days} onOpenTab={onOpenTab} />
          )}

          <ShareLinks i={10} tags={ov?.tags || []} paths={ov?.paths || []} notLive={d.notLive} />

          {ov && <SellersPanel i={11} sellers={ov.sellers} traffic={d.traffic} />}

          <SearchPanel i={12} search={d.search} top={d.top} />

          {ov && (
            <Panel i={13} title="Most visited addresses" note="The 40 busiest addresses on the marketplace in this period.">
              <Table
                initialSort="visitors"
                maxHeight={360}
                cols={[
                  { key: "path", label: "Address", max: 360 },
                  { key: "page", label: "Page", muted: true, render: (r) => pageLabel(r.page) },
                  { key: "visitors", label: "Visitors", num: true },
                  { key: "contacted", label: "Contacted", num: true },
                ]}
                rows={(ov.paths || []).map((r) => ({ ...r, _key: r.path }))}
              />
            </Panel>
          )}
        </div>
      )}
      <style>{`.mo-spin{animation:moSpin 1s linear infinite}@keyframes moSpin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion: reduce){.mo-spin{animation:none}}`}</style>
    </div>
  );
}
