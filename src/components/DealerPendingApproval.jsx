import React, { useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { getPlanConfig } from '../utils/planConfig';
import { liveChannel } from "../lib/liveChannel";
import { useTranslation } from 'react-i18next';
import InfoHint from './ui/InfoHint';
import { premiumLight as PL } from '../theme/tokens';
import { waLink } from '../utils/plans';

// Shown to a dealer whose paid signup is complete but awaiting payment
// confirmation. Used both right after onboarding and as the dashboard gate.
// When an admin marks payment_status != 'pending' (AdminPage "mark received"),
// the realtime subscription auto-forwards them into the dashboard.
export default function DealerPendingApproval({ planKey, dealershipName, email, profileId, redirectTo = '/dashboard', variant = 'payment', trialDays = 14 }) {
  const { t } = useTranslation();
  const cfg = getPlanConfig(planKey);
  const reference = dealershipName || email || '';
  const expired = variant === 'expired';
  // A new dealership pays half a month to start; it comes off the first month.
  const isDeposit = !expired && !!cfg?.isDealer;
  const due = cfg?.price ? (isDeposit ? cfg.price / 2 : cfg.price) : 0;
  const amount = due ? `RM ${Number(due).toLocaleString('en-MY', { minimumFractionDigits: Number.isInteger(due) ? 0 : 2 })}` : '';

  useEffect(() => {
    if (!profileId) return;
    const ch = liveChannel(supabase, 'dealer-approval-' + profileId)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${profileId}` },
        (payload) => {
          // Forward on either activation path: payment confirmed (QR flow)
          // or subscription flipped active (expired-trial renewal — the row
          // may have no payment_status at all).
          const paid = payload.new?.payment_status && payload.new.payment_status !== 'pending';
          const activated = payload.new?.subscription_status === 'active';
          if (paid || activated) {
            window.location.href = redirectTo;
          }
        },
      )
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [profileId, redirectTo]);

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = '/login';
  };

  // White theme like the rest of the dealer dashboard: no tints, no pill shapes.
  const box = {
    width: 'min(440px, 100%)',
    background: PL.card,
    boxShadow: PL.shadow,
    borderRadius: PL.radius.card,
    padding: '28px 24px',
    textAlign: 'center',
  };
  const plain = { width: '100%', height: 46, background: PL.card, border: '1px solid #d1d5db', borderRadius: 12, color: PL.text, fontFamily: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' };
  // Activation is done by hand, so this screen must always offer a way to reach us.
  const helpHref = waLink(`Hi, please activate my dealership on Drevo${reference ? `: ${reference}` : ''}.`);

  return (
    <div style={{ minHeight: '100vh', background: PL.canvas, color: PL.text, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 16px', fontFamily: "var(--xd-font-body, system-ui, sans-serif)" }}>
      <div style={box}>
        <img src="/drevo-logo-dark.png" alt="Drevo" width="688" height="120" style={{ height: 20, width: 'auto', display: 'block', margin: '0 auto 22px' }} />
        <p style={{ fontSize: 12, fontWeight: 600, color: expired ? PL.accentText : PL.textMuted, margin: '0 0 8px' }}>
          {expired ? t("pending.freeTrialEnded") : t("pending.awaitingPaymentConfirmation")}
        </p>
        <h1 style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 24, fontWeight: 700, lineHeight: 1.2, margin: '0 0 16px' }}>
          {expired ? t("pending.keepYourDashboard") : t("pending.almostThere")}
          <InfoHint light text={`${expired
            ? t("pending.expiredMsg", { days: trialDays, plan: cfg?.label ? ` ${cfg.label}` : '' })
            : t(isDeposit ? "pending.depositMsg" : "pending.payMsg", { forPlan: cfg?.label ? t("pending.forPlan", { label: cfg.label }) : '' })} ${t("pending.thisPageUpdatesAutomaticallyOnce")}`} />
        </h1>

        {amount && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 6, marginBottom: 18 }}>
            <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{amount}</span>
            <span style={{ color: PL.textMuted, fontSize: 13, fontWeight: 600 }}>{isDeposit ? t("pending.deposit") : `/ ${t("pending.month")}`}</span>
          </div>
        )}

        {/* DuitNow / bank QR — canonical asset at public/payment-qr.png */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 10, width: 250, margin: '0 auto 18px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img
            src="/payment-qr.png"
            alt={t("pending.scanToPayWithAny")}
            style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 8 }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              e.currentTarget.parentElement.innerHTML =
                '<div style="color:#111;font-size:12px;font-weight:600;text-align:center;line-height:1.6;padding:10px">Payment QR<br/>coming soon<br/><span style="color:#6b7280;font-weight:400">Contact us on WhatsApp<br/>to complete payment</span></div>';
            }}
          />
        </div>

        {reference && (
          <p style={{ color: PL.textMuted, fontSize: 13, margin: '0 0 18px' }}>
            {t("pending.paymentReference")} <span style={{ color: PL.text, fontWeight: 600 }}>{reference}</span>
          </p>
        )}

        <a href={helpHref} target="_blank" rel="noopener noreferrer"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 48, padding: '8px 12px', background: PL.accent, borderRadius: 12, color: '#fff', fontSize: 14, fontWeight: 700, textDecoration: 'none', marginBottom: 10 }}>
          {t("pending.whatsappToActivate")}
        </a>
        <button onClick={() => window.location.reload()} style={{ ...plain, marginBottom: 10 }}>
          {t("pending.iVePaidCheckStatus")}
        </button>
        <button onClick={logout} style={{ ...plain, color: PL.textMuted }}>
          {t("pending.logOut")}
        </button>
      </div>
    </div>
  );
}
