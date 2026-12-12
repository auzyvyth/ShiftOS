import { CalendarPlus, Clock, PhoneCall } from 'lucide-react';
import { viewingFor, fmtDay, fmtTime } from '../../utils/leadDates';

// The lead panel's "Next step" (owner, 2026-12-12: the dates "need to be a button").
// Two tappable tiles, Viewing and Follow-up, then Log call. They replaced the three
// read-only date boxes (Added moved to the header line) and the "Set reminder" +
// "Log call" pills lower down, which did the same job twice.
// Premium look (PD tokens): tone for depth, no borders, red only for "due".
export default function LeadNextStep({ lead, appointments, locale, t, PD, onBook, onOpenViewing, onRemind, onLogCall }) {
  const view = viewingFor(lead.id, appointments);
  const followAt = lead.follow_up_at;
  const followDue = followAt && new Date(followAt).getTime() <= Date.now();
  const d = (k, o) => t(`salesmanPremium.drawer.next.${k}`, o);

  const tile = ({ label, labelTone, value, sub, cta, onClick, ring }) => (
    <button type="button" onClick={onClick}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0, textAlign: 'left', minWidth: 0, padding: '11px 12px', background: PD.raised, border: 'none', borderRadius: PD.radius.row, cursor: 'pointer', fontFamily: 'inherit', boxShadow: ring ? `inset 0 0 0 1.5px ${PD.accent}` : 'none' }}>
      <span style={{ fontSize: 10, color: labelTone || PD.textMuted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{label}</span>
      <span style={{ marginTop: 5, fontSize: 13.5, fontWeight: 600, color: value ? PD.text : PD.textMuted, fontVariantNumeric: 'tabular-nums', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {value || sub}
      </span>
      {value && sub ? <span style={{ fontSize: 11.5, color: PD.textMuted, marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>{sub}</span> : null}
      {cta && (
        <span style={{ marginTop: 9, display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: PD.text, background: PD.hover, borderRadius: 99, padding: '6px 11px' }}>
          {cta}
        </span>
      )}
    </button>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {view?.upcoming
          ? tile({ label: d('viewing'), value: fmtDay(view.appointment_date, locale), sub: fmtTime(view.appointment_date, locale), onClick: onOpenViewing })
          : tile({
              label: view ? t('salesmanPremium.drawer.dateViewingPast') : d('viewing'),
              value: view ? fmtDay(view.appointment_date, locale) : null,
              sub: view ? fmtTime(view.appointment_date, locale) : d('notBooked'),
              cta: <><CalendarPlus size={12} /> {d('book')}</>,
              onClick: onBook,
            })}
        {tile({
          label: followDue ? d('followDue') : d('followUp'),
          labelTone: followDue ? PD.accentText : undefined,
          value: followAt ? fmtDay(followAt, locale) : null,
          sub: followAt ? null : d('noReminder'),
          cta: <><Clock size={12} /> {followAt ? d('change') : d('remind')}</>,
          onClick: onRemind,
          ring: followDue,
        })}
      </div>
      <button type="button" onClick={onLogCall}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, height: 40, borderRadius: 99, background: PD.raised, border: 'none', color: PD.text, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
        <PhoneCall size={13} /> {t('salesmanPremium.drawer.logCall')}
      </button>
    </div>
  );
}
