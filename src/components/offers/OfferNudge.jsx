// OFFERS-1 (owner 2026-12-14): a friendly pop-up that asks a Premium new-car advisor to add an offer. NOT mandatory: "Not now"
// closes it, it shows at most once a day (Malaysia date, kept on this device) and at most 3 times, and it never shows again once
// the seller has any live offer. It never promises leads or a ranking; it says what Drevo Deals is and that adding takes a minute.
// Mounted by SalesmanPremium for standalone Premium sellers only (Lite and linked salesmen never see it). `blocked` = another
// overlay, an intro or the Live presenter is up: wait, and do not count the day. The page scroll lock is set while it is open so
// the intros wait for it (docs/FEATURES.md, Intros).
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Tag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useModalHistory } from '../../hooks/useModalHistory';
import { useMyOffers } from '../../hooks/useMyOffers';
import { activePromos, findOffer, isModelCard, myToday } from '../../utils/pageSite';
import { premiumDark as P } from '../../theme/tokens';

const KEY = 'xd_offer_nudge';
const MAX_SHOWS = 3;
const NOT_LIVE = ['sold', 'archived', 'rejected', 'pending_approval', 'private'];
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : { day: '', n: 0 }; } catch { return { day: '', n: 0 }; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: it just may show again */ } };

const OfferSheet = React.lazy(() => import('./OfferSheet'));

export default function OfferNudge({ userId, listings, blocked }) {
  const { t } = useTranslation();
  const { site } = useMyOffers(userId);
  const [open, setOpen] = useState(false);
  const [sheetCar, setSheetCar] = useState(null);

  // The live new-car model cards that still have no offer. Show only when the seller has NO live offer at all.
  const missing = useMemo(() => {
    if (!site) return [];
    const cards = (listings || []).filter((c) => isModelCard(c) && c.model && !NOT_LIVE.includes(c.status));
    if (!cards.length || activePromos(site).length) return [];
    return cards.filter((c) => !findOffer(site, c.model));
  }, [site, listings]);

  const shouldShow = missing.length > 0 && !blocked && !sheetCar;
  useEffect(() => {
    if (!shouldShow || open) return undefined;
    const s = read();
    const today = myToday();
    if (s.day === today || (s.n || 0) >= MAX_SHOWS) return undefined;
    const id = setTimeout(() => { write({ day: today, n: (s.n || 0) + 1 }); setOpen(true); }, 2500); // after the screen has settled
    return () => clearTimeout(id);
  }, [shouldShow, open]);

  const close = () => setOpen(false);
  useModalHistory(open, close);
  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <>
      {open && createPortal(
        <div onClick={close} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 12 }}>
          <div role="dialog" aria-modal="true" aria-label={t('offers.nudgeTitle')} onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 420, background: P.card, color: P.text, borderRadius: P.radius.card, padding: 22, paddingBottom: 'max(22px, env(safe-area-inset-bottom))', fontFamily: 'var(--xd-font-body)', boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }}>
            <span style={{ width: 40, height: 40, borderRadius: P.radius.row, background: P.raised, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: P.text }}><Tag size={18} /></span>
            <h2 style={{ margin: '14px 0 6px', fontSize: 19, fontWeight: 700, letterSpacing: '-0.01em' }}>{t('offers.nudgeTitle')}</h2>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: P.textSec }}>{t('offers.nudgeBody')}</p>
            <div style={{ display: 'grid', gap: 8, marginTop: 18 }}>
              <button type="button" onClick={() => { setOpen(false); setSheetCar(missing[0]); }}
                style={{ minHeight: 48, borderRadius: P.radius.pill, border: 'none', background: P.accent, color: P.onAccent, fontSize: 14.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                {t('offers.nudgeCta')}
              </button>
              <button type="button" onClick={close}
                style={{ minHeight: 44, borderRadius: P.radius.pill, border: 'none', background: 'transparent', color: P.textMuted, fontSize: 13.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                {t('offers.nudgeLater')}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
      {sheetCar && (
        <React.Suspense fallback={null}>
          <OfferSheet car={sheetCar} userId={userId} onClose={() => setSheetCar(null)} />
        </React.Suspense>
      )}
    </>
  );
}
