// PRO-DASH (2026-12-23): the Dashboard tab of a Seller Pro account. Shown by
// pages/SalesmanPremium.jsx instead of ./DashboardTab.jsx when `zernio-seller` says the login
// may use Pro (paid Pro or a superadmin). Premium sellers see no change.
// Layout (owner's reference): visits chart | popular cars + this week, then Live | by platform.
// Reads: get_seller_pro_traffic() via components/pro/dashboard/useProTraffic.js. Everything
// else comes in as props from the panel, which already loaded it.
import React from 'react';
import { normalizePhone } from '../../lib/phone';
import { useProTraffic } from '../../components/pro/dashboard/useProTraffic';
import { addDays, todayKey } from '../../components/pro/dashboard/proTraffic';
import ProVisitsChart from '../../components/pro/dashboard/ProVisitsChart';
import ProCarStack from '../../components/pro/dashboard/ProCarStack';
import ProWeekList from '../../components/pro/dashboard/ProWeekList';
import ProPlatformBars from '../../components/pro/dashboard/ProPlatformBars';
import ProLiveCard from '../../components/pro/dashboard/ProLiveCard';
import { W } from '../../components/pro/dashboard/proTheme';
import SectionBoundary from '../../components/SectionBoundary';

const STACK = 5;

export default function ProDashboardTab({
  profile, myListings, carStatsMap, channelMap, minipageStats, trafficReady, leadsReady,
  leads, appointments, customers, dueNudges, servicePackages, loanChecks,
  switchTab, setShowAddForm, onShare, handleThisWeekContacted,
  setActiveTab, setActiveLeadStage, triggerGlow, setInboxSubTab,
}) {
  const { rows, ready } = useProTraffic(profile?.id);

  const ranked = myListings
    .filter((c) => c.status === 'available')
    .map((car) => ({ car, views: carStatsMap[car.id]?.views || 0, taps: carStatsMap[car.id]?.enquiries || 0 }))
    .sort((a, b) => b.views - a.views || b.taps - a.taps)
    .slice(0, STACK);
  const images = ranked.map((r) => r.car.images?.[0]).filter(Boolean).slice(0, 3);

  // Used only while the two-year read is not available: the last 7 days the panel already has.
  const daily = (key) => Array.from({ length: 7 }, (_, i) =>
    Object.values(carStatsMap).reduce((s, v) => s + (Number(v[key]?.[i]) || 0), 0));
  const views = daily('daily');
  const taps = daily('waDaily').map((n, i) => n + (minipageStats.pageTaps?.daily?.[i] || 0));
  const today = todayKey();
  const week = views.map((v, i) => {
    const d = addDays(today, i - 6);
    return { from: d, to: d, visits: v + (Number(minipageStats.daily?.[i]) || 0), taps: taps[i] };
  });

  // Same rule as DashboardTab: find the lead by phone, else the booking in the Inbox.
  const openAppointment = (a) => {
    const ph = normalizePhone(a.buyer_phone);
    const lead = ph ? leads.find((l) => normalizePhone(l.phone) === ph) : null;
    if (lead) { setActiveTab('leads'); setActiveLeadStage(lead.stage); triggerGlow([lead.id]); }
    else { switchTab('enquiries'); setInboxSubTab('bookings'); }
  };
  const addCar = () => { switchTab('listings'); setTimeout(() => setShowAddForm(true), 100); };

  return (
    <div className="pro-dash">
      <style>{`
        .pro-dash { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); grid-template-areas: "chart" "side" "plat" "live"; align-items: stretch; }
        @media (min-width: 820px) { .pro-dash { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-areas: "chart chart" "side plat" "side live"; } }
        @media (min-width: 1240px) { .pro-dash { grid-template-columns: minmax(0, 176fr) minmax(0, 249fr) minmax(300px, 215fr); grid-template-areas: "chart chart side" "live plat side"; } }
        .pro-card { transition: transform 260ms ease, top 260ms ease, opacity 260ms ease; }
        @media (prefers-reduced-motion: reduce) { .pro-card { transition: none; } }
      `}</style>
      <SectionBoundary name="pro-visits" style={{ gridArea: 'chart' }}><ProVisitsChart rows={rows} week={week} ready={ready && (rows !== null || trafficReady)} style={{ gridArea: 'chart' }} /></SectionBoundary>
      <section style={{ gridArea: 'side', minWidth: 0, borderRadius: W.radius, background: W.side, color: W.text, padding: 18 }}>
        <SectionBoundary name="pro-cars"><ProCarStack cars={ranked} onShare={onShare} onAnalytics={() => switchTab('analytics')} onAdd={addCar} /></SectionBoundary>
        <SectionBoundary name="pro-week"><ProWeekList leads={leads} customers={customers} nudges={dueNudges} packages={servicePackages} loanChecks={loanChecks}
          appointments={appointments} repName={profile?.full_name} ready={leadsReady}
          onContacted={handleThisWeekContacted} onAppointment={openAppointment} onSeeAll={() => switchTab('leads')} /></SectionBoundary>
      </section>
      <SectionBoundary name="pro-platforms" style={{ gridArea: 'plat' }}><ProPlatformBars rows={rows} fallback={Object.values(channelMap).flat()} ready={ready && (rows !== null || trafficReady)} style={{ gridArea: 'plat' }} /></SectionBoundary>
      <SectionBoundary name="pro-live" style={{ gridArea: 'live' }}><ProLiveCard slug={profile?.slug} images={images} style={{ gridArea: 'live' }} /></SectionBoundary>
    </div>
  );
}
