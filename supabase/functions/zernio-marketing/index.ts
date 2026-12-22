import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { ownerAccounts } from "../_shared/zernio.ts";
import {
  checkPost, firstComment, dailyCap, slotProblem, ERROR_TEXT,
  LANES, MAX_BATCH, THREADS_MAX,
} from "../_shared/marketingRules.js";

// MARKETING-1 (owner, 2026-12-05): Drevo's OWN Threads account, talking to sellers (brand sales
// advisors + recon sellers). Separate from `zernio-post` on purpose: that one posts CARS to the
// Facebook Page + TikTok on the owner's press; this one posts MESSAGES about the product to
// Threads and never touches a car, a seller or a buyer row.
//   - ONLY a superadmin may call it (profiles.role read here with the service role).
//   - A post is a Zernio DRAFT until the owner approves it. Only `approve` schedules, and it
//     re-checks the rules, the day's cap (ramp: 3, 5, 7, then 10 a day) and the gap between posts.
//   - The text rules live in `_shared/marketingRules.js` (npm run test:marketing). Zernio checks
//     nothing itself (501 Threads characters went through when tested), so that file is the guard.
//   - Links go only in the automatic first comment, built here from an allowed path with
//     ?src=threads&c=<lane>, never typed in a post.
//   - No table: the queue is the posts in Zernio, found again by the tag `mk` (+ `mk-<lane>`).
//   - Zernio cannot edit a PUBLISHED post: a mistake is taken down (`takedown`) and reposted.
//
// Actions (POST body `{action, ...}`):
//   status                          allowed? the Threads account's name, today's cap
//   draft {items:[{lane,text,cta?,path?,at}]}   save drafts (max 30), nothing is scheduled
//   update {post_id,text?,cta?,path?,at?,lane?} edit a DRAFT
//   approve {post_ids[]}            schedule drafts at their `at` time (all-or-per-post report)
//   cancel {post_id}                delete a draft / scheduled / failed post
//   takedown {post_id}              remove a PUBLISHED post from Threads
//   check {post_id}                 status + link
//   list                            the last 30 days of our Threads posts (max 100)

const ZERNIO = "https://zernio.com/api/v1";
const TAG = "mk";
const DAYS = 30;
const TZ = "Asia/Kuala_Lumpur";
const ACTIVE = ["scheduled", "publishing", "published", "partial", "pending", "pending_approval"];

