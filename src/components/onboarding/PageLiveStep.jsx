import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Share2 } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import PagePreviewFrame from '../premium/PagePreviewFrame';
import { SITE_URL } from '../../config/site';
import { agentCardVersion } from '../../utils/agentSeo';
import { trackEvent } from '../../utils/analytics';
import { showCopyText } from '../popups/dialog';

// SIGNUP-SHARE (owner, 2027-01-02: "Build it", from the first-visit audit: new sellers answered
// every signup screen without ever seeing their own page, and most never got visitors).
//
// The screen right after "Create my page" in the signup wizard (pages/SalesmanOnboarding.jsx),
// before the required lead alerts screen (LeadAlertsStep). Shows the seller's REAL public page
// (/s/<slug>, framed by PagePreviewFrame) and lets them share it or copy the link for a TikTok bio.
// Never blocks: Continue is always there. A seller who closes the tab here lands on the dashboard,
// where SellerAlertsGate still asks for alerts.
//
// Reads: profiles (own row, for the link preview version), car_listings (count of own cars).
// Writes: analytics_events via trackEvent ('share', source 'signup').
//
// A page with no car on it is not worth sending to buyers yet, so then Continue is the red button
// and sharing is the quiet one.

const S = {
  root: { minHeight: '100dvh', background: '#f4f5f7', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 16px 28px', fontFamily: "var(--xd-font-body, 'Outfit', system-ui, sans-serif)", color: '#111827', boxSizing: 'border-box' },
  logo: { height: 20, width: 'auto', display: 'block', marginBottom: 16 },
  card: { width: 'min(440px, 100%)', background: '#fff', borderRadius: 20, padding: '24px 20px', textAlign: 'center', boxShadow: '0 1px 2px rgba(17,24,39,0.05), 0 8px 28px rgba(17,24,39,0.07)', boxSizing: 'border-box' },
  eyebrow: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#15803d', margin: '0 0 6px' },
  title: { fontSize: 'clamp(22px, 6vw, 26px)', fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.2, margin: '0 0 4px' },
  link: { fontSize: 13, color: '#6b7280', margin: '0 0 14px', wordBreak: 'break-all' },
  // The top of the page only: name, photo and first cars. The rest is one tap away from the dashboard.
  shot: { position: 'relative', width: 'min(240px, 68vw)', maxHeight: 'min(40vh, 400px)', overflow: 'hidden', margin: '0 auto', borderRadius: 22, boxShadow: '0 0 0 1px rgba(17,24,39,0.08), 0 10px 30px rgba(17,24,39,0.14)' },
  sub: { fontSize: 14, color: '#4b5563', lineHeight: 1.55, margin: '14px 0 0' },
  main: { width: '100%', height: 52, marginTop: 16, background: 'linear-gradient(180deg,#ef4444,#dc2626)', border: 'none', borderRadius: 12, color: '#fff', fontFamily: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 2px 0 #991b1b, 0 6px 14px rgba(220,38,38,0.28)' },
  second: { width: '100%', minHeight: 48, marginTop: 10, padding: '6px 10px', background: '#f4f5f7', border: 'none', borderRadius: 12, color: '#374151', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 },
  plain: { marginTop: 14, background: 'none', border: 'none', padding: '6px 12px', color: '#6b7280', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
};

export default function PageLiveStep({ userId, slug, onDone }) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState(null);
  const [hasCars, setHasCars] = useState(null); // null = still counting
  const [shared, setShared] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [p, c] = await Promise.all([
        supabase.from('profiles')
          .select('cover_url, avatar_url, full_name, dealership, job_title, city, state, is_verified, specializations')
          .eq('id', userId).maybeSingle(),
        supabase.from('car_listings').select('id', { count: 'exact', head: true })
          .eq('dealer_id', userId).in('status', ['available', 'reserved']),
      ]);
      if (!alive) return;
      setProfile(p.data || null);
      // A failed count is not "no cars": offer the share.
      setHasCars(c.error ? true : c.count > 0);
    })().catch(() => { if (alive) setHasCars(true); });
    return () => { alive = false; };
  }, [userId]);

  const linkFor = (src) => `${SITE_URL}/s/${encodeURIComponent(slug)}?src=${src}&v=${agentCardVersion(profile)}`;
  const track = (how) => trackEvent(supabase, 'share', { salesman_slug: slug, metadata: { source: 'signup', how } });

  const share = async () => {
    const url = linkFor('share');
    if (navigator.share) {
      try { await navigator.share({ url }); } catch { return; /* closed the sheet */ }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(url)}`, '_blank', 'noopener');
    }
    track('share');
    setShared(true);
  };

  const copy = async () => {
    const url = linkFor('tiktok');
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      showCopyText(t('signup.liveCopy'), url);
    }
    track('copy');
    setShared(true);
  };

  const shareFirst = hasCars !== false && !shared;
  const shareButton = (style) => (
    <button type="button" style={style} onClick={share}>
      <Share2 size={16} /> {t(shared ? 'signup.liveShareAgain' : 'signup.liveShare')}
    </button>
  );
  const copyButton = (
    <button type="button" style={S.second} onClick={copy}>
      {copied ? <Check size={16} /> : <Copy size={16} />} {t(copied ? 'signup.liveCopied' : 'signup.liveCopy')}
    </button>
  );

  return (
    <div style={S.root}>
      <img src="/drevo-logo-dark.png" alt="Drevo" width="688" height="120" style={S.logo} />
      <div style={S.card}>
        <p style={S.eyebrow}><Check size={14} strokeWidth={3} /> {t('signup.liveEyebrow')}</p>
        <h1 style={S.title}>{t('signup.liveTitle')}</h1>
        <p style={S.link}>drevo.my/s/{slug}</p>
        <div style={S.shot}><PagePreviewFrame slug={slug} view="phone" passive /></div>
        {hasCars !== null && (
          <>
            <p style={S.sub}>{t(hasCars ? 'signup.liveSub' : 'signup.liveSubNoCars')}</p>
            {shareFirst ? shareButton(S.main) : <button type="button" style={S.main} onClick={onDone}>{t('signup.liveContinue')}</button>}
            {!shareFirst && shareButton(S.second)}
            {copyButton}
            {shareFirst && <button type="button" style={S.plain} onClick={onDone}>{t('signup.liveContinue')}</button>}
          </>
        )}
      </div>
    </div>
  );
}
