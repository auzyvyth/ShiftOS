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
//   It is one DM PER COMMENT (2026-12-28): a buyer who comments again gets a new one, even with an
//   old chat behind them (social_lead_ingest clears private_replied_at, migration 20270113a).
//
// Connects to: zernio-seller/inbox.ts (the only caller that sends).

export const HOUR = 3600000;
export const FREE_HOURS = 24;
export const HUMAN_DAYS = 7;
// Instagram's own limit for a DM is 1000 bytes; comments are held to the same.
export const MAX_BYTES = 1000;
// A person typing does not pass this; a stuck button or a script would.
export const SENDS_PER_HOUR = 30;

// A photo or voice note the seller sends (inbox.ts). The app has already turned a photo into a
// small JPEG and a recording into WAV; 4 MB is far above either, and Meta takes 8 MB / 25 MB.
export const MEDIA_MAX = 4 * 1024 * 1024;

/** What a file really is, read from its first bytes, never from what the browser says. */
export function mediaType(b) {
  const at = (i, ...sig) => sig.every((v, k) => b[i + k] === v);
  if (at(0, 0xff, 0xd8, 0xff)) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return { kind: 'image', mime: 'image/png', ext: 'png' };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x41, 0x56, 0x45)) return { kind: 'audio', mime: 'audio/wav', ext: 'wav' };
  return null;
}

/** Base64 from the app -> { bytes, type } or { error }. */
export function readMedia(data) {
  if (typeof data !== 'string' || !data) return { error: 'bad_file' };
  if (data.length > Math.ceil(MEDIA_MAX / 3) * 4) return { error: 'file_too_big' };
  let raw;
  try { raw = atob(data); } catch { return { error: 'bad_file' }; }
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  const type = mediaType(bytes);
  return type ? { bytes, type } : { error: 'bad_file' };
}

// A photo or voice note in a message, as Meta's own short-lived https link (read fresh each time,
// stored nowhere). Other kinds of file stay a note: "open in Instagram / Facebook".
const playable = (a) => !!a && (a.type === 'image' || a.type === 'audio')
  && typeof a.url === 'string' && a.url.startsWith('https://') && a.url.length < 4000;

const READ = ['read', 'played'];
const DELIVERED = ['delivered', 'read', 'played'];
const when = (v, fallback) => (typeof v === 'string' && v ? v.slice(0, 40) : fallback);
function ticks(m) {
  if (m.direction !== 'outgoing') return {};
  const st = String(m.deliveryStatus || '');
  const at = String(m.lastUpdated || m.createdAt || m.sentAt || '');
  const read = m.readAt ? when(m.readAt, at) : (READ.includes(st) ? at : null);
  const delivered = m.deliveredAt ? when(m.deliveredAt, at) : (DELIVERED.includes(st) || read ? (read || at) : null);
  return { delivered_at: delivered, read_at: read, send_failed: st === 'failed' };
}

/** Zernio's messages -> what the browser gets. Only this account's, oldest first. */
export function shapeMessages(list, accountId) {
  return (Array.isArray(list) ? list : [])
    .filter((m) => m && (!m.accountId || String(m.accountId) === String(accountId)))
    .map((m) => ({
      id: String(m.id || '').slice(0, 300),
      mine: m.direction === 'outgoing',
      text: m.isDeleted ? '' : String(m.message || '').slice(0, 4000),
      at: String(m.createdAt || m.sentAt || ''),
      media: m.isDeleted === true ? [] : (Array.isArray(m.attachments) ? m.attachments : []).filter(playable)
        .slice(0, 10).map((a) => ({ type: a.type, url: a.url })),
      file: Array.isArray(m.attachments) && m.attachments.some((a) => !playable(a)),
      deleted: m.isDeleted === true,
      // SEEN-TICKS (2026-12-25): what Meta told Zernio about OUR messages (Zernio: deliveryStatus,
      // deliveredAt, readAt; Instagram reports "read", Facebook also "delivered"). The bubble turns
      // these into one tick, two ticks, two blue ticks. Never set on the buyer's own messages.
      ...ticks(m),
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

/** May this comment still get its one private DM? row = a social_leads row (its newest comment). */
export function canDmComment(row, now = Date.now()) {
  if (!row || row.kind !== 'comment' || row.private_replied_at) return false;
  if (!row.comment_id || !row.post_id) return false;
  return now - Date.parse(row.last_at) < HUMAN_DAYS * 24 * HOUR;
}

export function cleanReply(text) {
  const t = String(text ?? '').replace(/\r\n/g, '\n').trim();
  if (!t) return { error: 'empty' };
  if (new TextEncoder().encode(t).length > MAX_BYTES) return { error: 'too_long' };
  return { text: t };
}

/** Zernio's answer to a send -> the word the app shows. 2xx is handled by the caller.
 *  Zernio puts the private-reply flags under `details` and Meta's own error under `platformError`
 *  (docs: Send private reply, v1). Reading only the top level turned every spent DM into the
 *  generic "not sent" (bug found 25 Dec 2026). */
export const IG_NOT_FOLLOWER = 1545133;
export function sendError(status, data) {
  const d = data?.details || {};
  const pe = data?.platformError || d.platformError || {};
  const sub = Number(pe.error_subcode || 0);
  if (data?.privateReplyConsumed || d.privateReplyConsumed || sub === 2534023) return 'private_used';
  if (sub === IG_NOT_FOLLOWER) return 'not_follower';
  if (sub === 2534024) return 'window_closed';
  if (data?.privateReplyOutcome === 'unknown' || d.privateReplyOutcome === 'unknown' || status >= 500) return 'unknown_result';
  if (status === 429) return 'slow_down';
  if (status === 409) return 'in_flight';
  if (status === 402) return 'billing_needed';
  if (status === 403 || sub === 2534025 || sub === 2534066 || sub === 2534014) return 'meta_refused';
  return 'send_failed';
}

/** Codes only, never the text, for the function log. */
export function sendErrorLog(data) {
  const d = data?.details || {};
  const pe = data?.platformError || d.platformError || {};
  return [data?.code, pe.code, pe.error_subcode, d.privateReplyConsumed && 'consumed'].filter(Boolean).join(' ');
}
