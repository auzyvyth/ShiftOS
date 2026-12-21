// REBATE-CONFIRM (owner 2026-12-21): the "Semak semula jumlah rebat ini" step. Opened by OfferSheet.jsx and OfferWizard.jsx
// when a rebate above RM10,000 is about to be saved (rows from utils/rebateCheck.js `bigRebates`). It writes nothing itself:
// Sahkan calls `onConfirm` (the caller then saves as before), Ubah calls `onEdit` (back to the form, nothing saved).
// The phone's Back, a tap outside the card and Escape all mean Ubah.
// Look (owner design rules): no tint, colour on the BORDER only (one red border on a plain card), no pill shapes, no badges.
// Words: `rebateCheck.*` (en + ms). Malay is standard Malay (docs/VOICE.md).
// Portalled above the sheet (zIndex 10000; OfferSheet is 9999, OfferWizard 9998).
// REBATE-PER-VARIANT (owner 2026-12-21): when a row is a same-for-all rebate covering 2+ variants (`all`, utils/rebateCheck.js),
// the step says so under that row and the answers change: "Tetapkan ikut varian" first (onPerVariant: back to the form,
// per-variant mode; only passed where per variant can be set), then "Ya, sama untuk semua varian" (onConfirm, saves as is),
// then Ubah. Focus starts on the per-variant answer, or on Ubah when there is none.
import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useModalHistory } from '../../hooks/useModalHistory';
import { premiumDark as P } from '../../theme/tokens';

const rm = (n) => `RM ${Math.round(n).toLocaleString('en-MY')}`;

// rows: [{ name, label, amount, price, after, pct }]; name is "Brand Model" or "Brand Model, Variant", label the variant
// ('' = same for all, so the price shown is the model's LOWEST official price).
export default function RebateConfirm({ rows, busy, onConfirm, onEdit, onPerVariant }) {
  const { t } = useTranslation();
  useModalHistory(true, onEdit);
  const editRef = useRef(null);
  const firstRef = useRef(null);
  const spread = rows.some((r) => r.all >= 2);
  const perVariant = spread && typeof onPerVariant === 'function';
  const editFn = useRef(onEdit);
  editFn.current = onEdit;
  // Focus starts on Ubah (the safe answer); Escape is Ubah too.
  useEffect(() => {
    (firstRef.current || editRef.current)?.focus();
    const key = (e) => { if (e.key === 'Escape') editFn.current(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const btn = { flex: 1, minHeight: 48, borderRadius: P.radius.row, fontSize: 14.5, fontWeight: 700, fontFamily: 'inherit', cursor: busy ? 'wait' : 'pointer' };
  const fact = { display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, color: P.textSec, margin: '4px 0 0' };

  return createPortal(
    <div onClick={onEdit} style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="rc-title" aria-describedby="rc-body" onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 420, maxHeight: '90dvh', overflowY: 'auto', boxSizing: 'border-box', background: P.card, color: P.text, border: `1.5px solid ${P.accent}`, borderRadius: P.radius.card, padding: 20, fontFamily: 'var(--xd-font-body)' }}>
        <h2 id="rc-title" style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{t('rebateCheck.title')}</h2>
        <p id="rc-body" style={{ margin: '6px 0 14px', fontSize: 13, lineHeight: 1.5, color: P.textSec }}>{t('rebateCheck.body')}</p>
        <div style={{ display: 'grid', gap: 10 }}>
          {rows.map((r, i) => (
            <div key={i} style={{ background: P.raised, borderRadius: P.radius.row, padding: '12px 14px' }}>
              <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700, overflowWrap: 'anywhere' }}>{r.name}</p>
              <p style={fact}><span>{t('rebateCheck.rebate')}</span><b style={{ color: P.text, fontSize: 15 }}>{rm(r.amount)}</b></p>
              {r.price ? (
                <>
                  <p style={fact}><span>{r.label ? t('rebateCheck.price') : t('rebateCheck.priceLowest')}</span><span>{rm(r.price)}</span></p>
                  <p style={fact}><span>{t('rebateCheck.after')}</span><span>{rm(r.after)}</span></p>
                  <p style={{ margin: '8px 0 0', fontSize: 12.5, lineHeight: 1.45, color: P.accentText }}>{t('rebateCheck.share', { pct: r.pct })}</p>
                </>
              ) : (
                <p style={{ margin: '6px 0 0', fontSize: 12, color: P.textMuted }}>{t('rebateCheck.noPrice')}</p>
              )}
              {r.all >= 2 && (
                <p style={{ margin: '8px 0 0', fontSize: 12.5, lineHeight: 1.45, color: P.text, fontWeight: 600 }}>{t('rebateCheck.allVariants', { count: r.all })}</p>
              )}
            </div>
          ))}
        </div>
        {spread && <p style={{ margin: '12px 0 0', fontSize: 12.5, lineHeight: 1.5, color: P.textSec }}>{t(perVariant ? 'rebateCheck.spreadHelp' : 'rebateCheck.spreadHelpNoSplit')}</p>}
        {spread ? (
          <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
            {perVariant && (
              <button ref={firstRef} type="button" onClick={onPerVariant} disabled={busy}
                style={{ ...btn, border: `1.5px solid ${P.accent}`, background: P.accent, color: P.onAccent }}>
                {t('rebateCheck.perVariant')}
              </button>
            )}
            <button type="button" onClick={onConfirm} disabled={busy}
              style={{ ...btn, border: `1.5px solid ${P.textMuted}`, background: 'transparent', color: P.text }}>
              {busy ? t('offers.saving') : t('rebateCheck.confirmAll')}
            </button>
            <button ref={editRef} type="button" onClick={onEdit} disabled={busy}
              style={{ ...btn, border: 'none', background: 'transparent', color: P.textSec }}>
              {t('rebateCheck.edit')}
            </button>
          </div>
        ) : (
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button ref={editRef} type="button" onClick={onEdit} disabled={busy}
            style={{ ...btn, border: `1.5px solid ${P.textMuted}`, background: 'transparent', color: P.text }}>
            {t('rebateCheck.edit')}
          </button>
          <button type="button" onClick={onConfirm} disabled={busy}
            style={{ ...btn, border: `1.5px solid ${P.accent}`, background: P.accent, color: P.onAccent }}>
            {busy ? t('offers.saving') : t('rebateCheck.confirm')}
          </button>
        </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
