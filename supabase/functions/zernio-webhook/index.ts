import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { zernio, ownerTag, platformsOf } from "../_shared/zernio.ts";
import { alertPostFailed, postOutcome, outcomeError } from "../_shared/postFailures.js";
import { INBOX_EVENTS, readInboxEvent, safeLink } from "../_shared/socialInbox.js";
import { carFromText } from "../_shared/carFromText.js";
import { sellerAccess } from "../zernio-seller/context.ts";

// Zernio webhook: the one door for everything Zernio tells us about a seller's own accounts.
//   1. account.disconnected (SELLER-SOCIAL step 2, 2026-12-22): alert the seller to tap
//      "Sambung semula" (at most one a day).
//   2. comment.received / message.received / message.sent (SOCIAL-INBOX, 2026-12-23, "Inbox to
//      Leads"): a comment or DM with a buying word becomes a lead; the seller's own reply marks it
//      contacted. A DM without one only counts when its sender is already a lead (OMNICHAT).
//      The seller answers in Instagram / Facebook, or inside Drevo (zernio-seller/inbox.ts).
//   3. post.failed / post.partial (POST-ALERT, 2026-12-30): a network refused a seller's post,
//      perhaps after Zernio had already answered (TikTok does). The seller is alerted once
//      (_shared/postFailures.js) and the queue row, if the post came from the queue, turns 'failed'.
//
// Called by: Zernio, from the webhook endpoint the owner registers in Zernio (Settings > Webhooks)
// pointing at  https://<project>.supabase.co/functions/v1/zernio-webhook  with a signing secret
// that is ALSO saved as the edge secret ZERNIO_WEBHOOK_SECRET. Tick all six events above.
// Deploy with --no-verify-jwt (Zernio sends no Supabase login); the signature is the check.
//
// Writes: public.salesman_notifications (reconnect; its trigger sends the push), and through
// social_lead_ingest() / social_lead_replied() (migration 20261231a) and social_lead_followup()
// (20270101a): leads, social_leads; and seller_social_queue (status, error) for a failed post.
// The seller is found from the event's profile externalId (we set it to the seller's user id when
// their Zernio profile was made, _shared/zernio.ts sellerProfile). Drevo's own profile has no
// externalId, so its events do nothing.
// A new lead is saved only if ALL hold: a buying word (_shared/socialInbox.js, checked first),
// the seller may use Pro (zernio-seller/context.ts sellerAccess), and their switch is on.
// The lead's car (LEAD-CAR, 2027-01-01): from the Drevo post a comment sits on (carOfPost), else from
// the buyer's words against the seller's own cars for sale (_shared/carFromText.js, reads
// car_listings). Only when exactly one car fits; otherwise blank. Never blocks saving the lead.
// NEVER log a message, a name or a handle here.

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

const reply = (word: string, status = 200) => new Response(word, { status });
const admin_ = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
// The migration has not run yet: answer 200 so Zernio does not retry for two days.
const notThere = (error: any) => ["PGRST202", "PGRST204", "42703", "42P01", "42883"].includes(String(error?.code));

// The car and the post's own address, only for a post Drevo sent for THIS seller (their tag).
// Throws when Zernio does not answer in time: the caller answers 503 and Zernio tries again
// (saving is safe to repeat).
async function carOfPost(admin: any, sellerId: string, postId: string, platform: string) {
  const r = await zernio("GET", `/posts/${postId}`, undefined, 3500);
  if (!r.ok && r.status >= 500) throw new Error("zernio_post_" + r.status);
  const post = r.data?.post;
  const tag = await ownerTag(sellerId, "drevo-seller:");
  if (!r.ok || !post || !Array.isArray(post.tags) || !post.tags.includes(tag)) return { carId: null, link: null };
  const entry = (post.platforms || []).find((p: any) => p.platform === platform);
  const link = safeLink(entry?.platformPostUrl);
  const slug = String(post.metadata?.slug || "");
  if (!slug) return { carId: null, link };
  const { data: car } = await admin.from("car_listings").select("id").eq("slug", slug).eq("dealer_id", sellerId).maybeSingle();
  return { carId: car?.id || null, link };
}

// A private message, or a comment on the seller's own post, names its car only in words.
async function carOfWords(admin: any, sellerId: string, message: string) {
  const { data, error } = await admin.from("car_listings").select("id, brand, model, year, slug")
    .eq("dealer_id", sellerId).in("status", ["available", "reserved"]).limit(500);
  if (error) console.error("social inbox car match failed", error.code);
  return carFromText(message, data || []);
}

