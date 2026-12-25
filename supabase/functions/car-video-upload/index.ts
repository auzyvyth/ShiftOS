// car-video-upload: hands a seller's phone a one-time link to put ONE shrunk car video into
// Cloudflare R2 (CAR-VIDEO, 2026-12-25). The video itself never passes through this function,
// Supabase Storage or Vercel: the phone PUTs it straight to R2, and the app saves the public
// address in car_listings.video_url (supabase/functions/_shared/carVideo.js says why no new column).
//
// Called by: src/lib/carVideo/videoStorage.js (CarForm's "Upload video", src/components/carVideo/).
// Reads: profiles (the caller's role). Writes: nothing in the database.
// Secrets (Supabase > Edge Functions > Secrets), names only:
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, CAR_VIDEO_PUBLIC_BASE
//   (CAR_VIDEO_PUBLIC_BASE = the bucket's public address, e.g. https://video.drevo.my, no slash at the end;
//   zernio-seller reads the same secret to know which videos are ours).
// Until every secret is set it answers 503 { error: "not_configured" } and the app shows a
// preview-only mode (the seller can shrink and watch, nothing is saved). Setup: docs/CAR_VIDEO.md.
//
// Body: { size: bytes of the shrunk file, type: "video/mp4" }
// Answer: { upload_url, public_url, content_type, expires_in }
// The link is signed for that exact Content-Type and Content-Length and lasts 10 minutes, so it
// cannot be reused for a bigger or different file.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { presignUrl, r2Host } from "../_shared/r2Presign.js";
import { videoKey, VIDEO_MAX_BYTES } from "../_shared/carVideo.js";

// Roles that list cars. Buyers and back-office roles never upload a car video.
const LISTERS = ["salesman", "dealer", "owner", "superadmin", "admin", "manager"];
const EXPIRES_S = 600;

function json(data: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders(origin), "Content-Type": "application/json" } });
}

serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "unauthorized" }, 401, origin);
    const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user }, error: authErr } = await anon.auth.getUser(authHeader.replace(/^Bearer\s+/i, ""));
    if (authErr || !user || user.is_anonymous) return json({ error: "unauthorized" }, 401, origin);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: me } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (!me || !LISTERS.includes(String(me.role))) return json({ error: "forbidden" }, 403, origin);

    const cfg = {
      account: Deno.env.get("R2_ACCOUNT_ID") || "",
      key: Deno.env.get("R2_ACCESS_KEY_ID") || "",
      secret: Deno.env.get("R2_SECRET_ACCESS_KEY") || "",
      bucket: Deno.env.get("R2_BUCKET") || "",
      base: (Deno.env.get("CAR_VIDEO_PUBLIC_BASE") || "").replace(/\/+$/, ""),
    };
    if (!cfg.account || !cfg.key || !cfg.secret || !cfg.bucket || !/^https:\/\//.test(cfg.base)) {
      return json({ error: "not_configured" }, 503, origin);
    }

    let body: any = {};
    try { body = await req.json(); } catch { /* empty */ }
    const size = Math.floor(Number(body.size));
    if (!Number.isFinite(size) || size < 1000) return json({ error: "bad_size" }, 400, origin);
    if (size > VIDEO_MAX_BYTES) return json({ error: "too_big", max: VIDEO_MAX_BYTES }, 413, origin);
    // The phone always sends the shrunk MP4; the original-file fallback is an MP4 too.
    if (String(body.type || "") !== "video/mp4") return json({ error: "bad_type" }, 400, origin);

    const key = videoKey(user.id, new Date(), crypto.randomUUID().replace(/-/g, "").slice(0, 10));
    const upload_url = await presignUrl({
      method: "PUT",
      host: r2Host(cfg.account),
      path: `/${cfg.bucket}/${key}`,
      region: "auto",
      accessKeyId: cfg.key,
      secretAccessKey: cfg.secret,
      expires: EXPIRES_S,
      headers: { "content-type": "video/mp4", "content-length": String(size) },
    });
    return json({ upload_url, public_url: `${cfg.base}/${key}`, content_type: "video/mp4", expires_in: EXPIRES_S }, 200, origin);
  } catch (e) {
    console.error("car-video-upload failed", e instanceof Error ? e.message : String(e));
    return json({ error: "server_error" }, 500, origin);
  }
});
