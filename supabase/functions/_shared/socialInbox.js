// Inbox to Leads (SOCIAL-INBOX, 2026-12-23): which comments and DMs count, and what is read from
// a Zernio webhook. ONE pure file (imports only the comment-reply words), so the edge function and
// `npm run test:socialinbox` share it.
//
// The rule (owner): ONLY a message with a buying word starts a lead, and only its words are saved.
// A DM without one is kept nowhere and never logged: its sender and the time are only checked
// against this seller's existing leads (OMNICHAT, 'followup'), so a buyer who is already a lead
// shows up in Chat when they write again. A comment without a buying word is dropped here.
// A DM uses a tighter word list than a public comment.
//
// Connects to:
//   - zernio-webhook/index.ts calls readInboxEvent() then saves through social_lead_ingest() /
//     social_lead_replied() (migration 20261231a) / social_lead_followup() (20270101a).
//   - commentDm.js: our own automatic reply texts, so they are never counted as the seller replying.
import { AUTO_TEXT_STARTS } from './commentDm.js';

export const INBOX_PLATFORMS = ['facebook', 'instagram']; // TikTok later (owner)
export const INBOX_EVENTS = ['comment.received', 'message.received', 'message.sent'];
export const TEXT_MAX = 500;

const DM_WORDS = [
  'harga', 'hrga', 'price', 'loan', 'ansuran', 'bulanan', 'monthly', 'deposit', 'muka', 'booking', 'book',
  'minat', 'berminat', 'interested', 'masih ada', 'ada lagi', 'available', 'avail', 'test drive', 'otr', 'info',
];
// A public comment on a seller's page is about the post, so shorter signals count too.
const COMMENT_WORDS = [...DM_WORDS, 'pm', 'dm', 'nak', 'berapa', 'brapa'];

// A whole word or phrase, with the Malay endings "nya" / "ke" / "kah" allowed ("harganya", "ada lagi ke").
const matcher = (words) => new RegExp(`(^|[^\\p{L}\\p{N}])(${words.join('|')})(nya|ke|kah)?($|[^\\p{L}\\p{N}])`, 'iu');
const DM_RE = matcher(DM_WORDS);
const COMMENT_RE = matcher(COMMENT_WORDS);

export function isBuyingText(text, kind) {
  const t = String(text || '').replace(/\s+/g, ' ');
  return (kind === 'comment' ? COMMENT_RE : DM_RE).test(t);
}

// Identity card and bank card numbers are never stored, even when a buyer types them.
export function cleanText(text) {
  return String(text || '')
    .replace(/(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g, '[nombor]')
    .replace(/(?<!\d)\d{6}[ -]?\d{2}[ -]?\d{4}(?!\d)/g, '[nombor]')
    .trim()
    .slice(0, TEXT_MAX);
}

const str = (v, max = 200) => (v === undefined || v === null ? '' : String(v).slice(0, max));
const USERNAME = /^[A-Za-z0-9._]{1,30}$/;

// Instagram: the username (the same for a comment and a DM). Facebook: the platform's id.
function personKey(platform, username, id) {
  if (platform === 'instagram' && USERNAME.test(username || '')) return username.toLowerCase();
  return str(id, 120);
}

const isAuto = (text) => AUTO_TEXT_STARTS.some((s) => String(text || '').trim().startsWith(s));

// Only https links on the platforms' own sites are ever stored or shown.
export function safeLink(url) {
  try {
    const u = new URL(String(url));
    const ok = ['instagram.com', 'facebook.com', 'ig.me'].some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
    return u.protocol === 'https:' && ok && !u.username && !u.password && u.href.length <= 500 ? u.href : null;
  } catch {
    return null;
  }
}

/**
 * Read one Zernio (v1) webhook body. Returns null when there is nothing to do, else:
 *   { action: 'incoming', sellerId, platform, person, name, handle, kind, message, link,
 *     account_id, conversation_id, comment_id, post_id, zernioPostId }
 *   { action: 'replied', sellerId, platform, person, conversation_id, comment_id }
 *   { action: 'followup', sellerId, platform, person, conversation_id, account_id }  (no words)
 * sellerId = the Zernio profile's externalId, which we set to the seller's user id.
 */
export function readInboxEvent(type, ev) {
  if (!INBOX_EVENTS.includes(type) || !ev) return null;
  const sellerId = str(Array.isArray(ev.profiles) ? ev.profiles[0]?.externalId : '', 60);
  if (!sellerId) return null; // Drevo's own pages

  if (type === 'comment.received') {
    const c = ev.comment || {};
    const platform = str(ev.account?.platform || c.platform, 20);
    if (!INBOX_PLATFORMS.includes(platform)) return null;
    const a = c.author || {};
    if (a.isOwnAccount === true) {
      // The seller answered a comment (our automatic "sent to your DM" does not count).
      if (!c.parentCommentId || isAuto(c.text)) return null;
      return { action: 'replied', sellerId, platform, person: '', conversation_id: '', comment_id: str(c.parentCommentId) };
    }
    if (!isBuyingText(c.text, 'comment')) return null;
    const person = personKey(platform, a.username, a.id);
    if (!person) return null;
    const zid = str(c.postId || ev.post?.id, 24);
    return {
      action: 'incoming', sellerId, platform, person,
      name: str(a.name, 120), handle: str(a.username, 120), kind: 'comment', message: cleanText(c.text), link: null,
      account_id: str(ev.account?.accountId || ev.account?.id, 64), conversation_id: '', comment_id: str(c.id),
      post_id: str(c.platformPostId || ev.post?.platformPostId), zernioPostId: /^[a-f0-9]{24}$/i.test(zid) ? zid : '',
    };
  }

  const m = ev.message || {};
  const platform = str(m.platform || ev.account?.platform, 20);
  if (!INBOX_PLATFORMS.includes(platform)) return null;
  const conversation = str(m.conversationId || ev.conversation?.id);

  if (type === 'message.sent') {
    // Typed by the seller: in the platform's own app (null), Zernio's inbox or our API. Never a robot.
    if (![undefined, null, 'human', 'api'].includes(m.sentVia) || m.automationId || isAuto(m.text)) return null;
    const c = ev.conversation || {};
    return { action: 'replied', sellerId, platform, person: personKey(platform, c.participantUsername, c.participantId), conversation_id: conversation, comment_id: '' };
  }

  if (m.direction && m.direction !== 'incoming') return null;
  const s = m.sender || {};
  const person = personKey(platform, s.username, s.id);
  if (!person) return null;
  if (!isBuyingText(m.text, 'dm')) {
    return { action: 'followup', sellerId, platform, person, conversation_id: conversation, account_id: str(ev.account?.accountId || ev.account?.id, 64) };
  }
  return {
    action: 'incoming', sellerId, platform, person,
    name: str(s.name, 120), handle: str(s.username, 120), kind: 'dm', message: cleanText(m.text),
    link: platform === 'instagram' && USERNAME.test(s.username || '') ? `https://ig.me/m/${s.username}` : null,
    account_id: str(ev.account?.accountId || ev.account?.id, 64), conversation_id: conversation, comment_id: '',
    post_id: '', zernioPostId: '',
  };
}
