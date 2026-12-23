// PRO-DASH, under the car stack: today's appointments, then who to contact this week.
// The follow-up rules are the dashboard's existing ones (utils/thisWeek.js, same list as
// components/crm/ThisWeek.jsx). "Mesej" opens WhatsApp and calls onContacted, as there.
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buildThisWeek, waLink } from '../../../utils/thisWeek';
import StatSkeleton from '../../ui/StatSkeleton';
import InfoDot from './InfoDot';
import { W, title } from './proTheme';

const SHOWN = 3;
const FACES = ['#965a46', '#466e78', '#785082', '#6e7446'];
const initial = (name = '') => (name.trim()[0] || '?').toUpperCase();
const face = (name = '') => FACES[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % FACES.length];
const open = (s) => !['cancelled', 'completed', 'done', 'no_show'].includes((s || '').toLowerCase());

export default function ProWeekList({ leads = [], customers = [], nudges = [], packages = [], loanChecks = [], appointments = [], repName = '', ready = true, onContacted, onAppointment, onSeeAll }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const locale = lang?.startsWith('en') ? 'en-MY' : 'ms-MY';
  const [done, setDone] = useState(() => new Set());

  const follow = useMemo(() => buildThisWeek({
    leads, customers, nudges, packages, loanChecks, repName, locale,
    tr: (id, vars, english) => t(`crm.thisWeek.why.${id}`, { ...vars, defaultValue: english }),
  }), [leads, customers, nudges, packages, loanChecks, repName, locale, t]);

  const today = new Date().toDateString();
  const bookings = appointments
    .filter((a) => a.appointment_date && open(a.status) && new Date(a.appointment_date).toDateString() === today)
    .sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date))
    .map((a) => ({
      id: `appt-${a.id}`, name: a.buyer_name || '—', booking: a,
      why: `${t('salesmanPremium.proDash.today')}, ${new Date(a.appointment_date).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}`,
      sub: a.car_listings ? `${a.car_listings.brand} ${a.car_listings.model}` : '',
    }));
  const rows = [...bookings, ...follow.filter((i) => !done.has(i.id))];

  const act = (item) => {
    if (item.booking) { onAppointment(item.booking); return; }
    const url = waLink(item.phone, item.message);
    if (!url) { onSeeAll(); return; }
    window.open(url, '_blank', 'noopener');
    setDone((prev) => new Set(prev).add(item.id));
    onContacted?.(item);
  };

  return (
    <div style={{ marginTop: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
        <h2 style={title}>{t('crm.thisWeek.title')}<InfoDot label={t('salesmanPremium.proDash.more')} text={t('salesmanPremium.proDash.weekInfo')} /></h2>
        <button type="button" onClick={onSeeAll} style={{ padding: 0, border: 'none', background: 'none', color: W.sec, fontSize: 12.5, fontFamily: 'inherit', cursor: 'pointer' }}>
          {t('salesmanPremium.proDash.seeAll')}
        </button>
      </div>
      {!ready ? <StatSkeleton width="100%" height={56} style={{ display: 'block' }} />
        : rows.length === 0 ? <p style={{ margin: 0, fontSize: 13, color: W.muted }}>{t('salesmanPremium.proDash.nothing')}</p>
          : rows.slice(0, SHOWN).map((item) => (
            <button key={item.id} type="button" onClick={() => act(item)}
              style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', marginTop: 8, padding: 10, textAlign: 'left', borderRadius: 14, border: `1px solid ${W.line}`, background: 'rgba(255,255,255,0.05)', color: W.text, fontFamily: 'inherit', cursor: 'pointer' }}>
              <span aria-hidden="true" style={{ width: 38, height: 38, flexShrink: 0, borderRadius: 12, background: face(item.name), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 600 }}>{initial(item.name)}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 13.5, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</span>
                <span style={{ display: 'block', marginTop: 2, fontSize: 11.5, color: item.kind === 'never_replied' || item.kind === 'loan_done' ? W.red : W.sec, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {[item.why, item.sub].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span style={{ flexShrink: 0, fontSize: 12.5, fontWeight: 500, color: item.booking ? W.green : W.text }}>
                {item.booking ? t('salesmanPremium.proDash.open') : waLink(item.phone, item.message) ? t('salesmanPremium.proDash.message') : t('salesmanPremium.proDash.open')}
              </span>
            </button>
          ))}
    </div>
  );
}
