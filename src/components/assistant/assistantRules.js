// The Assistant's rules (ASSIST-1, owner 2026-11-28; CONCIERGE-1, owner 2027-01-01). Pure: no
// React, no network.
//
// The assistant is a SECOND VIEW over things the Premium panel already loads (bookings, the
// notification rows, the coach's silent car, "This week", loan files). "Keep it" and "Snooze" live
// on this device only (owner's call), so they reset on a new phone.
//
// Where things connect:
//   this file            what goes in which group, and the counts (buildAssistantCards, buildFollowUps)
//   assistantLoan.js     a lead's banks + missing documents
//   assistantDrafts.js   the Malay WhatsApp drafts
//   Concierge.jsx        draws the screen, top to bottom: A buyer is looking, Waiting for you,
//                        Follow up, Last Live, Worth a look, posters
//   AssistantFab.jsx     the floating square that opens it
//   SalesmanPremium.jsx  feeds the data and carries out the taps
import { COACH } from '../../utils/carCoach.js';
import { loanInfo, docNamesMs } from './assistantLoan.js';
import { followDraft, plainCar } from './assistantDrafts.js';

export const KEEP_DAYS = 14;
export const SNOOZE_DAYS = 3;
export const DONE_DAYS = 7;
export const DONE_MAX = 6;
export const NEEDS_MAX = 5;
const NEW_WINDOW_DAYS = 7;
const DAY = 86400000;
const TZ = 'Asia/Kuala_Lumpur';

export const storeKey = (uid) => `xd_assistant_${uid}`;
export const mytDay = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });

const EMPTY = { quiet: {}, done: [] };

// Drop what has run out, and anything malformed, so a bad value never breaks the screen.
export function cleanStore(raw, now = new Date()) {
  const t = now.getTime();
  const quiet = {};
  const src = raw && typeof raw === 'object' && raw.quiet && typeof raw.quiet === 'object' ? raw.quiet : {};
  for (const [carId, q] of Object.entries(src)) {
    if (q && Number(q.until) > t && (q.kind === 'keep' || q.kind === 'snooze')) quiet[carId] = { until: Number(q.until), kind: q.kind };
  }
  const done = (Array.isArray(raw?.done) ? raw.done : [])
    .filter((d) => d && typeof d.id === 'string' && typeof d.kind === 'string' && Number(d.at) > t - DONE_DAYS * DAY)
    .map((d) => ({ id: d.id, kind: d.kind, label: String(d.label || '').slice(0, 80), at: Number(d.at), carId: d.carId || null }))
    .sort((a, b) => b.at - a.at)
    .slice(0, 20);
  return { quiet, done };
}

export function readStore(uid, now = new Date(), storage = globalThis.localStorage) {
  if (!uid) return { ...EMPTY };
  try {
    return cleanStore(JSON.parse(storage?.getItem(storeKey(uid)) || 'null'), now);
  } catch { return { ...EMPTY }; }
}

export function writeStore(uid, store, storage = globalThis.localStorage) {
  if (!uid) return;
  try { storage?.setItem(storeKey(uid), JSON.stringify(store)); } catch { /* private mode / full: it just will not remember */ }
}

export const isQuiet = (store, carId, now = new Date()) => Number(store?.quiet?.[carId]?.until) > now.getTime();

export function addDone(store, entry, now = new Date()) {
  const done = [{ ...entry, at: now.getTime() }, ...(store.done || []).filter((d) => d.id !== entry.id)];
  return cleanStore({ ...store, done }, now);
}

// "Keep it" = stay quiet about this car for 14 days; "Snooze" = 3 days. Both add a Done row.
export function quietCar(store, { carId, kind, label }, now = new Date()) {
  const days = kind === 'keep' ? KEEP_DAYS : SNOOZE_DAYS;
  const quiet = { ...store.quiet, [carId]: { until: now.getTime() + days * DAY, kind } };
  return addDone({ ...store, quiet }, { id: `${kind}:${carId}`, kind, label, carId }, now);
}

export function unquietCar(store, carId, now = new Date()) {
  const quiet = { ...store.quiet };
  delete quiet[carId];
  return cleanStore({ ...store, quiet, done: (store.done || []).filter((d) => !(d.carId === carId && (d.kind === 'keep' || d.kind === 'snooze'))) }, now);
}

// social_lead (SEEN-TICKS, owner 25 Dec 2026: "chat notifications also go into the assistant"): a
// Facebook / Instagram DM or comment is a buyer waiting too, same card as a Drevo chat message.
const NEEDS_TYPES = { new_enquiry: 'enquiry', chat_message: 'chat', new_question: 'question', social_lead: 'chat' };

