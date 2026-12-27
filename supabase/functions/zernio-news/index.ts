import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { zernio, ownerAccounts, platformsOf, PUBLIC_PHOTO } from "../_shared/zernio.ts";
import { checkNews, timeProblem, textFor, NEWS_PLATFORMS, ERROR_TEXT } from "../_shared/newsRules.js";

// NEWS-1 (owner, 2026-12-27): news posts written in the console, sent to Drevo's OWN Facebook Page,
// Instagram and Threads. Separate from `zernio-post` (cars) and `zernio-marketing` (Threads messages
// to sellers).
//   - ONLY a superadmin may call it (profiles.role read here with the service role).
//   - Accounts come from ownerAccounts(): Drevo's own Zernio profile(s) only, never a seller's.
//   - Nothing posts on its own: `publish` runs when the owner confirms in the console.
//   - No table: the queue is the posts in Zernio, found again by the tag `news`.
//
// Actions (POST body `{action, ...}`):
//   status                       allowed? which of the three networks are connected
//   publish {platforms[], text, threads_text?, image_url?, at?}   now, or at `at` (ISO)
//   list                         news posts of the last 30 days
//   cancel {post_id}             delete a scheduled or failed post
//   takedown {post_id, platform} Facebook / Threads only (Zernio cannot remove an Instagram post)

const TAG = "news";
const DAYS = 30;
const TZ = "Asia/Kuala_Lumpur";
const TAKEDOWN = ["facebook", "threads"];
const LIVE = ["scheduled", "publishing", "published", "partial", "pending"];

