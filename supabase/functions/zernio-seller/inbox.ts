// OMNICHAT (2026-12-23): a seller reads and answers one Facebook / Instagram lead inside Drevo.
// Photos and voice notes (inboxMedia): in a DM only. The file goes to Zernio's temporary upload
// space (a hidden public link that Zernio deletes after 7 days) and from there to Meta. Drevo keeps
// no copy of it.
//
// Called by: index.ts, actions `inbox_thread`, `inbox_send`, `inbox_media` and `inbox_read` (after its login and Pro checks).
// SEEN-TICKS (2026-12-25): `inbox_read` tells Meta the seller has seen the chat (Zernio's
// POST /inbox/conversations/{id}/read sends Instagram / Messenger "mark_seen"), so the buyer sees
// "Seen". The app calls it when the seller has the chat open on screen and the buyer wrote last.
// Screen: the normal chat, src/components/chat/ChatThread.jsx, through social/useSocialThread.js
// (Salesman Premium, Chat tab and the lead drawer's Chat button).
//
// Who can read what (checked here on every call, DMs are personal data):
//   - the browser sends ONLY a social_leads row id, never a Zernio account, chat or comment id;
//   - the row must belong to the caller (seller_id = the id in their login), with its lead not
//     deleted, and their "buyer questions" switch on;
//   - everything goes out through the account connected on the caller's OWN Zernio profile now
//     (context.ts re-checks every account against that profile);
//   - so a seller can only ever open and answer conversations of their own connected accounts.
// A row from an EARLIER connection (the seller connected the network again, 2026-12-28) still
// opens: its old chat id belongs to the old connection, so it is left out, and only the comment
// can be answered. Meta itself refuses a comment that is not on the connected account's post.
// Stored: nothing of the conversation. It is read from Zernio each time and never logged.
// Writes: social_leads.private_replied_at and, through social_lead_replied(), the lead's
// contacted time (migrations 20261231a, 20270101a).
// Sending rules (24 hours / 7 days / one DM per comment): _shared/inboxReply.js.
import { zernio } from "../_shared/zernio.ts";
import { shapeMessages, replyWindow, sendFields, tooManySends, canDmComment, cleanReply, sendError, sendErrorLog, readMedia } from "../_shared/inboxReply.js";
import type { Acc } from "./publish.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Out = { status: number; body: Record<string, unknown> };
const fail = (error: string, status = 409): Out => ({ status, body: { error } });

// The caller's own lead row and the connected account it came in on, or the reason not.
async function own(admin: any, userId: string, accounts: () => Promise<Acc>, socialId: string) {
  if (!UUID.test(socialId)) return { err: fail("not_found", 404) };
  const { data: me } = await admin.from("profiles").select("dealer_id").eq("id", userId).maybeSingle();
  if (!me || me.dealer_id) return { err: fail("forbidden", 403) };
  const { data: s } = await admin.from("seller_autopost_settings").select("social_inbox").eq("seller_id", userId).maybeSingle();
  if (!s?.social_inbox) return { err: fail("inbox_off") };
  const { data: row } = await admin.from("social_leads").select("*").eq("id", socialId).eq("seller_id", userId).maybeSingle();
  if (!row) return { err: fail("not_found", 404) };
  const { data: lead } = await admin.from("leads").select("is_deleted").eq("id", row.lead_id).maybeSingle();
  if (!lead || lead.is_deleted) return { err: fail("not_found", 404) };
  const acc = (await accounts())[row.platform];
  if (!acc || acc.state !== "connected" || !acc.accountId || !row.account_id) return { err: fail("reconnect") };
  if (!acc.dm) return { err: fail("needs_grant") };
  const earlier = acc.accountId !== row.account_id;
  return { row: earlier ? { ...row, conversation_id: null } : row, accountId: acc.accountId, earlier };
}

const convPath = (row: any) => `/inbox/conversations/${encodeURIComponent(row.conversation_id)}/messages`;