// findMe (FINDME-8, owner 21 Dec 2026): the buyers' open Find me requests (find_me_my_matches rows),
// drawn as the FIRST section of the feed, above Needs you. They moved here from the Premium
// dashboard. Not counted in the red badge (every seller gets every request, so the count would
// never clear); they light the plain dot instead (hasQuietDot), so the icon never looks empty.
export function buildAssistantCards({ appointments = [], notifications = [], silentPick = null, store = EMPTY, leadsToChase = 0, findMe = [], now = new Date() } = {}) {
  const t = now.getTime();
  const today = mytDay(now);

  // Needs you: a booking still waiting for a yes, and buyers who wrote and are unread.
  const bookings = (appointments || [])
    .filter((a) => a && a.status === 'pending' && a.appointment_date && new Date(a.appointment_date).getTime() >= t - 2 * 3600000)
    .sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date))
    .map((a) => ({ id: `appt:${a.id}`, kind: 'booking', apptId: a.id, leadId: a.lead_id || null, carId: a.car_listing_id || null, name: a.buyer_name || '', phone: a.buyer_phone || '', car: a.car_listings || null, when: a.appointment_date }));

  const buyers = (notifications || [])
    .filter((n) => n && !n.is_read && NEEDS_TYPES[n.type] && t - new Date(n.created_at).getTime() < NEW_WINDOW_DAYS * DAY)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((n) => ({ id: `n:${n.id}`, kind: NEEDS_TYPES[n.type], notif: n, when: n.created_at }));

  const allNeeds = [...bookings, ...buyers];
  const needs = allNeeds.slice(0, NEEDS_MAX);

  // Worth a look: the silent car (unless it was kept or snoozed) and the morning brief.
  const worth = [];
  if (silentPick?.car && !isQuiet(store, silentPick.car.id, now)) {
    worth.push({ id: `silent:${silentPick.car.id}`, kind: 'silent', car: silentPick.car, step: silentPick.step, count: silentPick.count || 1 });
  }
  const viewings = (appointments || []).filter((a) => a && a.status !== 'cancelled' && a.appointment_date && mytDay(a.appointment_date) === today).length;
  const silentCount = silentPick?.count || 0;
  const rows = [
    { key: 'viewings', n: viewings },
    { key: 'leads', n: Math.max(0, Number(leadsToChase) || 0) },
    { key: 'silent', n: silentCount },
  ].filter((r) => r.n > 0);
  if (rows.length) worth.push({ id: `brief:${today}`, kind: 'brief', rows });

  const done = (store.done || []).slice(0, DONE_MAX);
  return { findMe: Array.isArray(findMe) ? findMe : [], needs, moreNeeds: allNeeds.length - needs.length, worth, done, badge: allNeeds.length };
}

export { COACH };

// FOLLOW UP (CONCIERGE-1). One row per buyer, in call order:
//   1. confirmed viewings later today (a reminder to send)
//   2. "This week" rows that belong to a lead (buildThisWeek already ranks them and keeps one per
//      person). Renewals and trade-ups belong to past customers and stay under Sold.
//   3. leads whose bank application is still open and short of documents
// A buyer already under "Waiting for you" is left out, so nobody is listed twice.
export const FOLLOW_MAX = 5;

export function buildFollowUps({ weekItems = [], appointments = [], needs = [], leads = [], applications = [], checks = [], repName = '', now = new Date() } = {}) {
  const t = now.getTime();
  const today = mytDay(now);
  const taken = new Set();
  for (const n of needs) {
    if (n.leadId) taken.add(n.leadId);
    if (n.notif?.type === 'social_lead' && n.notif.ref_id) taken.add(n.notif.ref_id);
  }
  const byId = new Map((leads || []).map((l) => [l.id, l]));
  const rows = [];
  const add = (row) => {
    if (row.leadId && taken.has(row.leadId)) return;
    if (row.leadId) taken.add(row.leadId);
    const loan = loanInfo(row.leadId, { applications, checks });
    // Ask for papers only while a bank file is open, or where the loan check is the reason.
    const askDocs = loan && loan.missing.length && (loan.open || row.kind === 'docs');
    const message = followDraft(row.kind, {
      name: row.name, car: row.car, when: row.when, seller: repName, own: row.own,
      docs: askDocs ? docNamesMs(loan.missing) : [],
    }, now);
    rows.push({ ...row, loan, asksDocs: !!askDocs, message });
  };

  (appointments || [])
    .filter((a) => a && a.status === 'confirmed' && a.appointment_date && mytDay(a.appointment_date) === today && new Date(a.appointment_date).getTime() >= t - 3600000)
    .sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date))
    .forEach((a) => add({ id: `viewing:${a.id}`, kind: 'viewing', leadId: a.lead_id || null, name: a.buyer_name || '', phone: a.buyer_phone || '', car: a.car_listings || null, carId: a.car_listing_id || null, when: a.appointment_date }));

  for (const it of weekItems || []) {
    if (!it.leadId) continue;
    const l = byId.get(it.leadId);
    const car = l?.car_listings || null;
    add({ id: it.id, kind: it.kind, leadId: it.leadId, name: l?.buyer_name || it.name || '', phone: it.phone, car, carId: l?.car_listing_id || null,
      carName: plainCar(car) || it.sub || '', why: it.why, own: it.kind === 'reminder' ? it.message : null, item: it });
  }

  for (const app of applications || []) {
    const l = app?.lead_id ? byId.get(app.lead_id) : null;
    if (!l || ['won', 'closed_won', 'lost', 'closed_lost'].includes(l.stage)) continue;
    const loan = loanInfo(l.id, { applications, checks });
    if (!loan?.open || !loan.missing.length) continue;
    add({ id: `docs:${l.id}`, kind: 'docs', leadId: l.id, name: l.buyer_name || '', phone: l.phone, car: l.car_listings || null, carId: l.car_listing_id || null });
  }
  return rows.map((r) => ({ ...r, carName: r.carName || plainCar(r.car) }));
}

