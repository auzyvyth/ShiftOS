import { viewingFor, fmtDay, fmtDayYear, fmtTime } from '../../utils/leadDates';

// Three dates on a lead, in one grid: when it came in, the viewing, the follow-up.
// Premium look (PD tokens): tone for depth, no borders, the word carries the meaning.
export default function LeadDates({ lead, appointments, locale, t, PD }) {
  const view = viewingFor(lead.id, appointments);
  const followAt = lead.follow_up_at;
  const followDue = followAt && new Date(followAt).getTime() <= Date.now();

  const cell = (label, value, sub, tone) => (
    <div style={{ flex: 1, minWidth: 0, padding: '9px 11px', background: PD.raised }}>
      <div style={{ fontSize: 10, color: PD.textMuted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: tone || PD.text, fontVariantNumeric: 'tabular-nums', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</div>
      {sub ? <div style={{ fontSize: 11, color: PD.textMuted, marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>{sub}</div> : null}
    </div>
  );

  const none = <span style={{ color: PD.textMuted, fontWeight: 500 }}>{t('salesmanPremium.drawer.dateNone')}</span>;

  return (
    <div style={{ display: 'flex', gap: 2, borderRadius: 14, overflow: 'hidden' }}>
      {cell(t('salesmanPremium.drawer.dateAdded'), fmtDayYear(lead.created_at, locale) || none)}
      {cell(
        view && !view.upcoming ? t('salesmanPremium.drawer.dateViewingPast') : t('salesmanPremium.drawer.dateViewing'),
        view ? fmtDay(view.appointment_date, locale) : none,
        view ? fmtTime(view.appointment_date, locale) : null,
      )}
      {cell(
        t('salesmanPremium.drawer.dateFollowUp'),
        followAt ? fmtDay(followAt, locale) : none,
        null,
        followDue ? PD.accentText : undefined,
      )}
    </div>
  );
}
