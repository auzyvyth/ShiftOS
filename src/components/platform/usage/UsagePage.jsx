// USAGE-PAGE (owner, 2027-01-01: "put every metrics in one page, 2 tabs, internal and external"):
// Console > Usage. Internal = sellers, dealers and signed-up buyers. External = visitors.
// It replaced Marketplace > Engagement and Marketplace > Feature use.
//
// How it connects:
//   counting  src/hooks/useUsageRecorder.js (page opens + taps) -> analytics_events / usage_daily
//   data      useUsageData.js -> get_usage_metrics (migration 20270123a) + two older functions
//   names     pages.js (every page, tab and button, and the "How to improve" lines)
//   rules     src/utils/usageRules.js (arrows and "Needs work", tested: npm run test:usage)
//   look      bits.jsx
import React, { useState } from "react";
import { channelMeta } from "../../../utils/detectChannel";
import { fill, needsWork } from "../../../utils/usageRules";
import ActivityLadder from "../ActivityLadder";
import InfoHint from "../../ui/InfoHint";
import { useUsageData } from "./useUsageData";
import { Delta, NeedsWork, Panel, Rows, Seg, Tiles, USAGE_CSS, num } from "./bits";
import * as P from "./pages";

const RANGES = [[7, "7 days"], [30, "30 days"], [90, "90 days"]];
const THEME_KEY = "xd_usage_theme";
const readTheme = () => { try { return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark"; } catch { return "dark"; } };

const dateWords = (iso) => new Date(iso).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });

// Sellers and dealers share one layout; only the lists and the audience differ.
function Team({ aud, usage, days, dark }) {
  const sellers = aud === "sellers";
  const prefix = sellers ? "s:" : "d:";
  const who = sellers ? "sellers" : "dealers";
  const a = usage.audience?.[aud] || { total: 0, yes: 0, no: 0 };
  const since = usage.since || {};
  // Counting has to cover the whole period before, or every arrow would point up.
  const tracked = !!since.dash && since.dash <= since.prev_day;
  const longEnough = !!since.dash && (Date.now() - Date.parse(since.dash)) / 86400000 >= Math.min(days, 14);
  const of = (rows) => (rows || []).filter((r) => r.aud === aud);

  const tabs = fill(sellers ? P.SELLER_TABS : P.DEALER_TABS, of(usage.tabs), (r) => r.key.slice(prefix.length), tracked);
  const taps = fill(sellers ? P.SELLER_TAPS : P.DEALER_TAPS, of(usage.taps), (r) => r.key.slice(prefix.length), tracked);
  const names = (sellers ? P.SELLER_FEATURES : P.DEALER_FEATURES).map((f) => [f, f]);
  const features = fill(names, of(usage.features), (r) => r.feature);
  const made = (name) => of(usage.made).find((r) => r.feature === name) || { cur: 0, prev: 0 };
  const used3 = usage.used3?.[aud] || { cur: 0, prev: 0 };
  const opened = usage.opened?.[aud] || { cur: 0, prev: 0 };

  // Panels that only one kind of account has are not "rarely used" for everyone, so only what fell
  // counts there; the 1-in-10 rule is for the main seller tabs and features.
  const items = [
    ...features.map((x) => ({ ...x, tip: P.TIPS[x.name] || P.TIP_FEATURE })),
    ...tabs.map((x) => ({ ...x, key: `tab-${x.key}`, name: `${x.name} tab`, tip: P.TIPS[x.key] || P.TIP_TAB,
      of: sellers && longEnough && ["listings", "leads", "chat", "analytics", "quote", "outreach", "loans"].includes(x.key) ? a.yes : undefined })),
  ];

  const consent = `Tabs, taps and features count only ${who} who said yes to usage counting: ${a.yes} of ${a.total} (${a.no} said no). Never a name.`;
  const sinceHint = since.dash ? ` Counting tabs and taps since ${dateWords(since.dash)}.` : " Tabs and taps start counting from the first one recorded.";

  return (
    <>
      <NeedsWork items={needsWork(items)} dark={dark} />
      <Tiles dark={dark} items={[
        { label: "Opened the dashboard", cur: opened.cur, prev: tracked ? opened.prev : 0, of: a.yes, hint: consent + sinceHint },
        { label: "Used 3+ features", cur: used3.cur, prev: used3.prev, of: a.yes, hint: consent },
        { label: "Leads added", cur: made("Leads added").cur, prev: made("Leads added").prev, hint: `Leads saved by ${who} who said yes.` },
        { label: "Cars listed", cur: made("Cars listed").cur, prev: made("Cars listed").prev, hint: "New-car model cards are not cars for sale, so they are left out." },
      ]} />
      <div className="us-grid">
        <Rows dark={dark} title={`Dashboard tabs opened · ${who}`} rows={tabs} hint={`How many ${who} opened each tab at least once.${sinceHint}`} />
        <Rows dark={dark} title={`Features used · ${who}`} rows={features} hint={`Counted from what was saved: a lead, a car, a Live. Number of ${who}, not number of times.`} />
        <Rows dark={dark} title={`Buttons tapped · ${who}`} rows={taps} hint={`Number of taps.${sinceHint}`} />
      </div>
    </>
  );
}

