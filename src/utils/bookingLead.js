// Dealer side: a confirmed booking becomes (or moves) its pipeline lead.
//
// Salesman Lite/Premium do this in autoUpsertLeadFromAppt (SalesmanPremium.jsx);
// the dealer Bookings tab (CRMPanel.jsx) only changed the booking's status, so a
// viewing the dealer confirmed never showed in Leads and could not be traced to a
// sale (53 of 55 dealer bookings had no lead, 2026-12-06).
//
// Same rules as the salesman side:
// - prefer the lead the booking is already tied to (appointments.lead_id)
// - else match by phone inside THIS dealer, but only when it is unambiguous
//   (one row, or the same name); a reused number must not merge two buyers
// - a lead behind "viewing booked" moves to it; a lost one comes back; a lead
//   further along (test drive, negotiating, deposit, won) is never moved back
// - a car is attached only when the lead has none

import { normalizePhone } from '../lib/phone.js';

// A viewing can't be booked on a car that is gone. Sold = sold to someone;
// archived = the seller deleted it. (The public booking form is stricter: it
// takes 'available' only, car_listing_bookable in the DB.)
const UNBOOKABLE = new Set(['sold', 'archived']);
export const isCarBookable = (car) => !car || !UNBOOKABLE.has(car.status);

// Reads the car's status fresh: the lead objects the panels hold do not all
// carry it (Lite's lead select has no status). True = OK to book (or no car).
export async function canBookCar(client, carId) {
  if (!carId) return true;
  const { data } = await client.from('car_listings').select('status').eq('id', carId).maybeSingle();
  return isCarBookable(data);
}

const ORDER = ['new', 'contacted', 'viewing_booked', 'test_drive', 'negotiating', 'deposit_taken', 'won', 'closed_won'];
const LOST = new Set(['lost', 'closed_lost']);

// Pure: what to do with an existing lead's stage. 'advance' | 'keep'.
export function bookingStageAction(stage) {
  if (LOST.has(stage)) return 'advance';
  const i = ORDER.indexOf(stage);
  if (i === -1) return 'keep';
  return i < ORDER.indexOf('viewing_booked') ? 'advance' : 'keep';
}

// Pure: pick the one lead a phone match may adopt, or null.
export function pickPhoneMatch(rows, buyerName) {
  if (!rows?.length) return null;
  const key = (buyerName || '').trim().toLowerCase();
  if (key) {
    const same = rows.find((r) => (r.buyer_name || '').trim().toLowerCase() === key);
    if (same) return same;
  }
  return rows.length === 1 ? rows[0] : null;
}

// Returns { leadId, action: 'created' | 'moved' | 'linked' | 'none', error }.
export async function upsertLeadFromBooking(client, apt, dealerId) {
  if (!apt || !dealerId) return { leadId: null, action: 'none' };
  const phone = normalizePhone(apt.buyer_phone);

  let lead = null;
  if (apt.lead_id) {
    const { data } = await client.from('leads')
      .select('id, stage, car_listing_id').eq('id', apt.lead_id).maybeSingle();
    if (data) lead = data;
  }
  if (!lead && phone) {
    const { data: rows, error } = await client.from('leads')
      .select('id, stage, buyer_name, car_listing_id')
      .eq('dealer_id', dealerId).eq('phone', phone).eq('is_deleted', false)
      .order('created_at', { ascending: false });
    if (error) return { leadId: null, action: 'none', error };
    lead = pickPhoneMatch(rows, apt.buyer_name);
  }

  if (lead) {
    let action = 'linked';
    if (bookingStageAction(lead.stage) === 'advance') {
      const attachCar = !lead.car_listing_id && apt.car_listing_id ? { car_listing_id: apt.car_listing_id } : {};
      const { data: upd, error } = await client.from('leads')
        .update({ stage: 'viewing_booked', updated_at: new Date().toISOString(), ...attachCar })
        .eq('id', lead.id).select('id');
      // RLS refuses as "0 rows, no error": count it as a failure, not a move.
      if (error || !upd?.length) return { leadId: null, action: 'none', error: error || new Error('lead not updated') };
      action = 'moved';
    }
    if (apt.lead_id !== lead.id) await linkBooking(client, apt.id, lead.id);
    return { leadId: lead.id, action };
  }

  const { data: created, error } = await client.from('leads').insert({
    dealer_id: dealerId,
    salesman_id: apt.salesman_id || null,
    buyer_name: apt.buyer_name || 'Unknown',
    phone: phone || null,
    car_listing_id: apt.car_listing_id || null,
    stage: 'viewing_booked',
    lead_source: 'enquiry',
    is_deleted: false,
  }).select('id').single();
  if (error || !created) return { leadId: null, action: 'none', error: error || new Error('lead not created') };
  await linkBooking(client, apt.id, created.id);
  return { leadId: created.id, action: 'created' };
}

async function linkBooking(client, aptId, leadId) {
  const { error } = await client.from('appointments').update({ lead_id: leadId }).eq('id', aptId);
  if (error) console.error('bookingLead link:', error);
}
