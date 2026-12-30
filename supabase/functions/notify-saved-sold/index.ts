/**
 * notify-saved-sold
 *
 * Emails a buyer once when a car they saved sells, with up to 3 similar cars still for sale
 * and a one-tap stop link (/unsubscribe?kind=saved).
 * Runs hourly (pg_cron job notify-saved-sold). The job starts switched off.
 * Deploy with verify_jwt off: the cron key is checked below.
 *
 * Reads: saved_sold_due() (who to tell), public_car_listings, saved_cars.
 * Writes: saved_sold_notices (so nobody is told twice).
 * Migration 20270115a_saved_sold_alerts.sql. Secret: RESEND_API_KEY.
 * Logs ids, never email addresses.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SITE_URL, buildEmail, pickSimilar } from './email.js';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const db = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  { auth: { persistSession: false } },
);

const CAR_COLS = 'id,slug,brand,model,year,selling_price,mileage,state,body_type,images,status,is_model_card';

type Due = { user_id: string; email: string; unsubscribe_token: string; listing_id: string };

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  // MANDATORY cron check: without it anyone could trigger these emails.
  const bearer = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  let authorised = false;
  if (bearer) {
    const { data } = await db.rpc('cron_key_matches', { p_key: bearer });
    authorised = data === true;
  }
  if (!authorised) return new Response('Unauthorized', { status: 401 });
  // Checked before anything is marked as told.
  if (!RESEND_API_KEY) return reply({ error: 'RESEND_API_KEY not set' });

  const { data: due, error } = await db.rpc('saved_sold_due', { p_limit: 50 });
  if (error) {
    console.error('notify-saved-sold: due failed', error.message);
    return reply({ error: 'due_failed' }, 500);
  }
  if (!due?.length) return reply({ sent: 0 });

  const byBuyer = new Map<string, Due[]>();
  for (const row of due as Due[]) byBuyer.set(row.user_id, [...(byBuyer.get(row.user_id) ?? []), row]);

  const soldIds = [...new Set((due as Due[]).map((r) => r.listing_id))];
  const [soldRes, forSaleRes] = await Promise.all([
    db.from('public_car_listings').select(CAR_COLS).in('id', soldIds),
    db.from('public_car_listings').select(CAR_COLS)
      .in('status', ['available', 'active']).eq('is_model_card', false)
      .order('created_at', { ascending: false }).limit(1000),
  ]);
  if (soldRes.error || forSaleRes.error) {
    console.error('notify-saved-sold: cars failed', soldRes.error?.message ?? forSaleRes.error?.message);
    return reply({ error: 'cars_failed' }, 500);
  }
  const soldById = new Map((soldRes.data ?? []).map((c) => [c.id, c]));

  let sent = 0;
  let failed = 0;
  for (const [userId, rows] of byBuyer) {
    let claimed: string[] = [];
    let delivered = false;
    try {
      // A sold car the public site no longer shows is not mentioned.
      const visible = rows.filter((r) => soldById.has(r.listing_id));
      if (!visible.length) continue;

      // Claim before sending, so two runs at once cannot both send.
      const { data: claim, error: claimErr } = await db.from('saved_sold_notices')
        .upsert(
          visible.map((r) => ({ user_id: userId, listing_id: r.listing_id })),
          { onConflict: 'user_id,listing_id', ignoreDuplicates: true },
        )
        .select('listing_id');
      if (claimErr) throw new Error(claimErr.message);
      claimed = (claim ?? []).map((c) => c.listing_id);
      if (!claimed.length) continue;

      const { data: saved } = await db.from('saved_cars').select('listing_id').eq('user_id', userId);
      const soldCars = claimed.map((id) => soldById.get(id));
      const unsubscribeUrl = `${SITE_URL}/unsubscribe?kind=saved&t=${encodeURIComponent(rows[0].unsubscribe_token)}`;
      const { subject, html } = buildEmail({
        soldCars,
        similar: pickSimilar(soldCars, forSaleRes.data ?? [], (saved ?? []).map((s) => s.listing_id)),
        unsubscribeUrl,
      });

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Drevo Alerts <alerts@drevo.my>',
          to: [rows[0].email],
          subject,
          html,
          headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
        }),
      });
      if (!res.ok) throw new Error(`resend ${res.status}`);
      delivered = true;
      sent++;
      // Stay under Resend's rate limit.
      await new Promise((r) => setTimeout(r, 600));
    } catch (err) {
      failed++;
      console.error('notify-saved-sold: buyer', userId, (err as Error).message);
      // Not sent: give the claim back so the next run tries again.
      if (!delivered && claimed.length) {
        await db.from('saved_sold_notices').delete().eq('user_id', userId).in('listing_id', claimed);
      }
    }
  }

  return reply({ sent, failed });
});
