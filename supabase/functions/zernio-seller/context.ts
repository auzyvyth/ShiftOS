// One seller's Zernio world (SELLER-SOCIAL): their profile, their accounts, their posts.
// Used by index.ts (the seller's own calls) and sweep.ts (the cron). Everything is found by the
// seller's user id (from the JWT, or a queue row written by the database), never by an id a
// browser sends, and re-checked against the seller's own profile and tag.
import { zernio, sellerProfile, profileAccounts, ownerTag, row } from "../_shared/zernio.ts";
import { PLATFORMS, type Acc } from "./publish.ts";
import { dmReady } from "../_shared/commentDm.js";
import { analyticsReady } from "../_shared/postStats.js";

const RECENT_DAYS = 30;
const RECENT_MAX = 20;
const TAKEDOWN_PAGES = 20; // 2,000 posts: more than a year at the 10-a-day limit for most sellers

// A short state word the app shows: connected, or reconnect (the login dropped).
export function accState(a: any) {
  if (a?.needsReconnection === true || a?.isActive === false || String(a?.status || "") === "disconnected") return "reconnect";
  return "connected";
}

export async function sellerContext(userId: string, label: string, create: boolean) {
  const tag = await ownerTag(userId, "drevo-seller:");
  const profileId = await sellerProfile(userId, label, create);

  // One account per network (a working one wins over a dropped one).
  const accounts = async (): Promise<Acc> => {
    const out: Acc = {};
    if (!profileId) return out;
    for (const a of await profileAccounts(profileId)) {
      if (!PLATFORMS.includes(a.platform)) continue;
      const cur = out[a.platform];
      const next = { accountId: String(a._id || a.id), name: String(a.displayName || a.username || a.platform).slice(0, 60), state: accState(a), dm: dmReady(a), stats: analyticsReady(a) };
      if (!cur || (cur.state !== "connected" && next.state === "connected")) out[a.platform] = next;
    }
    return out;
  };

  // This seller's posts of the last 30 days, newest first (found by their tag).
  const allMine = async () => {
    if (!profileId) return [];
    const pages = await Promise.all(PLATFORMS.map((pf) =>
      zernio("GET", `/posts?limit=100&platform=${pf}&profileId=${encodeURIComponent(profileId)}&fields=content,platforms,status,tags,scheduledFor,createdAt,metadata`)));
    if (pages.some((p) => !p.ok)) throw new Error("zernio_posts_" + (pages.find((p) => !p.ok)?.status ?? 0));
    const byId = new Map<string, any>();
    for (const p of pages) for (const post of p.data?.posts || []) byId.set(String(post._id), post);
    const since = Date.now() - RECENT_DAYS * 86400000;
    return [...byId.values()]
      .filter((p: any) => Array.isArray(p?.tags) && p.tags.includes(tag) && new Date(p.scheduledFor || p.createdAt || 0).getTime() >= since)
      .map(row)
      .sort((a: any, b: any) => String(b.when).localeCompare(String(a.when)));
  };
  // Every Facebook post of one car, however old: the sold takedown (sweep.ts) must reach posts
  // that allMine() no longer sees. Same tag check, newest first, page by page.
  const postsOfCar = async (slug: string) => {
    if (!profileId || !slug) return [];
    const out: any[] = [];
    for (let page = 1; page <= TAKEDOWN_PAGES; page++) {
      const r = await zernio("GET", `/posts?limit=100&page=${page}&platform=facebook&profileId=${encodeURIComponent(profileId)}&fields=content,platforms,status,tags,scheduledFor,createdAt,metadata`);
      if (!r.ok) throw new Error("zernio_posts_" + r.status);
      const posts: any[] = r.data?.posts || [];
      for (const post of posts) {
        if (!Array.isArray(post?.tags) || !post.tags.includes(tag)) continue;
        const hit = row(post);
        if (hit.slug === slug) out.push(hit);
      }
      const pages = Number(r.data?.pagination?.pages || r.data?.pagination?.totalPages) || 0;
      if (pages ? page >= pages : posts.length < 100) break;
    }
    return out;
  };

  // The newest few, for Settings > recent posts and the daily / 24h limits.
  const listMine = async () => (await allMine()).slice(0, RECENT_MAX);

  // One post, only if it carries this seller's tag and is inside the window.
  const getMine = async (id: string) => {
    if (!/^[a-f0-9]{24}$/i.test(id)) return null;
    const r = await zernio("GET", `/posts/${id}`);
    const post = r.data?.post;
    if (!r.ok || !post || !Array.isArray(post.tags) || !post.tags.includes(tag)) return null;
    if (Date.now() - new Date(post.scheduledFor || post.createdAt || 0).getTime() > RECENT_DAYS * 86400000) return null;
    return post;
  };

  return { tag, profileId, accounts, allMine, listMine, getMine, postsOfCar };
}

// Who may use seller posting: a seller with Pro paid up (public.pro_subscriptions, migration
// 20261228b, written only by the owner's record_pro_payment) or a superadmin. Nobody else: there
// is no test list any more (owner, 2026-12-27: Pro is paid before anyone can use it). `accounts`
// = how many social accounts they may connect: Pro = what they paid for (3 included), superadmin 3.
// Read with the service role; if the read fails, sellers are refused.
// The same rule in SQL, for the comment auto-reply: seller_comment_dm_due (20270112a).
export type Access = { allowed: boolean; pro_until: string | null; accounts: number };
export async function sellerAccess(admin: any, me: { role?: string | null } | null, userId: string): Promise<Access> {
  let proUntil: string | null = null;
  let proAccounts = 0;
  try {
    const { data, error } = await admin.from("pro_subscriptions").select("paid_until, accounts").eq("user_id", userId).maybeSingle();
    if (!error && data && new Date(data.paid_until).getTime() > Date.now()) { proUntil = String(data.paid_until); proAccounts = Number(data.accounts) || 3; }
  } catch { /* unreadable: treated as no Pro */ }
  if (!me) return { allowed: false, pro_until: null, accounts: 0 };
  if (proUntil) return { allowed: true, pro_until: proUntil, accounts: proAccounts };
  if (me.role === "superadmin") return { allowed: true, pro_until: null, accounts: 3 };
  return { allowed: false, pro_until: null, accounts: 0 };
}