async function handleInbox(type: string, ev: any): Promise<Response> {
  const e: any = readInboxEvent(type, ev); // words are checked here, before anything else
  if (!e || !UUID.test(e.sellerId)) return reply("ok");
  const admin = admin_();
  const { data: s, error: sErr } = await admin.from("seller_autopost_settings")
    .select("social_inbox").eq("seller_id", e.sellerId).maybeSingle();
  if (sErr) return notThere(sErr) ? reply("ok") : reply("retry", 500);
  if (!s?.social_inbox) return reply("ok");
  const { data: me } = await admin.from("profiles").select("role").eq("id", e.sellerId).maybeSingle();
  if (!(await sellerAccess(admin, me, e.sellerId)).allowed) return reply("ok");

  if (e.action === "replied") {
    const { error } = await admin.rpc("social_lead_replied", {
      p_seller: e.sellerId, p_platform: e.platform, p_person: e.person || null,
      p_conversation: e.conversation_id || null, p_comment: e.comment_id || null,
    });
    if (error && !notThere(error)) return reply("retry", 500);
    return reply("ok");
  }

  if (e.action === "followup") {
    const { error } = await admin.rpc("social_lead_followup", {
      p_seller: e.sellerId, p_platform: e.platform, p_person: e.person,
      p_conversation: e.conversation_id || null, p_account: e.account_id || null,
    });
    if (error && !notThere(error)) return reply("retry", 500);
    return reply("ok");
  }

  let car: { carId: string | null; link: string | null } = { carId: null, link: null };
  if (e.zernioPostId) {
    try { car = await carOfPost(admin, e.sellerId, e.zernioPostId, e.platform); }
    catch { return reply("retry", 503); }
  }
  if (!car.carId) car.carId = await carOfWords(admin, e.sellerId, e.message);
  const { data: state, error } = await admin.rpc("social_lead_ingest", {
    p_seller: e.sellerId,
    p: {
      platform: e.platform, person: e.person, name: e.name, handle: e.handle, kind: e.kind, message: e.message,
      link: safeLink(e.link) || car.link, car_id: car.carId, account_id: e.account_id,
      conversation_id: e.conversation_id || null, comment_id: e.comment_id || null, post_id: e.post_id || null,
    },
  });
  if (error) {
    console.error("social inbox save failed", type, error.code);
    return notThere(error) ? reply("ok") : reply("retry", 500);
  }
  console.log("social inbox", type, e.platform, state);
  return reply("ok");
}

const POST_EVENTS = ["post.failed", "post.partial"];

// The event only says which post. The post itself is read back from Zernio, and it must carry the
// tag of a seller named in the event, so one seller can never raise another's alert.
async function handlePostFailed(ev: any): Promise<Response> {
  const postId = String(ev?.post?.id || ev?.post?._id || "");
  const sellers = (Array.isArray(ev?.profiles) ? ev.profiles : []).map((p: any) => String(p?.externalId || "")).filter((x: string) => UUID.test(x));
  if (!/^[a-f0-9]{24}$/i.test(postId) || !sellers.length) return reply("ok"); // Drevo's own pages
  let r: { ok: boolean; status: number; data: any };
  try { r = await zernio("GET", `/posts/${postId}`, undefined, 3500); }
  catch { return reply("retry", 503); }
  if (!r.ok && r.status >= 500) return reply("retry", 503);
  const post = r.data?.post;
  if (!r.ok || !post || !Array.isArray(post.tags)) return reply("ok");
  let sellerId = "";
  for (const id of sellers) if (post.tags.includes(await ownerTag(id, "drevo-seller:"))) { sellerId = id; break; }
  if (!sellerId) return reply("ok");
  const outcome = postOutcome(platformsOf(post));
  if (!outcome.failed.length) return reply("ok");

  const admin = admin_();
  const slug = String(post.metadata?.slug || "");
  const { data: car } = slug
    ? await admin.from("car_listings").select("id, year, brand, model").eq("slug", slug).maybeSingle()
    : { data: null };
  const { error } = await admin.from("seller_social_queue")
    .update({ status: "failed", error: outcomeError(outcome) }).eq("seller_id", sellerId).eq("zernio_post_id", postId);
  if (error && !notThere(error)) return reply("retry", 500);
  await alertPostFailed(admin, { sellerId, car, outcome });
  console.log("social post failed", outcome.failed.join(","));
  return reply("ok");
}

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
  if (INBOX_EVENTS.includes(type)) return handleInbox(type, ev);
  if (POST_EVENTS.includes(type)) return handlePostFailed(ev);
  if (type !== "account.disconnected") return new Response("ok", { status: 200 });
  // The seller removed it themselves (Putuskan in Settings): no alert.
  if (String(ev?.disconnectionType || ev?.account?.disconnectionType || "") === "intentional") return new Response("ok", { status: 200 });

  const sellerId = String((Array.isArray(ev?.profiles) ? ev.profiles[0]?.externalId : "") || "");
  if (!UUID.test(sellerId)) return new Response("ok", { status: 200 });

  const admin = admin_();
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