function Buyers({ usage, dark }) {
  const b = usage.buyers || {};
  const features = fill(P.BUYER_FEATURES.map((f) => [f, f]), b.features, (r) => r.feature);
  const raw = (name) => (b.features || []).find((r) => r.feature === name) || {};
  const made = (label, name) => ({ label, cur: Number(raw(name).made_cur) || 0, prev: Number(raw(name).made_prev) || 0 });
  return (
    <>
      <NeedsWork items={needsWork(features.map((x) => ({ ...x, tip: P.TIPS[x.name] || P.TIP_FEATURE })))} dark={dark} />
      <Tiles dark={dark} items={[
        { label: "New buyer accounts", cur: b.new_cur, prev: b.new_prev, hint: `${num(b.total)} buyer accounts in all.` },
        made("Cars saved", "Saved a car"),
        made("Find me requests", "Find me"),
        made("Chats with sellers", "Chat with a seller"),
      ]} />
      <Rows dark={dark} title="Features used · buyers" rows={features}
        hint="Signed-in buyers only. Button taps do not say who tapped, so they are under External. Buyer pages are listed there too." />
    </>
  );
}

function Spot({ name, row, main }) {
  return (
    <div className={`us-spot${main ? " us-main" : ""}`}>
      <b>{name}</b>
      <div className="us-fig">{num(row.cur)}</div>
      <Delta cur={row.cur} prev={row.prev} />
    </div>
  );
}

function External({ data, dark }) {
  const { usage, overview } = data;
  const t = overview?.totals;
  const prev = t?.prev || {};
  const xtaps = usage?.xtaps || [];
  const tap = (key) => fill([[key, key]], xtaps, (r) => r.key)[0];
  const taps = fill(P.PUBLIC_TAPS, xtaps, (r) => r.key);
  const pages = usage ? fill(P.PUBLIC_PAGES, usage.pages, (r) => r.page) : [];
  const channels = (overview?.channels || []).filter((c) => c.visitors > 0)
    .map((c) => ({ key: c.channel, name: channelMeta(c.channel).label, cur: Number(c.visitors) || 0 }));

  const items = [
    ...(t ? [
      { key: "visitors", name: "Visitors", cur: t.visitors, prev: prev.visitors, tip: P.TIPS.visitors },
      { key: "engaged", name: "Visitors who stayed", cur: t.engaged, prev: prev.engaged, tip: P.TIPS.engaged },
      { key: "opened_car", name: "Visitors who opened a car", cur: t.opened_car, prev: prev.opened_car, tip: P.TIPS.opened_car },
      { key: "contacted", name: "Visitors who contacted a seller", cur: t.contacted, prev: prev.contacted, tip: P.TIPS.contacted },
    ] : []),
    ...[[P.HERO_TAPS.advanced, "Carian lanjutan"], [P.HERO_TAPS.offers, "New car offers"], [P.HERO_TAPS.search, "Cari Kereta"]]
      .map(([key, name]) => ({ ...tap(key), name, tip: P.TIPS[key] || P.TIP_TAP })),
    ...taps.map((x) => ({ ...x, tip: P.TIPS[x.key] || P.TIP_TAP })),
    ...pages.map((x) => ({ ...x, key: `page-${x.key}`, tip: P.TIP_PAGE })),
  ];

  return (
    <>
      <NeedsWork items={needsWork(items)} dark={dark} />
      {t && (
        <Tiles dark={dark} items={[
          { label: "Visitors", cur: t.visitors, prev: prev.visitors, hint: "One visit in one browser tab. Robots and devices that signed in as a seller are left out. Same number as Marketplace > Overview." },
          { label: "Stayed 10s or more", cur: t.engaged, prev: prev.engaged },
          { label: "Opened a car", cur: t.opened_car, prev: prev.opened_car },
          { label: "Contacted a seller", cur: t.contacted, prev: prev.contacted },
        ]} />
      )}
      {usage && (
        <>
          <Panel dark={dark} title="Home search · taps" hint="How many times each button in the home page search was used.">
            <div className="us-hero">
              <Spot name="New car offers (deals)" row={tap(P.HERO_TAPS.offers)} main />
              <Spot name="Cari Kereta" row={tap(P.HERO_TAPS.search)} />
              <Spot name="Carian lanjutan" row={tap(P.HERO_TAPS.advanced)} />
              <Spot name="Searches run" row={tap(P.HERO_TAPS.typed)} />
            </div>
          </Panel>
          <div className="us-grid">
            <Rows dark={dark} title="Other buttons tapped" rows={taps} hint="Number of taps by visitors and buyers." />
            <Rows dark={dark} title="Where visitors came from" rows={channels} noChange hint="Direct means the browser gave no clue." />
          </div>
          <Rows dark={dark} title="Visitors per page · every page" rows={pages} first={15}
            hint={`Every public page, with its visitors. ${usage.since?.pages ? `Pages that recorded nothing before are counted from ${dateWords(usage.since.pages)}.` : "Pages that recorded nothing before start counting with this update."}`} />
        </>
      )}
    </>
  );
}