function json(data: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

async function zernio(method: string, path: string, body?: unknown, timeoutMs = 25000) {
  const key = Deno.env.get("ZERNIO_API_KEY");
  if (!key) throw new Error("zernio_key_missing");
  const res = await fetch(ZERNIO + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { /* not json */ }
  return { ok: res.ok, status: res.status, data };
}

const laneOf = (post: any) => (post?.metadata?.lane && LANES.includes(post.metadata.lane)) ? post.metadata.lane : null;
const isMk = (post: any) => Array.isArray(post?.tags) && post.tags.includes(TAG);

function row(post: any) {
  const entry = (post.platforms || []).find((p: any) => p.platform === "threads") || {};
  return {
    post_id: post._id,
    status: post.status,
    lane: laneOf(post),
    text: String(post.content || ""),
    cta: post?.metadata?.cta ?? null,
    path: post?.metadata?.path ?? null,
    at: post?.metadata?.at || post.scheduledFor || null,
    when: post.scheduledFor || post?.metadata?.at || post.createdAt || null,
    url: entry.platformPostUrl || entry.postUrl || entry.url || null,
    error: entry.errorMessage || entry.error || null,
  };
}

const norm = (s: string) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();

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

    // The connected Threads account (id never leaves this function).
    const loadAccount = async () => {
      // Drevo's OWN profile only (SELLER-SOCIAL): a seller's Threads must never be picked here.
      const a = (await ownerAccounts()).find((x: any) => x.platform === "threads" && x.isActive !== false);
      return a ? { accountId: String(a._id), name: String(a.displayName || a.username || "threads") } : null;
    };

    // Our Threads posts of the last 30 days (platform filter keeps Facebook/TikTok car posts out).
    const listMk = async () => {
      const r = await zernio("GET", `/posts?limit=100&platform=threads&fields=content,platforms,status,tags,scheduledFor,createdAt,metadata`);
      if (!r.ok) throw new Error("zernio_posts_" + r.status);
      const since = Date.now() - DAYS * 86400000;
      return (r.data?.posts || [])
        .filter((p: any) => isMk(p) && new Date(p.scheduledFor || p.metadata?.at || p.createdAt || 0).getTime() >= since)
        .sort((a: any, b: any) => String(b.scheduledFor || b.createdAt).localeCompare(String(a.scheduledFor || a.createdAt)));
    };
    const getMk = async (id: string) => {
      if (!/^[a-f0-9]{24}$/i.test(id)) return null;
      const r = await zernio("GET", `/posts/${id}`);
      const post = r.data?.post;
      return r.ok && post && isMk(post) ? post : null;
    };

    // Ramp: weeks since our first non-draft Threads post decide today's cap.
    const capNow = (posts: any[]) => {
      const live = posts.filter((p) => ACTIVE.includes(String(p.status)));
      const first = live.map((p) => new Date(p.createdAt || p.scheduledFor || 0).getTime()).filter((n) => n > 0).sort((a, b) => a - b)[0];
      const weeks = first ? Math.floor((Date.now() - first) / (7 * 86400000)) : 0;
      return { cap: dailyCap(weeks), weeks };
    };

    const meta = (it: any) => ({ lane: it.lane, at: it.at, cta: it.cta || null, path: it.path || null });
    const platformEntry = (accountId: string, it: any) => {
      const fc = firstComment({ lane: it.lane, cta: it.cta, path: it.path });
      return { platform: "threads", accountId, platformSpecificData: fc ? { firstComment: fc } : {} };
    };
    const problems = (it: any) => {
      const v = checkPost(it);
      return v.ok ? null : { errors: v.errors, message: v.errors.map((e: string) => (ERROR_TEXT as any)[e] || e).join(" ") };
    };

    if (action === "status") {
      const acc = await loadAccount();
      const posts = await listMk();
      const { cap, weeks } = capNow(posts);
      return json({ allowed: true, account: acc ? { name: acc.name } : null, cap_per_day: cap, week: weeks + 1, max_chars: THREADS_MAX }, 200, origin);
    }

    if (action === "list") {
      const posts = await listMk();
      const { cap, weeks } = capNow(posts);
      return json({ ok: true, posts: posts.map(row), cap_per_day: cap, week: weeks + 1 }, 200, origin);
    }

    if (action === "draft") {
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length || items.length > MAX_BATCH) return json({ error: "bad_items", max: MAX_BATCH }, 400, origin);
      const acc = await loadAccount();
      if (!acc) return json({ error: "not_connected", platform: "threads" }, 409, origin);
      const existing = await listMk();
      const seen = new Set(existing.map((p: any) => norm(p.content)));
      const results: any[] = [];
      for (const raw of items) {
        const it = { lane: String(raw?.lane || ""), text: String(raw?.text || ""), cta: raw?.cta ? String(raw.cta) : null, path: raw?.path ? String(raw.path) : null, at: String(raw?.at || "") };
        const bad = problems(it);
        if (bad) { results.push({ ok: false, ...bad }); continue; }
        if (!Number.isFinite(new Date(it.at).getTime())) { results.push({ ok: false, errors: ["bad_time"], message: "Give the post a time." }); continue; }
        if (seen.has(norm(it.text))) { results.push({ ok: false, errors: ["duplicate"], message: "Same text as a post already queued or posted." }); continue; }
        seen.add(norm(it.text));
        const r = await zernio("POST", "/posts", {
          content: it.text,
          timezone: TZ,
          tags: [TAG, `${TAG}-${it.lane}`],
          metadata: meta(it),
          platforms: [platformEntry(acc.accountId, it)],
          isDraft: true,
        });
        if (!r.ok) { console.error("zernio draft failed", r.status, JSON.stringify(r.data).slice(0, 300)); results.push({ ok: false, errors: ["zernio_failed"], message: String(r.data?.error || r.data?.message || "").slice(0, 160) }); continue; }
        results.push({ ok: true, post_id: r.data?.post?._id, lane: it.lane, at: it.at });
      }
      return json({ ok: true, results }, 200, origin);
    }

    if (action === "update") {
      const post = await getMk(String(body.post_id || ""));
      if (!post) return json({ error: "post_not_found" }, 404, origin);
      if (post.status !== "draft") return json({ error: "not_a_draft" }, 409, origin);
      const acc = await loadAccount();
      if (!acc) return json({ error: "not_connected", platform: "threads" }, 409, origin);
      const cur = row(post);
      const it = {
        lane: String(body.lane ?? cur.lane ?? ""),
        text: String(body.text ?? cur.text),
        cta: body.cta !== undefined ? (body.cta ? String(body.cta) : null) : cur.cta,
        path: body.path !== undefined ? (body.path ? String(body.path) : null) : cur.path,
        at: String(body.at ?? cur.at ?? ""),
      };
      const bad = problems(it);
      if (bad) return json({ error: "text_rejected", ...bad }, 422, origin);
      const r = await zernio("PUT", `/posts/${post._id}`, {
        content: it.text,
        tags: [TAG, `${TAG}-${it.lane}`],
        metadata: meta(it),
        platforms: [platformEntry(acc.accountId, it)],
      });
      if (!r.ok) return json({ error: "zernio_failed", status: r.status }, 502, origin);
      return json({ ok: true }, 200, origin);
    }

    if (action === "approve") {
      const ids: string[] = Array.isArray(body.post_ids) ? body.post_ids.map(String).slice(0, MAX_BATCH) : [];
      if (!ids.length) return json({ error: "bad_items" }, 400, origin);
      const acc = await loadAccount();
      if (!acc) return json({ error: "not_connected", platform: "threads" }, 409, origin);
      const all = await listMk();
      const { cap } = capNow(all);
      // Times already taken (scheduled or posted), so the day's cap and the gap hold across batches.
      const taken = new Map<string, string>();
      for (const p of all) if (ACTIVE.includes(String(p.status))) taken.set(String(p._id), String(p.scheduledFor || p.metadata?.at || p.createdAt));
      const loaded = [];
      for (const id of ids) loaded.push({ id, post: await getMk(id) });
      loaded.sort((a, b) => String(a.post?.metadata?.at || "").localeCompare(String(b.post?.metadata?.at || "")));
      const results: any[] = [];
      for (const { id, post } of loaded) {
        if (!post) { results.push({ post_id: id, ok: false, error: "post_not_found" }); continue; }
        if (post.status !== "draft") { results.push({ post_id: id, ok: false, error: "not_a_draft" }); continue; }
        const cur = row(post);
        const it = { lane: String(cur.lane || ""), text: cur.text, cta: cur.cta, path: cur.path, at: String(cur.at || "") };
        const bad = problems(it);
        if (bad) { results.push({ post_id: id, ok: false, error: "text_rejected", ...bad }); continue; }
        const others = [...taken.entries()].filter(([k]) => k !== id).map(([, v]) => v);
        const slot = slotProblem(it.at, others, new Date(), cap, TZ);
        if (slot) { results.push({ post_id: id, ok: false, error: slot, cap_per_day: cap }); continue; }
        const r = await zernio("PUT", `/posts/${id}`, { isDraft: false, scheduledFor: it.at, timezone: TZ });
        if (!r.ok) { console.error("zernio approve failed", r.status, JSON.stringify(r.data).slice(0, 300)); results.push({ post_id: id, ok: false, error: "zernio_failed", status: r.status }); continue; }
        taken.set(id, it.at);
        results.push({ post_id: id, ok: true, at: it.at });
      }
      return json({ ok: true, results, cap_per_day: cap }, 200, origin);
    }

    if (action === "cancel") {
      const post = await getMk(String(body.post_id || ""));
      if (!post) return json({ error: "post_not_found" }, 404, origin);
      if (post.status === "published" || post.status === "partial") return json({ error: "already_published" }, 409, origin);
      const r = await zernio("DELETE", `/posts/${post._id}`);
      if (!r.ok) return json({ error: "zernio_failed", status: r.status }, 502, origin);
      return json({ ok: true }, 200, origin);
    }

    if (action === "takedown") {
      const post = await getMk(String(body.post_id || ""));
      if (!post) return json({ error: "post_not_found" }, 404, origin);
      const entry = (post.platforms || []).find((p: any) => p.platform === "threads");
      if (!entry || String(entry.status).toLowerCase() !== "published") return json({ error: "not_published" }, 409, origin);
      const acc = await loadAccount();
      if (!acc) return json({ error: "not_connected", platform: "threads" }, 409, origin);
      const r = await zernio("POST", `/posts/${post._id}/unpublish`, { platform: "threads", accountId: acc.accountId });
      if (!r.ok) return json({ error: "zernio_failed", status: r.status, message: String(r.data?.error || r.data?.message || "").slice(0, 200) }, 502, origin);
      return json({ ok: true }, 200, origin);
    }

    if (action === "check") {
      const post = await getMk(String(body.post_id || ""));
      if (!post) return json({ error: "post_not_found" }, 404, origin);
      return json({ ok: true, ...row(post) }, 200, origin);
    }

    return json({ error: "unknown_action" }, 400, origin);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("zernio-marketing error", msg);
    return json({ error: msg === "zernio_key_missing" ? "not_configured" : "server_error" }, 500, origin);
  }
});
