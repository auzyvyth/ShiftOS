// LEADPROOF-1 (owner, 2026-12-07): "Buyers who reached you through Drevo" on the
// Premium dashboard. The proof that keeps a seller paying: how many buyers came in
// through a Drevo page this month, what they asked about, how many already bought.
// Pure + tested (`npm run test:drevoleads`); the card is DrevoLeadsCard.jsx.
//
// A lead counts when its lead_source is one only a Drevo page can create:
//   whatsapp       create_lead_from_whatsapp (ContactGate on a Drevo page)
//   enquiry        the enquiry form (enquiry_to_lead / the Premium bookings inbox)
//   drevo_enquiry  older enquiry rows
//   chat           in-app chat (chat_after_message)
//   find_me        a buyer's Find me post (find_me_reply)
// manual / walk_in / referral are leads the seller typed in themselves: never counted.
// Honest limit: the lead does not record WHICH page or app the buyer came from
// (the seller's own TikTok link also lands on a Drevo page), so the card says
// "reached you through Drevo", never "Drevo found them".

export const DREVO_SOURCES = ["whatsapp", "enquiry", "drevo_enquiry", "chat", "find_me"];
// What the card groups them as (drevo_enquiry is an enquiry).
export const CHANNEL_OF = { whatsapp: "whatsapp", enquiry: "enquiry", drevo_enquiry: "enquiry", chat: "chat", find_me: "find_me" };
export const CHANNEL_ORDER = ["whatsapp", "chat", "enquiry", "find_me"];

const MYT = 8 * 3600 * 1000; // Malaysia is UTC+8 all year
const WON = ["won", "closed_won"];

// Start of the Malaysian calendar month holding `now`, shifted by `offset` months, as a UTC ms.
function monthStart(now, offset = 0) {
  const d = new Date(now + MYT);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1) - MYT;
}

export function isDrevoLead(l) {
  return !!l && DREVO_SOURCES.includes(l.lead_source);
}

// The car a lead asked about, with the variant the buyer picked on a model page.
export function leadCarLabel(l, variantNames = {}) {
  const c = l?.car_listings;
  if (!c) return null;
  const picked = l.new_car_model_id && variantNames[l.new_car_model_id]?.variant;
  return [c.brand, c.model, picked || c.variant].filter(Boolean).join(" ") || null;
}

/**
 * @param {Array} leads    the seller's leads (LEAD_SELECT rows)
 * @param {number} now     ms
 * @param {object} variantNames  useVariantNames() output
 * @returns {{ month, prevToDate, prevMonth, won, byChannel, cars }}
 *   month      Drevo leads created this Malaysian month
 *   prevToDate the same span of last month (day 1 up to the same day + time, clamped)
 *   prevMonth  all of last month
 *   won        of `month`, how many are won already
 *   byChannel  { whatsapp, chat, enquiry, find_me } for `month` (zeros dropped by the card)
 *   cars       [{ label, n }] for `month`, most asked first, top 3
 */
export function drevoLeadsSummary(leads, now = Date.now(), variantNames = {}) {
  const thisStart = monthStart(now, 0);
  const prevStart = monthStart(now, -1);
  // Same point last month: elapsed time this month, never past last month's end.
  const prevCut = Math.min(prevStart + (now - thisStart), thisStart);
  const out = { month: 0, prevToDate: 0, prevMonth: 0, won: 0, byChannel: {}, cars: [] };
  CHANNEL_ORDER.forEach((k) => { out.byChannel[k] = 0; });
  const carCount = new Map();
  (leads || []).forEach((l) => {
    if (!isDrevoLead(l) || !l.created_at) return;
    const at = new Date(l.created_at).getTime();
    if (!Number.isFinite(at) || at > now) return;
    if (at >= thisStart) {
      out.month += 1;
      out.byChannel[CHANNEL_OF[l.lead_source]] += 1;
      if (WON.includes(l.stage)) out.won += 1;
      const label = leadCarLabel(l, variantNames);
      if (label) carCount.set(label, (carCount.get(label) || 0) + 1);
    } else if (at >= prevStart) {
      out.prevMonth += 1;
      if (at < prevCut) out.prevToDate += 1;
    }
  });
  out.cars = [...carCount.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([label, n]) => ({ label, n }));
  return out;
}
