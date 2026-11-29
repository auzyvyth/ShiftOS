// The dates a salesman wants to see on a lead: when it came in, when the viewing is,
// when the follow-up is. Pure functions, so the card and the drawer say the same thing.

const DEAD = new Set(['cancelled', 'canceled', 'rejected', 'declined']);

// The booking to show for a lead: the next one still to come, else the most recent one.
export function viewingFor(leadId, appointments) {
  if (!leadId || !Array.isArray(appointments)) return null;
  const mine = appointments.filter(
    (a) => a && a.lead_id === leadId && a.appointment_date && !DEAD.has(String(a.status || '').toLowerCase()),
  );
  if (!mine.length) return null;
  const now = Date.now();
  const upcoming = mine
    .filter((a) => new Date(a.appointment_date).getTime() >= now)
    .sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date));
  if (upcoming.length) return { ...upcoming[0], upcoming: true };
  const past = mine.sort((a, b) => new Date(b.appointment_date) - new Date(a.appointment_date));
  return { ...past[0], upcoming: false };
}

export function fmtDay(ts, locale) {
  if (!ts) return '';
  return new Date(ts).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function fmtDayYear(ts, locale) {
  if (!ts) return '';
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(locale, sameYear
    ? { day: 'numeric', month: 'short' }
    : { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtTime(ts, locale) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}
