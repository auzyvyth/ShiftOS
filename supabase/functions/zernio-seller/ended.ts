// After Apex ends (APEX-END, 2027-01-01). The rule itself: _shared/apexEnd.js.
//
// Two jobs:
//   endedState()  for one signed-in seller: has their Apex ended? index.ts uses it so a lapsed
//                 seller can still see and disconnect their own accounts (nothing else).
//   runCleanup()  action "cleanup", the daily cron 'seller-social-cleanup' (migration 20270122a):
//                 disconnects the accounts of sellers whose Apex ended KEEP_DAYS ago or whose
//                 Drevo account is deleted.
//
// Safety: only Zernio profiles that carry a seller's user id (externalId) are looked at, so
// Drevo's own pages are never touched. A database read that fails stops the run with nothing
// disconnected. Logs carry counts only, never a name.
import { zernio, profileAccounts } from "../_shared/zernio.ts";
import { endedView, disconnectDue } from "../_shared/apexEnd.js";
import { PLATFORMS } from "./publish.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PAGES = 20;
const CHUNK = 100;
const MAX_SELLERS_PER_RUN = 20; // a mistake can only ever reach this many before someone notices

export async function endedState(admin: any, userId: string, now = Date.now()) {
  const { data, error } = await admin.from("pro_subscriptions").select("paid_until").eq("user_id", userId).maybeSingle();
  if (error || !data) return null;
  return endedView(data.paid_until, now);
}

// Every seller's Zernio profile: {profileId, sellerId}.
async function sellerProfiles() {
  const out = new Map<string, string>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const r = await zernio("GET", `/profiles?limit=100&page=${page}`);
    if (!r.ok) throw new Error("zernio_profiles_" + r.status);
    const list: any[] = r.data?.profiles || r.data?.data || [];
    const before = out.size;
    for (const p of list) {
      const sellerId = String(p?.externalId || "");
      const profileId = String(p?._id || p?.id || "");
      if (profileId && UUID.test(sellerId)) out.set(profileId, sellerId);
    }
    if (list.length < 100 || out.size === before) break;
  }
  return [...out].map(([profileId, sellerId]) => ({ profileId, sellerId }));
}

// Rows for many ids, a hundred at a time. Throws on any failed read.
async function rowsFor(admin: any, table: string, columns: string, key: string, ids: string[]) {
  const out: any[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data, error } = await admin.from(table).select(columns).in(key, ids.slice(i, i + CHUNK));
    if (error) throw new Error("cleanup_read_" + table);
    out.push(...(data || []));
  }
  return out;
}

export async function runCleanup(admin: any, now = Date.now()) {
  const out = { sellers: 0, due: 0, disconnected: 0, failed: 0 };
  const sellers = await sellerProfiles();
  out.sellers = sellers.length;
  if (!sellers.length) return out;
  const ids = sellers.map((s) => s.sellerId);
  const people = new Map((await rowsFor(admin, "profiles", "id, role, deleted_at", "id", ids)).map((p) => [p.id, p]));
  // Not one of them found reads as the wrong database, not as every account deleted.
  if (!people.size) throw new Error("cleanup_no_profiles");
  const paid = new Map((await rowsFor(admin, "pro_subscriptions", "user_id, paid_until", "user_id", ids)).map((s) => [s.user_id, s.paid_until]));

  for (const s of sellers) {
    if (out.due >= MAX_SELLERS_PER_RUN) break;
    if (!disconnectDue(people.get(s.sellerId) || null, paid.get(s.sellerId), now)) continue;
    try {
      const accounts = (await profileAccounts(s.profileId)).filter((a: any) => PLATFORMS.includes(a.platform));
      if (!accounts.length) continue; // already done
      out.due++;
      for (const a of accounts) {
        const r = await zernio("DELETE", `/accounts/${a._id || a.id}`, undefined, 25000, { "Idempotency-Key": crypto.randomUUID() });
        if (r.ok || r.status === 404) out.disconnected++;
        else out.failed++;
      }
    } catch (e) {
      out.failed++;
      console.error("apex cleanup", e instanceof Error ? e.message : String(e));
    }
  }
  console.log("apex cleanup", JSON.stringify(out));
  return out;
}
