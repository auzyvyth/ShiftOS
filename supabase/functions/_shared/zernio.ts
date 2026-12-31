// Shared Zernio helpers (SELLER-SOCIAL, 2026-12-22).
//
// What it is: the small pieces every Zernio edge function needs, so the seller function
// (`zernio-seller`) and Drevo's own-page functions (`zernio-post`, `zernio-marketing`) agree.
//   - zernio():          one HTTP call to Zernio with the key from the ZERNIO_API_KEY secret.
//   - ownerAccounts():   the accounts on DREVO'S OWN profile(s) only. Since sellers connect their
//                        own accounts into the same Zernio workspace (one profile per seller,
//                        externalId = the seller's user id), "GET /accounts" with no filter would
//                        also return sellers' Pages. The owner's functions MUST use this, or a
//                        console post could land on a seller's Facebook Page.
//   - sellerProfile():   find (or make) the one Zernio profile of a seller, by externalId.
//   - postPhotoUrl(), ownerTag(), shape(), row(): unchanged copies of what zernio-post uses.
//
// Who reads it: supabase/functions/zernio-seller, zernio-post, zernio-marketing.
// Zernio docs: docs.zernio.com (multi-tenant guide: one profile per customer, accounts filtered
// with ?profileId=). Plan + limits: docs/DREVO_ACTION_PLAN.md Part 3-5, docs/PRO.md.
// The key never leaves the edge functions. Nothing here is sent to a browser except what each
// function chooses to return.

export const ZERNIO = "https://zernio.com/api/v1";
export const SITE_URL = "https://drevo.my";

export async function zernio(method: string, path: string, body?: unknown, timeoutMs = 25000, extraHeaders: Record<string, string> = {}) {
  const key = Deno.env.get("ZERNIO_API_KEY");
  if (!key) throw new Error("zernio_key_missing");
  const res = await fetch(ZERNIO + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...extraHeaders },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { /* not json */ }
  return { ok: res.ok, status: res.status, data };
}

const idOf = (x: any) => String(x?._id || x?.id || "");
// v1 sends an account's profile as a plain id or as a small object, depending on the call.
export const accountProfileId = (a: any) => String(a?.profileId?._id || a?.profileId?.id || a?.profileId || "");

// Drevo's own profile(s): ZERNIO_OWNER_PROFILE_ID if the owner set it, else every profile with
// NO externalId (sellers' profiles always carry one). Fails closed: none found = error.
export async function ownerProfileIds(): Promise<string[]> {
  const fixed = (Deno.env.get("ZERNIO_OWNER_PROFILE_ID") || "").trim();
  if (fixed) return [fixed];
  const r = await zernio("GET", "/profiles?limit=100");
  if (!r.ok) throw new Error("zernio_profiles_" + r.status);
  const list: any[] = r.data?.profiles || r.data?.data || [];
  const ids = list.filter((p) => !p?.externalId).map(idOf).filter(Boolean);
  if (!ids.length) throw new Error("zernio_owner_profile_missing");
  return ids;
}

// Accounts on Drevo's own profile(s) only. Each account is re-checked against the profile it
// claims, so a Zernio filter that is ignored can never let a seller's account through.
export async function ownerAccounts(): Promise<any[]> {
  const ids = await ownerProfileIds();
  const out: any[] = [];
  for (const pid of ids) {
    const r = await zernio("GET", `/accounts?profileId=${encodeURIComponent(pid)}`);
    if (!r.ok) throw new Error("zernio_accounts_" + r.status);
    for (const a of r.data?.accounts || []) if (accountProfileId(a) === pid) out.push(a);
  }
  return out;
}