// The PEEK (owner, 2026-12-11: "the icon just sits there empty, nobody opens it"): ONE short speech
// bubble under the header icon with the most urgent thing in the feed, so the seller hears it without
// opening anything. Order: a booking waiting for a yes, then a buyer waiting for a reply, then the
// silent car, then leads to chase. `pickPeek` only decides WHICH message; WHETHER the bubble may
// show at all is the gate below (canPeekNow).
// Two stores, both on this device and per seller (localStorage, no database):
//   xd_assistant_peek_<uid>       { [messageId]: 'YYYY-MM-DD' }  which messages were already heard today
//   xd_assistant_peek_gate_<uid>  { day, closedAt }               the once-a-day + 12-hour gate
export const peekKey = (uid) => `xd_assistant_peek_${uid}`;

export function pickPeek(cards, seen = {}, now = new Date()) {
  if (!cards) return null;
  const today = mytDay(now);
  const fresh = (id) => seen?.[id] !== today;
  const need = (cards.needs || []).find((c) => fresh(c.id));
  if (need) return { id: need.id, kind: need.kind, card: need, extra: Math.max(0, (cards.badge || 0) - 1) };
  const silent = (cards.worth || []).find((c) => c.kind === 'silent');
  if (silent && fresh(silent.id)) return { id: silent.id, kind: 'silent', card: silent };
  const brief = (cards.worth || []).find((c) => c.kind === 'brief');
  const leads = brief?.rows?.find((r) => r.key === 'leads')?.n || 0;
  const id = `leads:${today}`;
  if (leads > 0 && fresh(id)) return { id, kind: 'leads', n: leads };
  return null;
}

// Something worth opening that is not counted in the red badge (the silent car, leads to chase,
// buyers' Find me requests): the icon carries a plain dot so it never looks empty while the feed
// has something in it.
export const hasQuietDot = (cards) => !!cards && !(cards.badge > 0) && ((cards.worth || []).length > 0 || (cards.findMe || []).length > 0);

export function readPeekSeen(uid, now = new Date(), storage = globalThis.localStorage) {
  if (!uid) return {};
  try {
    const raw = JSON.parse(storage?.getItem(peekKey(uid)) || '{}');
    const today = mytDay(now);
    const out = {};
    for (const [k, v] of Object.entries(raw && typeof raw === 'object' ? raw : {})) if (v === today) out[k] = v;
    return out;
  } catch { return {}; }
}

export function markPeekSeen(uid, seen, id, now = new Date(), storage = globalThis.localStorage) {
  const next = { ...seen, [id]: mytDay(now) };
  try { if (uid) storage?.setItem(peekKey(uid), JSON.stringify(next)); } catch { /* it will just show again */ }
  return next;
}

// ── The gate (owner, 2026-12-21: "make the assistant box appear only once a day, and never open
// again in 12 hours after closed manually") ──────────────────────────────────────────────────────
// - The bubble shows at most ONCE per Malaysia day, whatever it says. A new buyer or booking later
//   that day does not bring it back; the red count on the header icon still tells them.
// - When the seller closes it with the X, it stays away for 12 hours, even past midnight.
// Used by AssistantPeek.jsx: canPeekNow() before showing, markPeekShown() when it appears,
// markPeekClosed() on the X. Tapping "Open" is not a close: it only uses up the day.
export const PEEK_REST_HOURS = 12;
export const peekGateKey = (uid) => `xd_assistant_peek_gate_${uid}`;

export function readPeekGate(uid, storage = globalThis.localStorage) {
  if (!uid) return {};
  try {
    const raw = JSON.parse(storage?.getItem(peekGateKey(uid)) || '{}');
    return {
      day: typeof raw?.day === 'string' ? raw.day : null,
      closedAt: Number(raw?.closedAt) > 0 ? Number(raw.closedAt) : null,
    };
  } catch { return {}; }
}

export function canPeekNow(gate = {}, now = new Date()) {
  if (gate?.day === mytDay(now)) return false; // already shown today
  if (gate?.closedAt && now.getTime() - gate.closedAt < PEEK_REST_HOURS * 3600000) return false; // closed < 12 h ago
  return true;
}

function writeGate(uid, gate, storage) {
  try { if (uid) storage?.setItem(peekGateKey(uid), JSON.stringify(gate)); } catch { /* private mode: it shows as before */ }
  return gate;
}

export function markPeekShown(uid, now = new Date(), storage = globalThis.localStorage) {
  return writeGate(uid, { ...readPeekGate(uid, storage), day: mytDay(now) }, storage);
}

export function markPeekClosed(uid, now = new Date(), storage = globalThis.localStorage) {
  return writeGate(uid, { ...readPeekGate(uid, storage), day: mytDay(now), closedAt: now.getTime() }, storage);
}