function json(data: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

const isNews = (p: any) => Array.isArray(p?.tags) && p.tags.includes(TAG);
const norm = (s: string) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
const whenOf = (p: any) => p?.scheduledFor || p?.createdAt || null;

function row(post: any) {
  return { post_id: post._id, status: post.status, text: String(post.content || ""), when: whenOf(post), platforms: platformsOf(post) };
}

serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "unauthorized" }, 401, origin);
    const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user }, error: authErr } = await anon.auth.getUser(authHeader.replace("Bearer ", ""));
    if (authErr || !user) return json({ error: "unauthorized" }, 401, origin);

    // Who is this? Read with the service role: a browser can never claim to be a superadmin.
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: me } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
    const allowed = me?.role === "superadmin";

    let body: any = {};
    try { body = await req.json(); } catch { /* empty */ }
    const action = String(body.action || "");

    if (action === "status" && !allowed) return json({ allowed: false }, 200, origin);
    if (!allowed) return json({ error: "forbidden" }, 403, origin);

    // Drevo's own connected accounts (the ids never leave this function).
    const loadAccounts = async () => {
      const out: Record<string, { accountId: string; name: string }> = {};
      for (const a of await ownerAccounts()) {
        if (a.isActive === false || out[a.platform] || !NEWS_PLATFORMS.includes(a.platform)) continue;
        out[a.platform] = { accountId: String(a._id), name: String(a.displayName || a.username || a.platform) };
      }
      return out;
    };

    // One read per network, never "all posts": the car and marketing posts would fill one page.
    const listNews = async () => {
      const pages = await Promise.all(NEWS_PLATFORMS.map((pf) =>
        zernio("GET", `/posts?limit=100&platform=${pf}&fields=content,platforms,status,tags,scheduledFor,createdAt`)));
      const bad = pages.find((p) => !p.ok);
      if (bad) throw new Error("zernio_posts_" + bad.status);
      const byId = new Map<string, any>();
      for (const page of pages) for (const post of page.data?.posts || []) byId.set(String(post._id), post);
      const since = Date.now() - DAYS * 86400000;
      return [...byId.values()]
        .filter((p: any) => isNews(p) && new Date(whenOf(p) || 0).getTime() >= since)
        .sort((a: any, b: any) => String(whenOf(b)).localeCompare(String(whenOf(a))));
    };
    const getNews = async (id: string) => {
      if (!/^[a-f0-9]{24}$/i.test(id)) return null;
      const r = await zernio("GET", `/posts/${id}`);
      const post = r.data?.post;
      return r.ok && post && isNews(post) ? post : null;
    };

    if (action === "status") {
      const acc = await loadAccounts();
      return json({
        allowed: true,
        accounts: NEWS_PLATFORMS.filter((p) => acc[p]).map((p) => ({ platform: p, name: acc[p].name })),
      }, 200, origin);
    }

    if (action === "list") return json({ ok: true, posts: (await listNews()).slice(0, 30).map(row) }, 200, origin);

    if (action === "publish") {
      const platforms: string[] = Array.isArray(body.platforms) ? body.platforms.map(String) : [];
      const words = { text: String(body.text || ""), threadsText: String(body.threads_text || "") };
      const image = body.image_url ? String(body.image_url) : null;
      // Only a photo from our own public bucket: never an address the browser made up.
      if (image && !PUBLIC_PHOTO.test(image)) return json({ error: "bad_photo" }, 400, origin);
      const v = checkNews({ ...words, platforms, hasPhoto: !!image });
      if (!v.ok) return json({ error: "text_rejected", errors: v.errors, message: v.errors.map((e: string) => (ERROR_TEXT as any)[e] || e).join(" ") }, 422, origin);
      const at = body.at ? String(body.at) : null;
      if (at) {
        const slot = timeProblem(at);
        if (slot) return json({ error: "text_rejected", errors: [slot], message: (ERROR_TEXT as any)[slot] }, 422, origin);
      }

      const acc = await loadAccounts();
      const missing = platforms.find((p) => !acc[p]);
      if (missing) return json({ error: "not_connected", platform: missing }, 409, origin);

      // The same words to the same network within a day are refused (a double press).
      const dayAgo = Date.now() - 86400000;
      const twice = (await listNews()).find((p: any) =>
        new Date(whenOf(p) || 0).getTime() >= dayAgo &&
        (p.platforms || []).some((x: any) => platforms.includes(x.platform) && LIVE.includes(String(x.status || p.status).toLowerCase())) &&
        norm(p.content) === norm(words.text));
      if (twice) return json({ error: "already_posted" }, 409, origin);

      const main = words.text.trim();
      const payload: Record<string, unknown> = {
        content: main,
        timezone: TZ,
        tags: [TAG],
        platforms: platforms.map((p) => {
          const own = textFor(p, words);
          return { platform: p, accountId: acc[p].accountId, ...(own !== main ? { customContent: own } : {}) };
        }),
        ...(image ? { mediaItems: [{ type: "image", url: image }] } : {}),
        ...(at ? { scheduledFor: at } : { publishNow: true }),
      };

      // Zernio holds the call open until every network has published. A timeout does NOT mean
      // "not posted", so look for the post before saying anything.
      let r: { ok: boolean; status: number; data: any };
      try {
        r = await zernio("POST", "/posts", payload, 70000);
      } catch (e) {
        const name = e instanceof Error ? e.name : "";
        if (name !== "TimeoutError" && name !== "AbortError") throw e;
        const found = (await listNews()).find((p: any) => norm(p.content) === norm(main) && new Date(p.createdAt || 0).getTime() >= Date.now() - 5 * 60000);
        if (!found) return json({ error: "publish_unconfirmed" }, 504, origin);
        return json({ ok: true, ...row(found) }, 200, origin);
      }
      if (!r.ok) {
        console.error("zernio news failed", r.status, JSON.stringify(r.data).slice(0, 300));
        return json({ error: "zernio_failed", status: r.status, message: String(r.data?.error || r.data?.message || "").slice(0, 200) }, 502, origin);
      }
      return json({ ok: true, ...row(r.data?.post || {}) }, 200, origin);
    }

    if (action === "cancel") {
      const post = await getNews(String(body.post_id || ""));
      if (!post) return json({ error: "post_not_found" }, 404, origin);
      if (!["draft", "scheduled", "failed"].includes(String(post.status))) return json({ error: "already_published" }, 409, origin);
      const r = await zernio("DELETE", `/posts/${post._id}`);
      if (!r.ok) return json({ error: "zernio_failed", status: r.status }, 502, origin);
      return json({ ok: true }, 200, origin);
    }

    if (action === "takedown") {
      const platform = String(body.platform || "");
      if (!TAKEDOWN.includes(platform)) return json({ error: "cannot_take_down", platform }, 400, origin);
      const post = await getNews(String(body.post_id || ""));
      if (!post) return json({ error: "post_not_found" }, 404, origin);
      const entry = (post.platforms || []).find((p: any) => p.platform === platform);
      if (!entry || String(entry.status).toLowerCase() !== "published") return json({ error: "not_published", platform }, 409, origin);
      const acc = await loadAccounts();
      if (!acc[platform]) return json({ error: "not_connected", platform }, 409, origin);
      const r = await zernio("POST", `/posts/${post._id}/unpublish`, { platform, accountId: acc[platform].accountId });
      if (!r.ok) return json({ error: "zernio_failed", status: r.status, message: String(r.data?.error || r.data?.message || "").slice(0, 200) }, 502, origin);
      return json({ ok: true }, 200, origin);
    }

    return json({ error: "unknown_action" }, 400, origin);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("zernio-news error", msg);
    return json({ error: msg === "zernio_key_missing" ? "not_configured" : "server_error" }, 500, origin);
  }
});
