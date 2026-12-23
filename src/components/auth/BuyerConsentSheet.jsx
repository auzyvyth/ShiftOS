// The box BuyerConsentHost opens: one sentence, "I agree", or sign out. Same look as SignInSheet.
// It has no close button on purpose: an account with no agreement is what this fixes.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { supabase } from '../../supabaseClient';

export default function BuyerConsentSheet({ userId, onAgreed }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const agree = async () => {
    setBusy(true);
    const { data, error } = await supabase.from('profiles')
      .update({ pdpa_consent: true, pdpa_consent_at: new Date().toISOString() })
      .eq('id', userId).select('id');
    if (error || !data?.length) {
      console.error('[BuyerConsentSheet]', error?.message || 'nothing saved');
      toast.error(t('buyerConsent.fail'));
      setBusy(false);
      return;
    }
    onAgreed();
  };

  const signOut = async () => {
    setBusy(true);
    try { await supabase.auth.signOut(); } catch { /* the reload settles it */ }
    window.location.reload();
  };

  const link = { color: '#111827' };
  return createPortal(
    <div className="bcs-back" style={{ position: 'fixed', inset: 0, zIndex: 12000, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-modal="true" aria-labelledby="bcs-title" className="bcs-card"
        style={{ background: '#fff', width: '100%', maxWidth: 440, padding: '22px 20px calc(22px + env(safe-area-inset-bottom))', fontFamily: 'var(--xd-font-body)', color: '#111827' }}>
        <h2 id="bcs-title" style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f1115', lineHeight: 1.3 }}>{t('buyerConsent.title')}</h2>
        <p style={{ margin: '8px 0 18px', fontSize: 14, color: '#4b5563', lineHeight: 1.55 }}>
          {t('buyerAuth.consentPre')}{' '}
          <a href="/terms" target="_blank" rel="noopener" style={link}>{t('signInSheet.terms')}</a> {t('signInSheet.and')}{' '}
          <a href="/privacy" target="_blank" rel="noopener" style={link}>{t('signInSheet.privacy')}</a>.
        </p>
        <button type="button" onClick={agree} disabled={busy}
          style={{ width: '100%', height: 46, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', opacity: busy ? 0.6 : 1 }}>
          {t('buyerConsent.agree')}
        </button>
        <button type="button" onClick={signOut} disabled={busy}
          style={{ width: '100%', height: 44, marginTop: 8, borderRadius: 8, border: '1px solid #e5e7eb', background: '#fff', color: '#111827', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
          {t('buyerConsent.signOut')}
        </button>
      </div>
      <style>{`
        .bcs-card { border-radius: 18px 18px 0 0; }
        @media (min-width: 640px) { .bcs-back { align-items: center !important; } .bcs-card { border-radius: 16px; } }
      `}</style>
    </div>,
    document.body,
  );
}
