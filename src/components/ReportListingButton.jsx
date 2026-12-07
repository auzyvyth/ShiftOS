import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Flag, X, Check, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { markBuyerIntent } from '../lib/buyerAuth';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useModalHistory } from '../hooks/useModalHistory';

/**
 * "Report this listing" — buyer-facing moderation entry for the public marketplace.
 *
 * Signed-in only, and capped at 3 reports per user per 24h. Both rules are
 * enforced server-side in the report_listing() RPC, not here — this component
 * only translates the RPC's error codes into a message. There is no INSERT
 * policy on listing_reports, so a crafted client cannot bypass either rule.
 *
 * Deliberately low-prominence: a report must never compete with Enquire for
 * attention, and a grid-level report button invites drive-by mass-flagging.
 *
 * Props:
 *   listingId string  — car_listings.id
 *   sellerId  string  — profiles.id of an agent. Set INSTEAD of listingId to
 *                       report the agent from their page (/s/:slug); goes
 *                       through report_seller(), same table, same 3-per-24h cap.
 *   th        object  — page theme tokens (CarDetailPage runs light on drevo.my
 *                       and dark on dealer subdomains, so colours come from here)
 *   variant   'icon' | 'link' — 'icon' is a small unlabelled flag that sits
 *                       inline beside the price/monthly estimate. It takes its
 *                       colour from `th` because it sits on the page surface,
 *                       which is light on drevo.my and dark on a dealer
 *                       subdomain. 'link' is the text version.
 *
 * It used to be overlaid on the car photo (top-right). That collided with the
 * sticky header's own Heart/Compare/Share actions, which paint over that exact
 * corner, and .cdp-mosaic-cell is overflow:hidden so it clipped. Do not put it
 * back on the image.
 */

const REASON_KEYS = ['sold_elsewhere', 'wrong_info', 'scam_suspicious', 'duplicate', 'offensive', 'other'];

// An agent has no "sold elsewhere" or "duplicate" — those are about one car.
const AGENT_REASONS = ['wrong_info', 'scam_suspicious', 'offensive', 'other'];

// Error codes the RPC returns (compared against the server's message, never translated);
// the text shown for each is rp.err.<code> / rp.errAgent.<code>.
const ERROR_CODES = ['rate_limited', 'already_reported', 'not_signed_in', 'listing_not_found'];
const AGENT_ERROR_CODES = [...ERROR_CODES, 'seller_not_found', 'cannot_report_self'];

