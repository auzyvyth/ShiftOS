/* eslint-env node */
// Public proxy: records a test-drive appointment + lead row.
// Rate-limited at the edge by middleware.js (3 req/IP/min).
//
// Writes with the SERVER key (SEC-10): migration 20261021a removed the public
// insert on appointments and the public EXECUTE on create_lead_from_booking,
// so this route is the only way a buyer books. The server key skips RLS, so
// the checks that policy made (active seller, car bookable, caps) run here.

import { createClient } from '@supabase/supabase-js';
import { applyCors } from '../lib/cors.js';
import { opsAlert } from '../lib/opsAlert.js';
import { verifyTurnstile, clientIp } from '../lib/turnstile.js';
import { normalizePhone, isValidMyPhone } from '../src/lib/phone.js';

const SUPABASE_URL = 'https://lemdkdizdlcirhbzqlos.supabase.co';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { carId, dealerId, name, phone, state, appointmentDate, bookingType, notes, refSlug, token } =
    req.body || {};

  // Buying-intent qualifier (window-shopper triage). Keep in sync with
  // BUYING_INTENT in CarDetailPage.jsx.
  const INTENT_LABELS = {
    ready: "Ready to buy now",
    two_weeks: "Buying within 2 weeks",
    one_month: "Buying within a month",
    browsing: "Just exploring",
  };
  const intentLabel = INTENT_LABELS[bookingType] || null;

  if (!carId || !dealerId || !name?.trim() || !phone?.trim() || !appointmentDate) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // One Malaysian-number rule for every box and route: src/lib/phone.js.
  const phoneClean = normalizePhone(phone);
  if (!isValidMyPhone(phoneClean)) {
    return res.status(400).json({ error: 'Invalid phone number' });
  }

  const dt = new Date(appointmentDate);
  const todayUTC = new Date();
  todayUTC.setUTCHours(0, 0, 0, 0);
  if (isNaN(dt.getTime()) || dt < todayUTC) {
    return res.status(400).json({ error: 'Invalid appointment date' });
  }

  // Proof-of-human, same check as api/enquiry.js. Open only when TURNSTILE_SECRET is unset.
  const human = await verifyTurnstile(token, clientIp(req));
  if (!human.ok) {
    return res.status(403).json({ error: 'captcha_failed', reason: human.reason });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    console.error('[api/booking] SUPABASE_SERVICE_ROLE_KEY not set');
    return res.status(500).json({ error: 'Booking failed. Please try again.' });
  }
  const supabase = createClient(
    process.env.VITE_SUPABASE_URL || SUPABASE_URL,
    serviceKey,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  // Verify the listing exists and get its real dealer_id from the DB
  // (never trust caller-supplied dealerId — prevents fake bookings on competitor dealers).
  // Read via public_car_listings: the base car_listings table is not anon-readable
  // (public reads go through this view), so anon must look it up here.
  const { data: listing } = await supabase
    .from('public_car_listings')
    .select('dealer_id, assigned_to')
    .eq('id', carId)
    .maybeSingle();

  if (!listing) {
    return res.status(404).json({ error: 'Listing not found' });
  }

  // What the old appointments_public_insert policy checked.
  const [{ data: active }, { data: bookable }, { data: underCap }] = await Promise.all([
    supabase.rpc('is_dealer_active', { p_dealer_id: listing.dealer_id }),
    supabase.rpc('car_listing_bookable', { p_car: carId, p_dealer: listing.dealer_id }),
    supabase.rpc('appointments_public_rate_ok', { p_phone: phoneClean, p_dealer_id: listing.dealer_id }),
  ]);
  if (active !== true || bookable !== true || underCap !== true) {
    return res.status(500).json({ error: 'Booking failed. Please try again.' });
  }

  // Salesman attribution is resolved DB-side, never here. This handler used to
  // run as the anon role, where RLS on profiles returns zero rows — so the old
  // inline `profiles.eq('slug', refSlug)` lookup that used to sit here could
  // never match and silently did nothing. refSlug is forwarded raw instead:
  // create_lead_from_booking hands it to resolve_lead_salesman (the ONE resolver,
  // SECURITY DEFINER so it can actually read profiles), and the appointment row
  // is backfilled by the set_appointment_salesman trigger using the same helper.
  // Never the caller's `assignedTo`: it was trusted here, so a script could
  // file a booking (and its lead) under any salesman id it liked.
  const salesmanId = listing.assigned_to || null;

  const cleanNotes = notes?.trim().substring(0, 500) || null;
  const notesWithIntent = intentLabel
    ? `Intent: ${intentLabel}${cleanNotes ? ` — ${cleanNotes}` : ''}`.substring(0, 560)
    : cleanNotes;

  // Create the pipeline lead FIRST so the appointment can link back to it via
  // lead_id. A linked lead means an aimless (unassigned) booking that lands in
  // the open pool is claimed WHOLE — the lead and its actual viewing slot —
  // when a rep taps claim (claim_lead grabs both). Non-fatal: a lead failure
  // must not block the booking itself. Stage 'viewing_booked' labels it as a
  // buyer who wants to view (not a generic "new" enquiry).
  //
  // Solo-panel gate lives INSIDE create_lead_from_booking, not here: a Lite or
  // Premium booking must land in its Bookings tab as a pending appointment only
  // (lead_id null) and become a pipeline lead only when the salesman confirms it
  // (SalesmanLite/SalesmanPremium.autoUpsertLeadFromAppt). Keep the plan gate
  // in the DB function, where every caller gets it (this handler ran as anon
  // for months, where RLS hid the plan and an inline check silently never
  // fired). The SECURITY DEFINER function reads the owner's plan and RETURNs NULL (no lead) for
  // salesman_lite/salesman_full; every other flow (dealer, linked salesman,
  // open pool) still gets the pre-created lead.
  let leadId = null;
  {
    const { data: leadResult, error: leadErr } = await supabase.rpc('create_lead_from_booking', {
      p_dealer_id: listing.dealer_id,
      p_car_id: carId,
      p_name: name.trim().substring(0, 100),
      p_phone: phoneClean,
      p_state: state || null,
      p_ref_slug: refSlug || null,
      p_notes: notesWithIntent,
      p_assigned_to: salesmanId,
    });
    if (leadErr) {
      console.error('[api/booking] lead:', leadErr.message);
      // The booking still saves; only its pipeline lead is missing. Say so.
      await opsAlert(supabase, 'err:lead_booking',
        `Booking saved WITHOUT a lead\n${leadErr.message}\nDealer ${listing.dealer_id}`);
    } else {
      leadId = leadResult || null;
    }
  }
  // The booking arrives as 'pending' — the seller must approve it before the
  // slot is real. This is the commitment gate: a window-shopper tap no longer
  // silently books a confirmed viewing; the seller confirms genuine buyers.
  const { error: bookErr } = await supabase.from('appointments').insert({
    dealer_id: listing.dealer_id,
    salesman_id: salesmanId,
    lead_id: leadId,
    car_listing_id: carId,
    buyer_name: name.trim().substring(0, 100),
    buyer_phone: phoneClean,
    buyer_state: state || null,
    appointment_date: dt.toISOString(),
    booking_type: 'viewing',
    notes: notesWithIntent,
    status: 'pending',
  });

  if (bookErr) {
    console.error('[api/booking]', bookErr.message);
    return res.status(500).json({ error: 'Booking failed. Please try again.' });
  }

  // NOTE: this used to insert an analytics_events row with event_type 'booking'.
  // That write could never succeed and nothing read it: the analytics_insert_v2
  // RLS policy only accepts a fixed event_type list (which has no 'booking') and
  // requires a browser session_id, which a server handler does not have. The
  // error was never checked, so it failed silently. The record of a completed
  // booking is the appointments row above (read by the dealer Bookings tab);
  // booking INTENT is already tracked client-side as 'booking_click'.

  return res.status(200).json({ success: true });
}
