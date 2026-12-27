/**
 * notify-price-alerts
 *
 * Runs on a schedule (every 3 hours via pg_cron, job notify-price-alerts).
 * On/off: the job itself, switched from console > Marketplace > Buyers.
 * For each active price_alert, finds cars that went public since the
 * alert was last notified, checks the filter match, and sends one
 * digest email per user via Resend.
 *
 * Secrets needed (set via `supabase secrets set`):
 *   RESEND_API_KEY   — your Resend API key
 *
 * NOTE: this function existed on Supabase for months without ever being
 * committed to the repo (see CLAUDE.md "Edge functions" section). This is
 * the first repo copy — it carries a fix for a real bug (below), not a
 * blind copy-down of the deployed version. Diff against
 * `mcp__Supabase__get_edge_function` before touching it again.
 *
 * BUG FIXED 2026-08-24: matchesAlert() never checked `alert.keyword`. Every
 * alert saved with ONLY a keyword (e.g. "Honda Civic", "Ferrari") — which is
 * every alert saved from the showroom search box — had brand/model/variant/
 * etc all null, so it matched every single new listing regardless of make.
 * All 4 live alerts were digest-spamming their owner on every new listing of
 * any car, every 30 minutes. matchesKeyword() below replicates the same
 * tokenized AND-match CarListingPage.jsx uses for its search box (each
 * whitespace-split token must appear in brand/model/variant), scoped to the
 * columns this function already selects.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
// Fixed, not the SITE_URL secret: every link in this email must say drevo.my.
const SITE_URL       = 'https://drevo.my';
const SUPABASE_URL   = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY    = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

// Service-role client bypasses RLS so we can read all active alerts + listings
const db = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

// 3 hours plus 5 minutes of overlap for a late run.
const WINDOW_MS = 185 * 60 * 1000;

// ── Helpers ──────────────────────────────────────────────────────────────────

// Typed text (a car's name, a saved search) going into the email as text.
const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function fmt(n: number) {
  return 'RM ' + n.toLocaleString('en-MY');
}

// Same shape as the showroom search box (CarListingPage.jsx): every
// whitespace-split token must appear in brand, model or variant. Options/
// features/specs aren't selected here, so this is scoped to car identity —
// good enough for "which car is this alert about", which is all a keyword
// alert (no brand/model/variant fields set) is really asking.
function matchesKeyword(car: Record<string, unknown>, keyword: unknown): boolean {
  const kw = String(keyword || '').trim();
  if (!kw) return true;
  const tokens = kw.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  const hay = [car.brand, car.model, car.variant].filter(Boolean).join(' ').toLowerCase();
  return tokens.every((t) => hay.includes(t));
}

function matchesAlert(car: Record<string, unknown>, alert: Record<string, unknown>): boolean {
  if (!matchesKeyword(car, alert.keyword)) return false;
  if (alert.brand     && (car.brand as string)?.toLowerCase()     !== (alert.brand as string)?.toLowerCase())     return false;
  if (alert.model     && (car.model as string)?.toLowerCase()     !== (alert.model as string)?.toLowerCase())     return false;
  if (alert.variant   && !(car.variant as string)?.toLowerCase().includes((alert.variant as string)?.toLowerCase())) return false;
  if (alert.body_type && (car.body_type as string)?.toLowerCase() !== (alert.body_type as string)?.toLowerCase()) return false;
  if (alert.state     && (car.state as string)?.toLowerCase()     !== (alert.state as string)?.toLowerCase())     return false;
  if (alert.condition && (car.condition as string)?.toLowerCase() !== (alert.condition as string)?.toLowerCase()) return false;
  // A hidden or missing price cannot be shown to be under the buyer's limit.
  if (alert.max_price && (!car.selling_price || Number(car.selling_price) > Number(alert.max_price))) return false;
  if (alert.min_year  && Number(car.year) < Number(alert.min_year))           return false;
  if (alert.max_year  && Number(car.year) > Number(alert.max_year))           return false;
  return true;
}

function buildEmailHtml(cars: Record<string, unknown>[], alert: Record<string, unknown>): string {
  const filterDesc = [
    alert.keyword ? `"${alert.keyword}"` : null,
    alert.brand,
    alert.model,
    alert.variant,
    alert.body_type,
    alert.state,
    alert.condition,
    alert.max_price ? `≤ ${fmt(Number(alert.max_price))}` : null,
    alert.min_year  ? `From ${alert.min_year}` : null,
  ].filter(Boolean).join(' · ') || 'All cars';

  const showroomUrl = (() => {
    const p = new URLSearchParams();
    if (alert.keyword)   p.set('q',         alert.keyword as string);
    if (alert.brand)     p.set('brand',     alert.brand as string);
    if (alert.model)     p.set('model',     alert.model as string);
    if (alert.variant)   p.set('variant',   alert.variant as string);
    if (alert.body_type) p.set('body_type', alert.body_type as string);
    if (alert.state)     p.set('state',     alert.state as string);
    if (alert.condition) p.set('condition', alert.condition as string);
    if (alert.max_price) p.set('max_price', String(alert.max_price));
    if (alert.min_year)  p.set('year_from', String(alert.min_year));
    if (alert.max_year)  p.set('year_to',   String(alert.max_year));
    return `${SITE_URL}/showroom?${p.toString()}`;
  })();

  // One-tap opt-out, no sign-in (price_alert_unsubscribe, migration 20261011a).
  // "Manage your alerts" used to point at /showroom, where alerts cannot be
  // managed at all. Until the token column exists the link is just left out.
  const unsubUrl = alert.unsubscribe_token
    ? `${SITE_URL}/unsubscribe?kind=alerts&t=${encodeURIComponent(String(alert.unsubscribe_token))}`
    : null;

  const carRows = cars.map(c => {
    const name  = esc([c.year, c.brand, c.model, c.variant].filter(Boolean).join(' '));
    const price = c.selling_price ? fmt(Number(c.selling_price)) : 'P.O.R';
    const slug  = c.slug || c.id;
    const link  = `${SITE_URL}/showroom/${slug}`;
    const img   = Array.isArray(c.images) && c.images[0] ? c.images[0] : null;
    return `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #f3f4f6;">
          ${img ? `<img src="${esc(img)}" alt="${name}" width="80" height="60" style="object-fit:cover;border-radius:6px;float:left;margin-right:14px;"/>` : ''}
          <div>
            <a href="${link}" style="font-size:14px;font-weight:700;color:#111827;text-decoration:none;">${name}</a><br/>
            <span style="font-size:13px;color:#dc2626;font-weight:700;">${price}</span>
            ${c.mileage ? `<span style="font-size:12px;color:#6b7280;margin-left:8px;">${Number(c.mileage).toLocaleString('en-MY')} km</span>` : ''}
            ${c.state   ? `<span style="font-size:12px;color:#6b7280;margin-left:8px;">${esc(c.state)}</span>` : ''}
          </div>
        </td>
      </tr>`;
  }).join('');

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="font-family:'Outfit',Arial,sans-serif;background:#f9fafb;margin:0;padding:32px 16px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
    <div style="background:#111827;padding:20px 24px;">
      <span style="color:#dc2626;font-size:20px;font-weight:800;letter-spacing:-0.03em;">Drevo</span>
      <span style="color:#6b7280;font-size:13px;margin-left:8px;">Price Alert</span>
    </div>
    <div style="padding:24px;">
      <h2 style="font-size:16px;font-weight:700;color:#111827;margin:0 0 4px;">
        ${cars.length} new listing${cars.length > 1 ? 's match' : ' matches'} your search
      </h2>
      <p style="font-size:13px;color:#6b7280;margin:0 0 20px;">
        Filter: <strong>${esc(filterDesc)}</strong>
      </p>
      <table style="width:100%;border-collapse:collapse;">${carRows}</table>
      <div style="margin-top:24px;text-align:center;">
        <a href="${esc(showroomUrl)}" style="display:inline-block;background:#dc2626;color:#fff;padding:12px 28px;border-radius:8px;font-weight:700;font-size:14px;text-decoration:none;">
          View all matching cars →
        </a>
      </div>
    </div>
    <div style="padding:16px 24px;border-top:1px solid #f3f4f6;text-align:center;">
      <p style="font-size:11px;color:#9ca3af;margin:0;">
        You're receiving this because you saved a search on Drevo.<br/>
        <a href="${SITE_URL}/account" style="color:#9ca3af;">Manage your alerts</a>${unsubUrl ? ` &middot; <a href="${unsubUrl}" style="color:#9ca3af;">Unsubscribe</a>` : ''}
      </p>
    </div>
  </div>
</body>
</html>`;
}

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Drevo Alerts <alerts@drevo.my>',
      to,
      subject,
      html,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend error ${res.status}: ${body}`);
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  // MANDATORY cron check. This used `if (CRON_SECRET)`, and that secret is not
  // set on this project, so anyone could trigger alert emails on demand. Only
  // the pg_cron job (jobid 3) holds the key; cron_key_matches answers yes/no.
  const bearer = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  let authorised = false;
  if (bearer) {
    const { data } = await db.rpc('cron_key_matches', { p_key: bearer });
    authorised = data === true;
  }
  if (!authorised) return new Response('Unauthorized', { status: 401 });

  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: 'RESEND_API_KEY not set' }), { status: 200 });
  }

  try {
    // 1. Fetch all active alerts
    const { data: alerts, error: alertErr } = await db
      .from('price_alerts')
      .select('*')
      .eq('is_active', true);

    if (alertErr) throw alertErr;
    if (!alerts?.length) return new Response(JSON.stringify({ sent: 0, reason: 'no_active_alerts' }), { status: 200 });

    // 2. Cars that went public since the run before this one. The job runs every 3 HOURS; change
    //    WINDOW_MS together with the job's schedule. A seller's car waits for approval first, so
    //    "went public" is reviewed_at when that is later than created_at.
    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    const { data: recent, error: carErr } = await db
      .from('car_listings')
      .select('id,created_at,reviewed_at,new_car_model_id,new_car_unit')
      .eq('status', 'available')
      .or(`created_at.gte.${since},reviewed_at.gte.${since}`);

    if (carErr) throw carErr;

    // New car model cards are a catalogue, not a car for sale.
    const listedAt = new Map<string, number>(
      (recent ?? [])
        .filter((c) => !(c.new_car_model_id && !c.new_car_unit))
        .map((c) => [c.id, Math.max(Date.parse(c.created_at), c.reviewed_at ? Date.parse(c.reviewed_at) : 0)]),
    );
    if (!listedAt.size) return new Response(JSON.stringify({ sent: 0, reason: 'no_new_listings' }), { status: 200 });

    // The car details come from the public view: what buyers can see, hidden prices left out.
    const { data: newCars, error: viewErr } = await db
      .from('public_car_listings')
      .select('id,slug,brand,model,variant,year,selling_price,mileage,state,condition,body_type,images')
      .in('id', [...listedAt.keys()]);

    if (viewErr) throw viewErr;
    if (!newCars?.length) return new Response(JSON.stringify({ sent: 0, reason: 'no_new_listings' }), { status: 200 });

    // 3. Group alerts by user email to send one digest per user
    const emailBuckets = new Map<string, { alert: Record<string, unknown>; matches: Record<string, unknown>[] }[]>();

    for (const alert of alerts) {
      // Only cars newer than this alert's last email, so the overlap never sends a car twice.
      const seenUntil = alert.last_notified_at ? new Date(alert.last_notified_at).getTime() : 0;
      const matches = newCars.filter(car => listedAt.get(car.id)! > seenUntil && matchesAlert(car, alert));
      if (!matches.length) continue;

      const bucket = emailBuckets.get(alert.email) ?? [];
      bucket.push({ alert, matches });
      emailBuckets.set(alert.email, bucket);
    }

    // 4. Send one email per user, update last_notified_at
    let sent = 0;
    const updateIds: string[] = [];

    for (const [email, buckets] of emailBuckets) {
      const allMatches = [...new Map(buckets.flatMap(b => b.matches).map(c => [c.id, c])).values()];
      const subject = `${allMatches.length} new car${allMatches.length > 1 ? 's match' : ' matches'} your Drevo alert`;
      const primaryAlert = buckets[0].alert;

      try {
        await sendEmail(email, subject, buildEmailHtml(allMatches, primaryAlert));
        sent++;
        updateIds.push(...buckets.map(b => b.alert.id as string));
      } catch (e) {
        // Alert ids, never the address: logs are not a place for buyers' emails (PDPA).
        console.error(`Failed to send alert(s) ${buckets.map(b => b.alert.id).join(',')}:`, e);
      }
    }

    // 5. Bulk-update last_notified_at for all alerted IDs
    if (updateIds.length) {
      await db
        .from('price_alerts')
        .update({ last_notified_at: new Date().toISOString() })
        .in('id', updateIds);
    }

    return new Response(JSON.stringify({ sent, newCars: newCars.length, alerts: alerts.length }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (err) {
    console.error('notify-price-alerts error:', err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
