import React, { useState, useEffect } from 'react';
import { Bell, BellOff, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { markBuyerIntent } from '../lib/buyerAuth';

/**
 * "Save this search" button for the showroom (CarListingPage).
 * One bell only (owner, 2026-12-31): it saves this search, or removes it when already saved.
 * The list of saved searches lives on the buyer's account page (/account, AccountPage.jsx).
 * Signs user in with Google if needed, then saves the active
 * filter state as a price_alerts row.
 *
 * Props:
 *   filters  object  — { brand, model, variant, bodyType, state,
 *                        condition, maxPrice, minYear, maxYear }
 *   hasFilters bool  — show the button only when something is filtered
 */
export default function PriceAlertButton({ filters, hasFilters }) {
  const { t } = useTranslation();
  const [session, setSession]   = useState(null);
  const [saved, setSaved]       = useState(false);   // just saved
  const [alertId, setAlertId]   = useState(null);    // existing alert id for this filter set
  const [loading, setLoading]   = useState(false);
  const [alerts, setAlerts]     = useState([]);
  const [limitHit, setLimitHit] = useState(false);

  // Track auth state
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  // Load user's alerts when signed in
  useEffect(() => {
    if (!session) { setAlerts([]); return; }
    supabase.from('price_alerts').select('*').eq('is_active', true).order('created_at', { ascending: false })
      .then(({ data }) => setAlerts(data || []));
  }, [session, saved]);

  // Check if this exact filter combo is already saved. Compare EVERY filter
  // field — matching on only brand/model/price/state made "Toyota" and
  // "Toyota SUV 2020+" collide as the same alert, so the button flipped to
  // "Remove alert" and refused to save the second, more specific search (the
  // "it only saves one" bug). Distinct searches must be distinctly saveable.
  useEffect(() => {
    if (!alerts.length) { setAlertId(null); return; }
    const norm = (v) => (v === '' || v === undefined ? null : v);
    const match = alerts.find(a =>
      norm(a.keyword)   === norm(filters.keyword)  &&
      norm(a.brand)     === norm(filters.brand)    &&
      norm(a.model)     === norm(filters.model)    &&
      norm(a.variant)   === norm(filters.variant)  &&
      norm(a.body_type) === norm(filters.bodyType) &&
      norm(a.state)     === norm(filters.state)    &&
      norm(a.condition) === norm(filters.condition) &&
      norm(a.max_price) === norm(filters.maxPrice ? Number(filters.maxPrice) : null) &&
      norm(a.min_year)  === norm(filters.minYear ? Number(filters.minYear) : null) &&
      norm(a.max_year)  === norm(filters.maxYear ? Number(filters.maxYear) : null)
    );
    setAlertId(match?.id || null);
  }, [alerts, filters]);

  const signInWithGoogle = async () => {
    sessionStorage.setItem('post_auth_return', window.location.href);
    markBuyerIntent();
    toast(t('pa.toastSignIn'));
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) toast.error(t('pa.toastSignInFailed'));
  };

  const MAX_ALERTS = 20;

  // Every tap answers with a toast: on a phone the button is icon-only, so a failed save that
  // only logged used to look like a dead button.
  const saveAlert = async () => {
    if (!session) { signInWithGoogle(); return; }
    // Each distinct search is its own saved alert, up to a sane ceiling so one
    // account can't accumulate unbounded rows (and email volume).
    if (alerts.length >= MAX_ALERTS) {
      setLimitHit(true);
      setTimeout(() => setLimitHit(false), 3000);
      toast.error(t('pa.toastLimit', { max: MAX_ALERTS }));
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.from('price_alerts').insert({
      user_id:   session.user.id,
      email:     session.user.email,  // trigger will overwrite with canonical value
      keyword:   filters.keyword  || null,
      brand:     filters.brand    || null,
      model:     filters.model    || null,
      variant:   filters.variant  || null,
      body_type: filters.bodyType || null,
      state:     filters.state    || null,
      condition: filters.condition|| null,
      max_price: filters.maxPrice ? Number(filters.maxPrice) : null,
      min_year:  filters.minYear  ? Number(filters.minYear)  : null,
      max_year:  filters.maxYear  ? Number(filters.maxYear)  : null,
    }).select().single();
    setLoading(false);
    if (error) { toast.error(t('pa.toastSaveFailed')); return; }
    setAlerts(prev => [data, ...prev]); // the button flips at once, so a second tap can't save twice
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    toast.success(t('pa.toastSaved'));
  };

  const deleteAlert = async (id) => {
    setLoading(true);
    const { error } = await supabase.from('price_alerts').delete().eq('id', id);
    setLoading(false);
    if (error) { toast.error(t('pa.toastRemoveFailed')); return; }
    setAlerts(prev => prev.filter(a => a.id !== id));
    if (id === alertId) setAlertId(null);
    setSaved(false);
    toast.success(t('pa.toastRemoved'));
  };

  if (!hasFilters) return null;

  const isAlreadySaved = !!alertId;

  return (
    <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
      <style>{'.pab-btn:active{transform:scale(0.88)}@media(max-width:767px){.pab-label{display:none}.pab-save{width:34px;height:34px;padding:0 !important;justify-content:center}}'}</style>
      <button
        onClick={isAlreadySaved ? () => deleteAlert(alertId) : saveAlert}
        disabled={loading}
        title={isAlreadySaved ? t('pa.remove') : session ? t('pa.saveAsAlert') : t('pa.signIn')}
        aria-label={limitHit ? t('pa.limitAria') : isAlreadySaved ? t('pa.remove') : t('pa.save')}
        className="pab-save pab-btn"
        style={{
          display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0,
          padding: '6px 9px', borderRadius: '9px', cursor: loading ? 'wait' : 'pointer',
          border: isAlreadySaved ? '1px solid rgba(220,38,38,0.35)' : '1px solid rgba(0,0,0,0.1)',
          background: isAlreadySaved ? 'rgba(220,38,38,0.08)' : saved ? 'rgba(74,222,128,0.1)' : '#ffffff',
          color: isAlreadySaved ? '#dc2626' : saved ? '#4ade80' : '#6b7280',
          fontSize: '12px', fontWeight: '600',
          fontFamily: "'Outfit',sans-serif", transition: 'all 0.15s', whiteSpace: 'nowrap',
        }}
      >
        {/* Phone: icon only (the words pushed the showroom's top row off the screen). */}
        {loading ? <Loader2 size={13} className="animate-spin" /> : saved ? <Check size={13} /> : isAlreadySaved ? <BellOff size={13} /> : <Bell size={13} />}
        <span className="pab-label">
          {limitHit ? t('pa.limit', { max: MAX_ALERTS }) : saved ? t('pa.saved') : isAlreadySaved ? t('pa.remove') : t('pa.save')}
        </span>
      </button>
    </div>
  );
}