export default function UsagePage({ view, accounts = [], accountStats = {} }) {
  const [days, setDays] = useState(30);
  const [who, setWho] = useState("sellers");
  const [theme, setTheme] = useState(readTheme);
  const [tick, setTick] = useState(0);
  const data = useUsageData(days, tick);
  const dark = theme === "dark";
  const flip = () => {
    const next = dark ? "light" : "dark";
    setTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch { /* storage blocked: this visit only */ }
  };

  return (
    <div className="us-wrap" data-theme={theme}>
      <style>{USAGE_CSS}</style>
      <div className="us-top">
        <div>
          {view === "internal"
            ? <Seg label="Who" value={who} onChange={setWho} options={[["sellers", "Sellers"], ["dealers", "Dealers"], ["buyers", "Buyers"]]} />
            : <span className="us-label">Visitors only<InfoHint light={!dark} text="Everyone who opens a public page. Signed-in buyers are counted here too, because a visit does not say who it was." /></span>}
        </div>
        <div>
          <Seg label="Period" value={days} onChange={setDays} options={RANGES} />
          <button type="button" className="us-btn" onClick={() => setTick((x) => x + 1)}>Refresh</button>
          <button type="button" className="us-btn" onClick={flip}>{dark ? "Light" : "Dark"}</button>
        </div>
      </div>

      {data.error && <Panel dark={dark} title="Could not load" className="us-fix">{data.error}</Panel>}
      {data.notLive && <Panel dark={dark} title="Waiting for tonight's database update">Runs between 12 and 9 AM.</Panel>}

      {data.loading ? (
        <p className="us-vs" style={{ textAlign: "center", padding: 60 }}>Loading…</p>
      ) : view === "external" ? (
        <External data={data} dark={dark} />
      ) : (
        <>
          {data.usage && (who === "buyers"
            ? <Buyers usage={data.usage} dark={dark} />
            : <Team key={who} aud={who} usage={data.usage} days={days} dark={dark} />)}
          {who === "sellers" && (
            <>
              {data.app && (
                <Tiles dark={dark} items={[
                  { label: "Push alerts on", cur: data.app.push?.total_users, noChange: true, hint: "Accounts subscribed to push, sellers and dealers." },
                  { label: "New push devices", cur: data.app.push?.new_devices, prev: data.app.push?.prev_new_devices },
                  { label: "Added to home screen", cur: data.app.pwa?.total_installs, noChange: true },
                  { label: "New installs", cur: data.app.pwa?.new_installs, prev: data.app.pwa?.prev_new_installs },
                ]} />
              )}
              <ActivityLadder accounts={accounts} accountStats={accountStats} />
            </>
          )}
        </>
      )}
    </div>
  );
}