// The latest 100 messages. null = Zernio did not answer: nothing may be sent on a guess.
async function history(row: any, accountId: string) {
  if (!row.conversation_id) return [];
  const r = await zernio("GET", `${convPath(row)}?accountId=${encodeURIComponent(accountId)}&limit=100&sortOrder=desc`, undefined, 12000);
  if (!r.ok) {
    console.error("social inbox read failed", r.status);
    return null;
  }
  return shapeMessages(r.data?.messages, accountId);
}

export async function inboxThread(admin: any, userId: string, accounts: () => Promise<Acc>, socialId: string): Promise<Out> {
  const o = await own(admin, userId, accounts, socialId);
  if (o.err) return o.err;
  const { row, accountId } = o;
  const messages = await history(row, accountId!);
  if (!messages) return fail("read_failed", 502);
  return {
    status: 200,
    body: {
      ok: true,
      platform: row.platform,
      messages,
      can_media: true,
      window: replyWindow(messages),
      // The comment this person wrote (when that is how they came in).
      comment: row.kind === "comment" && row.comment_id
        ? { text: row.message, at: row.last_at, can_dm: canDmComment(row), can_public: !!row.post_id, dm_sent: !!row.private_replied_at }
        : null,
    },
  };
}

// way: 'dm' = in the conversation; 'private' = the one DM a comment allows; 'comment' = a public
// reply under the post. `key` is a fresh id per message from the app, so a retry never sends twice.
export async function inboxSend(admin: any, userId: string, accounts: () => Promise<Acc>, body: any): Promise<Out> {
  const o = await own(admin, userId, accounts, String(body.social_id || ""));
  if (o.err) return o.err;
  const { row, accountId, earlier } = o;
  const key = String(body.key || "");
  if (!UUID.test(key)) return fail("bad_request", 400);
  const c = cleanReply(body.text);
  if (c.error) return fail(c.error, 400);
  const way = String(body.way || "");
  const headers = { "Idempotency-Key": `drevo-inbox-${userId}-${key}` };

  let path = "";
  let payload: Record<string, unknown> = { accountId, message: c.text };
  if (way === "dm") {
    if (!row.conversation_id) return fail("window_closed");
    const messages = await history(row, accountId!);
    if (!messages) return fail("read_failed", 502);
    const fields = sendFields(replyWindow(messages).state);
    if (!fields) return fail("window_closed");
    if (tooManySends(messages)) return fail("slow_down", 429);
    path = convPath(row);
    payload = { ...payload, ...fields };
  } else if (way === "private") {
    if (!canDmComment(row)) return fail("window_closed");
    path = `/inbox/comments/${encodeURIComponent(row.post_id)}/${encodeURIComponent(row.comment_id)}/private-reply`;
  } else if (way === "comment") {
    if (row.kind !== "comment" || !row.comment_id || !row.post_id) return fail("bad_request", 400);
    path = `/inbox/comments/${encodeURIComponent(row.post_id)}`;
    payload = { ...payload, commentId: row.comment_id };
  } else {
    return fail("bad_request", 400);
  }

  let r: { ok: boolean; status: number; data: any };
  try {
    r = await zernio("POST", path, payload, 20000, headers);
  } catch (e) {
    if (e instanceof Error && e.message === "zernio_key_missing") throw e;
    return fail("unknown_result", 502); // timed out: it may have gone
  }
  if (!r.ok) {
    console.error("social inbox send failed", way, r.status, sendErrorLog(r.data)); // codes only, never the text or a name
    const word = sendError(r.status, r.data);
    // Spent either way (Meta counts a refused non-follower reply too): the box closes.
    if (way === "private" && (word === "private_used" || word === "not_follower")) await admin.from("social_leads").update({ private_replied_at: new Date().toISOString() }).eq("id", row.id).eq("seller_id", userId);
    return fail(word, word === "unknown_result" ? 502 : 409);
  }
  // A row from an earlier connection now belongs to this one, so the buyer's answer opens the chat.
  if (way === "private") await admin.from("social_leads").update({ private_replied_at: new Date().toISOString(), ...(earlier ? { account_id: accountId, conversation_id: null } : {}) }).eq("id", row.id).eq("seller_id", userId);
  // Count it as contact now, without waiting for Zernio's webhook.
  await admin.rpc("social_lead_replied", {
    p_seller: userId, p_platform: row.platform, p_person: null,
    p_conversation: way === "dm" ? row.conversation_id : null, p_comment: way === "dm" ? null : row.comment_id,
  });
  return { status: 200, body: { ok: true } };
}

