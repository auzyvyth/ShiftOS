// LITE-TASTE: one line under a Lite seller's quote form: how many of this month's free quotes are left.
// Shows nothing for Premium (no monthly limit) or before my_plan_allowances() exists (allowance null).
// Design rules (owner): white / page background, colour only on the border, no pill, no badge.
// Props: allowance (usePlanAllowances), upgradeTo = where "Premium" goes (Lite Settings > Premium),
//        onUpgrade = used instead of a link when the screen opens the upgrade itself (SalesmanLite goPremium).
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export const LITE_UPGRADE_PATH = '/salesman-lite/settings?section=premium';

export default function LiteAllowanceNote({ allowance, upgradeTo = LITE_UPGRADE_PATH, onUpgrade = null, colors = {} }) {
  const { t, i18n } = useTranslation();
  if (!allowance || allowance.premium || allowance.quote_limit == null) return null;
  const left = Number(allowance.quotes_left) || 0;
  const limit = Number(allowance.quote_limit) || 0;
  const reset = allowance.resets_at ? new Date(allowance.resets_at).toLocaleDateString(i18n.language?.startsWith('ms') ? 'ms-MY' : 'en-MY', { day: 'numeric', month: 'long' }) : '';
  const c = { text: '#111827', sub: 'var(--sp-dim,#4b5563)', line: left > 0 ? '#d1d5db' : 'var(--sp-accent,#dc2626)', link: '#b91c1c', ...colors };
  const cta = onUpgrade
    ? <button type="button" onClick={onUpgrade} style={{ border: 'none', background: 'none', padding: 0, color: c.link, fontWeight: 700, cursor: 'pointer', font: 'inherit' }}>{t('liteTaste.quote.cta')}</button>
    : <Link to={upgradeTo} style={{ color: c.link, fontWeight: 700 }}>{t('liteTaste.quote.cta')}</Link>;
  return (
    <div style={{ border: `1px solid ${c.line}`, borderRadius: 12, padding: '10px 12px', margin: '0 0 12px', fontSize: 13, lineHeight: 1.5, color: c.sub }}>
      <b style={{ color: c.text }}>{left > 0 ? t('liteTaste.quote.left', { left, limit }) : t('liteTaste.quote.usedUp', { limit })}</b>{' '}
      {left > 0 ? t('liteTaste.quote.leftSub') : t('liteTaste.quote.usedUpSub', { date: reset })}{' '}
      {cta}
    </div>
  );
}