// One Zernio profile per seller, externalId = their Supabase user id (never sent by a browser:
// the caller's id comes from the JWT). `create` false = only look.
export async function sellerProfile(userId: string, label: string, create: boolean): Promise<string | null> {
  const find = async () => {
    const r = await zernio("GET", `/profiles?externalId=${encodeURIComponent(userId)}`);
    if (!r.ok) throw new Error("zernio_profiles_" + r.status);
    const list: any[] = r.data?.profiles || r.data?.data || [];
    const hit = list.find((p) => String(p?.externalId || "") === userId);
    return hit ? idOf(hit) : null;
  };
  const found = await find();
  if (found || !create) return found;
  const name = ("Seller " + label).slice(0, 60);
  const r = await zernio("POST", "/profiles", { name, externalId: userId, description: "Drevo seller" }, 25000, { "Idempotency-Key": "drevo-seller-" + userId });
  if (r.ok) return idOf(r.data?.profile);
  // A retried signup: Zernio says which profile already holds this externalId.
  if (r.status === 409) return String(r.data?.details?.existingProfileId || "") || await find();
  if (r.status === 402) throw new Error("zernio_payment_required");
  throw new Error("zernio_profile_create_" + r.status);
}

// Accounts on one seller's profile, re-checked against that profile.
export async function profileAccounts(profileId: string): Promise<any[]> {
  const r = await zernio("GET", `/accounts?profileId=${encodeURIComponent(profileId)}`);
  if (!r.ok) throw new Error("zernio_accounts_" + r.status);
  return (r.data?.accounts || []).filter((a: any) => accountProfileId(a) === profileId);
}

// Every photo goes through OUR resizer, api/post-photo.js: a 1080x1350 JPEG with the Drevo
// wordmark; the FIRST is a cover with the car's name, price and specs. `v` changes with the
// photo file, so an edited photo is a new URL for Zernio's cache.
// `opts.story` = the tall 1080x1920 cover for a Story; `opts.lang` "ms" = the Malay line on it.
// opts.d / two / k / n: the seller's post design (POST-DESIGN, api/_cards/designs.js + poster.js).
// opts.ver: extra words for the cache key (the price), so a new price never reuses an old picture.
export function postPhotoUrl(slug: string, index: number, original: string, cover: boolean,
  opts: { story?: boolean; lang?: string; d?: string; two?: boolean; j?: number; k?: number; n?: number; ver?: string; s?: string } = {}) {
  let h = 0;
  for (const c of original + (opts.ver || "")) h = (h * 31 + c.charCodeAt(0)) | 0;
  const q = new URLSearchParams({ car: slug, i: String(index), v: (h >>> 0).toString(36) });
  if (cover) q.set("cover", "1");
  if (opts.story) q.set("story", "1");
  if (opts.lang === "ms") q.set("lang", "ms");
  if (opts.d && opts.d !== "asal") q.set("d", opts.d);
  if (opts.two) q.set("two", "1");
  if (opts.j !== undefined) q.set("j", String(opts.j));
  if (opts.k) q.set("k", String(opts.k));
  if (opts.n) q.set("n", String(opts.n));
  // A broker posting a dealer's car: every picture that names a seller (a cover, a Story or a
  // design) is signed with the broker's page.
  if (opts.s && (cover || (opts.d && opts.d !== "asal"))) q.set("s", opts.s);
  return `${SITE_URL}/api/post-photo?${q.toString()}`;
}

// A tag on every post we send, so a login's posts can be found again without a table.
// A hash, not the user id: the tag is visible in the owner's Zernio dashboard.
export async function ownerTag(uid: string, prefix = "drevo-autopost:") {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(prefix + uid));
  return "u-" + Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 12);
}

export function platformsOf(post: any) {
  return (post?.platforms || []).map((p: any) => ({
    platform: p.platform,
    status: p.status,
    url: p.platformPostUrl || p.postUrl || p.url || null,
    error: p.errorMessage || p.error || null,
    // A Story is a second entry on the same network (publish.ts).
    ...(p.platformSpecificData?.contentType === "story" ? { story: true } : {}),
  }));
}

export function shape(post: any) {
  return { post_id: post?._id, status: post?.status, platforms: platformsOf(post) };
}

export function row(post: any) {
  const c = String(post?.content || "");
  return {
    post_id: post._id,
    when: post.scheduledFor || post.createdAt || null,
    status: post.status,
    title: c.split("\n")[0].slice(0, 80),
    slug: (typeof post?.metadata?.slug === "string" ? post.metadata.slug : null) || (c.match(/\/showroom\/([^?\s]+)/) || [])[1] || null,
    platforms: platformsOf(post),
  };
}

export const LIVE_STATES = ["published", "pending", "scheduled", "publishing", "partial"];
export const PUBLIC_PHOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/car-images\//;