// A photo or voice note into an open conversation. {social_id, data (base64), key}. Same owner check
// and same 24 hour / 7 day rule as a typed reply; a comment's one DM takes text only.
export async function inboxMedia(admin: any, userId: string, accounts: () => Promise<Acc>, body: any): Promise<Out> {
  const o = await own(admin, userId, accounts, String(body.social_id || ""));
  if (o.err) return o.err;
  const { row, accountId } = o;
  const key = String(body.key || "");
  if (!UUID.test(key)) return fail("bad_request", 400);
  const file = readMedia(body.data);
  if (file.error) return fail(file.error, 400);
  if (!row.conversation_id) return fail("window_closed");
  const messages = await history(row, accountId!);
  if (!messages) return fail("read_failed", 502);
  const fields = sendFields(replyWindow(messages).state);
  if (!fields) return fail("window_closed");
  if (tooManySends(messages)) return fail("slow_down", 429);

  const { kind, mime, ext } = file.type!;
  const bytes = file.bytes!;
  const slot = await zernio("POST", "/media/presign", { filename: `${kind}-${key}.${ext}`, contentType: mime, size: bytes.length }, 12000);
  const uploadUrl = String(slot.data?.uploadUrl || "");
  const publicUrl = String(slot.data?.publicUrl || "");
  if (!slot.ok || !uploadUrl.startsWith("https://") || !publicUrl.startsWith("https://")) {
    console.error("social inbox upload slot refused", slot.status);
    return fail("upload_failed", 502);
  }
  try {
    const up = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": mime }, body: bytes, signal: AbortSignal.timeout(20000) });
    if (!up.ok) return fail("upload_failed", 502);
  } catch {
    return fail("upload_failed", 502);
  }

  let r: { ok: boolean; status: number; data: any };
  try {
    r = await zernio("POST", convPath(row), { accountId, attachmentUrl: publicUrl, attachmentType: kind, ...fields }, 30000,
      { "Idempotency-Key": `drevo-inbox-${userId}-${key}` });
  } catch (e) {
    if (e instanceof Error && e.message === "zernio_key_missing") throw e;
    return fail("unknown_result", 502);
  }
  if (!r.ok) {
    console.error("social inbox media send failed", r.status);
    const word = sendError(r.status, r.data);
    return fail(word, word === "unknown_result" ? 502 : 409);
  }
  await admin.rpc("social_lead_replied", {
    p_seller: userId, p_platform: row.platform, p_person: null, p_conversation: row.conversation_id, p_comment: null,
  });
  return { status: 200, body: { ok: true } };
}

// SEEN-TICKS: the seller has this chat open, so the buyer may see "Seen". Best effort: Zernio says a
// Meta failure never fails its call, and a failure here only means no "Seen" for the buyer.
export async function inboxRead(admin: any, userId: string, accounts: () => Promise<Acc>, socialId: string): Promise<Out> {
  const o = await own(admin, userId, accounts, socialId);
  if (o.err) return o.err;
  const { row, accountId } = o;
  if (!row.conversation_id) return { status: 200, body: { ok: true, marked: 0 } };
  const r = await zernio("POST", `/inbox/conversations/${encodeURIComponent(row.conversation_id)}/read`, { accountId }, 10000)
    .catch((e: unknown) => { if (e instanceof Error && e.message === "zernio_key_missing") throw e; return { ok: false, status: 0, data: null }; });
  if (!r.ok) {
    console.error("social inbox mark seen failed", r.status);
    return fail("read_failed", 502);
  }
  return { status: 200, body: { ok: true, marked: Number(r.data?.markedCount) || 0 } };
}
