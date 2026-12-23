// Where the "answer this buyer" button of a social lead goes (SOCIAL-INBOX). Pure, tested by
// `npm run test:socialinbox`. Used by src/components/leads/SocialLeadBox.jsx and
// src/components/chat/social/SocialThread.jsx.
import { safeLink } from '../../supabase/functions/_shared/socialInbox.js';

// Meta's own inbox: the fallback when there is no address for this exact person or post.
export const META_INBOX = 'https://business.facebook.com/latest/inbox/all';

/** row = { platform, kind: 'comment'|'dm', handle, link } -> { href, action: 'viewComment'|'reply' } */
export function socialReplyTarget(row) {
  const link = safeLink(row?.link);
  if (row?.kind === 'comment' && link) return { href: link, action: 'viewComment' };
  if (row?.kind === 'dm' && link) return { href: link, action: 'reply' };
  if (row?.platform === 'instagram' && /^[A-Za-z0-9._]{1,30}$/.test(row?.handle || '')) {
    return { href: `https://www.instagram.com/${row.handle}/`, action: 'reply' };
  }
  return { href: META_INBOX, action: 'reply' };
}