export default function ReportListingButton({ listingId, sellerId, th, variant = 'link', lng }) {
  const isAgent = !listingId && !!sellerId;
  // `lng` pins the words to the page's own language (the agent page is English
  // while the app default is Malay); without it the button follows the app.
  const { t } = useTranslation(undefined, lng ? { lng } : undefined);
  const noun = isAgent ? t('rp.nounAgent') : t('rp.nounListing');
  const errorText = (code) => (isAgent && ['already_reported', 'not_signed_in', 'seller_not_found', 'cannot_report_self'].includes(code) ? t(`rp.errAgent.${code}`) : t(`rp.err.${code}`));
  const errorCodes = isAgent ? AGENT_ERROR_CODES : ERROR_CODES;
  const reasons = (isAgent ? REASON_KEYS.filter((k) => AGENT_REASONS.includes(k)) : REASON_KEYS).map((key) => ({ key, label: t(`rp.reason.${key}`) }));
  const [open, setOpen]       = useState(false);
  const [session, setSession] = useState(null);
  const [reason, setReason]   = useState('');
  const [note, setNote]       = useState('');
  const [busy, setBusy]       = useState(false);
  const [done, setDone]       = useState(false);
  const [error, setError]     = useState('');
  useModalHistory(open, () => setOpen(false), { isDirty: () => !!note.trim() });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  // Lock the page behind the sheet. Keyed on `open`, restored on close.
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const close = () => {
    setOpen(false);
    setReason(''); setNote(''); setError(''); setDone(false);
  };

  const dialog = useDialogA11y(open, close, t('rp.report', { noun }));

  const signIn = async () => {
    sessionStorage.setItem('post_auth_return', window.location.href);
    markBuyerIntent();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  const submit = async () => {
    if (!reason || busy) return;
    setBusy(true); setError('');
    const { error: rpcError } = isAgent
      ? await supabase.rpc('report_seller', { p_seller_id: sellerId, p_reason: reason, p_note: note.trim() || null })
      : await supabase.rpc('report_listing', { p_listing_id: listingId, p_reason: reason, p_note: note.trim() || null });
    setBusy(false);
    if (rpcError) {
      const code = errorCodes.find(k => rpcError.message?.includes(k));
      setError(code ? errorText(code) : t('rp.errGeneric'));
      return;
    }
    setDone(true);
  };

  if (!listingId && !sellerId) return null;

  return (
    <>
      {/* stopPropagation is kept regardless of placement: several ancestors on
          the car page carry their own onClick, and a report must never trigger
          one of them instead. */}
      {variant === 'icon' ? (
        <button
          onClick={(e) => { e.stopPropagation(); setOpen(true); }}
          aria-label={t('rp.report', { noun })}
          title={t('rp.report', { noun })}
          style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 26, height: 26, borderRadius: '50%', padding: 0,
            background: 'transparent', border: 'none',
            color: th?.textMuted || '#64748b',
            cursor: 'pointer', transition: 'color 0.15s', flexShrink: 0,
          }}
        >
          <Flag size={13} />
        </button>
      ) : (
        <button
          onClick={(e) => { e.stopPropagation(); setOpen(true); }}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'none', border: 'none', padding: '8px 4px', minHeight: 44,
            color: th?.textMuted || '#64748b', fontSize: 12, fontWeight: 500,
            cursor: 'pointer', fontFamily: 'var(--xd-font-body)',
          }}
        >
          <Flag size={12} />
          {t('rp.report', { noun })}
        </button>
      )}

      {open && createPortal(
        <div
          onClick={close}
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(2px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            ref={dialog.ref}
            {...dialog.dialogProps}
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%', maxWidth: 400, maxHeight: '85vh', overflowY: 'auto',
              outline: 'none',
              background: th?.card || '#0a1220',
              border: `1px solid ${th?.border || 'rgba(255,255,255,0.07)'}`,
              borderRadius: 14, padding: 20,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: th?.text || '#e2e8f0', fontFamily: 'var(--xd-font-body)' }}>
                {done ? t('rp.sent') : t('rp.report', { noun })}
              </p>
              <button onClick={close} aria-label={t('rp.close')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: th?.textMuted || '#64748b', display: 'flex', padding: 2 }}>
                <X size={16} />
              </button>
            </div>

            {done ? (
              <div style={{ paddingTop: 10 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, marginBottom: 16 }}>
                  <Check size={15} style={{ color: '#16a34a', flexShrink: 0, marginTop: 2 }} />
                  <p style={{ margin: 0, fontSize: 13, color: th?.textSec || '#94a3b8', lineHeight: 1.6, fontFamily: 'var(--xd-font-body)' }}>
                    {t('rp.thanks', { noun })}
                  </p>
                </div>
                <button
                  onClick={close}
                  style={{ width: '100%', padding: '10px 0', borderRadius: 9, background: th?.card2 || 'rgba(255,255,255,0.05)', border: `1px solid ${th?.border || 'rgba(255,255,255,0.1)'}`, color: th?.text || '#e2e8f0', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--xd-font-body)' }}
                >
                  {t('rp.done')}
                </button>
              </div>
            ) : !session ? (
              <div style={{ paddingTop: 10 }}>
                <p style={{ margin: '0 0 16px', fontSize: 13, color: th?.textSec || '#94a3b8', lineHeight: 1.6, fontFamily: 'var(--xd-font-body)' }}>
                  {t('rp.signInNote', { noun })}
                </p>
                <button
                  onClick={signIn}
                  style={{ width: '100%', padding: '11px 0', borderRadius: 9, background: '#dc2626', border: 'none', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--xd-font-body)' }}
                >
                  {t('rp.signIn')}
                </button>
              </div>
            ) : (
              <>
                <p style={{ margin: '0 0 14px', fontSize: 12, color: th?.textMuted || '#64748b', lineHeight: 1.5, fontFamily: 'var(--xd-font-body)' }}>
                  {t('rp.tell')}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 14 }}>
                  {reasons.map(r => {
                    const active = reason === r.key;
                    return (
                      <label
                        key={r.key}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 11px', borderRadius: 9, cursor: 'pointer',
                          background: active ? 'rgba(220,38,38,0.08)' : 'transparent',
                          border: `1px solid ${active ? 'rgba(220,38,38,0.3)' : 'transparent'}`,
                          transition: 'all 0.12s',
                        }}
                      >
                        <input
                          type="radio"
                          name="report-reason"
                          checked={active}
                          onChange={() => { setReason(r.key); setError(''); }}
                          style={{ accentColor: '#dc2626', flexShrink: 0 }}
                        />
                        <span style={{ fontSize: 13, color: active ? (th?.text || '#e2e8f0') : (th?.textSec || '#94a3b8'), fontWeight: active ? 600 : 400, fontFamily: 'var(--xd-font-body)', minWidth: 0, overflowWrap: 'anywhere' }}>
                          {r.label}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <textarea
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder={t('rp.notePh')}
                  style={{
                    width: '100%', padding: '10px 11px', borderRadius: 9, resize: 'vertical',
                    background: th?.inputBg || 'rgba(255,255,255,0.05)',
                    border: `1px solid ${th?.inputBorder || 'rgba(255,255,255,0.12)'}`,
                    color: th?.text || '#e2e8f0', fontSize: 13, outline: 'none',
                    fontFamily: 'var(--xd-font-body)', marginBottom: 12,
                  }}
                />

                {error && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 12, padding: '9px 11px', borderRadius: 9, background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.25)' }}>
                    <AlertCircle size={13} style={{ color: '#f87171', flexShrink: 0, marginTop: 1 }} />
                    <span style={{ fontSize: 12, color: '#f87171', lineHeight: 1.5, fontFamily: 'var(--xd-font-body)' }}>{error}</span>
                  </div>
                )}

                <button
                  onClick={submit}
                  disabled={!reason || busy}
                  style={{
                    width: '100%', padding: '11px 0', borderRadius: 9, border: 'none',
                    background: '#dc2626', color: '#fff', fontSize: 13, fontWeight: 700,
                    cursor: !reason || busy ? 'not-allowed' : 'pointer',
                    opacity: !reason || busy ? 0.5 : 1,
                    fontFamily: 'var(--xd-font-body)',
                  }}
                >
                  {busy ? t('rp.sending') : t('rp.send')}
                </button>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
