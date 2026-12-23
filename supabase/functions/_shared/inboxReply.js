// OMNICHAT (2026-12-23): the rules for answering a Facebook / Instagram buyer from inside Drevo.
// ONE pure file (no imports), shared by the edge function and `npm run test:omnichat`.
//
// Meta's rule, checked on the Zernio "send message" docs and Meta's Messenger policy (Dec 2026):
//   - free for 24 hours after the buyer's last message;
//   - then up to 7 days, only for a message a person typed (tag HUMAN_AGENT). Drevo only ever
//     sends what the seller typed and pressed Send on, so this is that case. Meta must have
//     approved the tag for the app sending it (Zernio's); if not, Meta refuses and the seller is
//     told to answer in the app;
//   - after 7 days, nothing until the buyer writes again.
//   A comment: one private DM within 7 days of it; public replies under the post any time.
//
// Connects to: zernio-seller/inbox.ts (the only caller that sends).

export const HOUR = 3600000;
export const FREE_HOURS = 24;
export const HUMAN_DAYS = 7;
// Instagram's own limit for a DM is 1000 bytes; comments are held to the same.
export const MAX_BYTES = 1000;
// A person typing does not pass this; a stuck button or a script would.
export const SENDS_PER_HOUR = 30;

/** Zernio's messages -> what the browser gets. Only this account's, oldest first, no file addresses. */
export function shapeMessages(list, accountId) {
  return (Array.isArray(list) ? list : [])
    .filter((m) => m && (!m.accountId || String(m.accountId) === String(accountId)))
    .map((m) => ({
      id: String(m.id || '').slice(0, 300),
      mine: m.direction === 'outgoing',
      text: m.isDeleted ? '' : String(m.message || '').slice(0, 4000),
      at: String(m.createdAt || m.sentAt || ''),
      file: Array.isArray(m.attachments) && m.attachments.length > 0,
      deleted: m.isDeleted === true,
    }))
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

// The newest message FROM the buyer in a shaped list, or 0.
export function lastIncoming(messages) {
  let t = 0;
  for (const m of messages) {
    const at = Date.parse(m.at);
    if (!m.mine && Number.isFinite(at) && at > t) t = at;
  }
  return t;
}

/** { state: 'open' | 'late' | 'closed' | 'waiting', until } — 'waiting' = the buyer has not DM'd yet. */
export function replyWindow(messages, now = Date.now()) {
  const last = lastIncoming(messages);
  if (!last) return { state: 'waiting', until: null };
  const free = last + FREE_HOURS * HOUR;
  const end = last + HUMAN_DAYS * 24 * HOUR;
  if (now < free) return { state: 'open', until: new Date(free).toISOString() };
  if (now < end) return { state: 'late', until: new Date(end).toISOString() };
  return { state: 'closed', until: null };
}

/** The extra send fields for a window state, or null when a DM may not be sent. */
export function sendFields(state) {
  if (state === 'open') return { messagingType: 'RESPONSE' };
  if (state === 'late') return { messagingType: 'MESSAGE_TAG', messageTag: 'HUMAN_AGENT' };
  return null;
}

export function tooManySends(messages, now = Date.now()) {
  return messages.filter((m) => m.mine && Date.parse(m.at) > now - HOUR).length >= SENDS_PER_HOUR;
}

/** May this comment still get its one private DM? row = a social_leads row. */
export function canDmComment(row, now = Date.now()) {
  if (!row || row.kind !== 'comment' || row.conversation_id || row.private_replied_at) return false;
  if (!row.comment_id || !row.post_id) return false;
  return now - Date.parse(row.last_at) < HUMAN_DAYS * 24 * HOUR;
}

export function cleanReply(text) {
  const t = String(text ?? '').replace(/\r\n/g, '\n').trim();
  if (!t) return { error: 'empty' };
  if (new TextEncoder().encode(t).length > MAX_BYTES) return { error: 'too_long' };
  return { text: t };
}

/** Zernio's answer to a send -> the word the app shows. 2xx is handled by the caller. */
export function sendError(status, data) {
  if (data?.privateReplyConsumed) return 'private_used';
  if (data?.privateReplyOutcome === 'unknown' || status >= 500) return 'unknown_result';
  if (status === 429) return 'slow_down';
  if (status === 409) return 'in_flight';
  if (status === 402) return 'billing_needed';
  if (status === 403) return 'meta_refused';
  return 'send_failed';
}
