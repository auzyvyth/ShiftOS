import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Zernio webhook (SELLER-SOCIAL step 2, 2026-12-22): tells a seller at once when the login of one
// of their own connected accounts drops, so they can tap "Sambung semula".
//
// Called by: Zernio, for the events account.disconnected (and webhook.test), from the webhook
// endpoint the owner registers in Zernio (Settings > Webhooks) pointing at
//   https://<project>.supabase.co/functions/v1/zernio-webhook
// with a signing secret that is ALSO saved as the edge secret ZERNIO_WEBHOOK_SECRET.
// Deploy with --no-verify-jwt (Zernio sends no Supabase login); the signature is the check.
// Writes: public.salesman_notifications (its trigger sends the push), at most one alert a day per
// seller. Reads: nothing else. The seller is found from the event's profile externalId (we set it
// to the seller's user id when their Zernio profile was made, _shared/zernio.ts sellerProfile) and
// must be an existing profile row. Drevo's own profile has no externalId, so its events do nothing.
// The 15-minute sweep (zernio-seller/sweep.ts) also catches a dropped login when a car is queued;
// this is the faster path.

const enc = new TextEncoder();

async function hmacHex(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(body)));
  return Array.from(sig).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Constant-time compare of two hex strings.
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

serve(async (req) => {
  if (req.method !== "POST") return new Response("method_not_allowed", { status: 405 });
  const secret = (Deno.env.get("ZERNIO_WEBHOOK_SECRET") || "").trim();
  if (!secret) return new Response("not_configured", { status: 503 }); // fails closed
  const raw = await req.text();
  const got = String(req.headers.get("X-Zernio-Signature") || req.headers.get("X-Late-Signature") || "").trim().toLowerCase().replace(/^sha256=/, "");
  if (!got || !same(got, await hmacHex(secret, raw))) return new Response("bad_signature", { status: 401 });

  let ev: any = {};
  try { ev = JSON.parse(raw); } catch { return new Response("bad_json", { status: 400 }); }
  const type = String(req.headers.get("X-Zernio-Event") || ev?.event || ev?.type || "");
  if (type !== "account.disconnected") return new Response("ok", { status: 200 });
  // The seller removed it themselves (Putuskan in Settings): no alert.
  if (String(ev?.disconnectionType || ev?.account?.disconnectionType || "") === "intentional") return new Response("ok", { status: 200 });

  const sellerId = String((Array.isArray(ev?.profiles) ? ev.profiles[0]?.externalId : "") || "");
  if (!UUID.test(sellerId)) return new Response("ok", { status: 200 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: me } = await admin.from("profiles").select("id").eq("id", sellerId).maybeSingle();
  if (!me) return new Response("ok", { status: 200 });
  const since = new Date(Date.now() - 86400000).toISOString();
  const { data: recent } = await admin.from("salesman_notifications").select("id")
    .eq("salesman_id", sellerId).eq("type", "social_reconnect").gte("created_at", since).limit(1);
  if (!recent?.length) {
    await admin.from("salesman_notifications").insert({
      salesman_id: sellerId, type: "social_reconnect", title: "Sambung semula media sosial",
      body: "Log masuk akaun media sosial telah terputus. Buka Tetapan > Media sosial dan ketik Sambung semula.",
    });
  }
  return new Response("ok", { status: 200 });
});
