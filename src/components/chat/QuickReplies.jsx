import React from 'react';
import { useTranslation } from 'react-i18next';
import { CHAT_QUICK_REPLIES } from '../../config/chatQuickReplies';

// CHAT-QUICK: a row of reply buttons above the seller's message box.
//
// Where it connects:
//   text lives in src/config/chatQuickReplies.js (the one file to edit)
//   mounted in ChatThread.jsx, seller side only, never in read-only previews
//   onPick(text) -> ChatThread fills its draft and focuses the box. It does NOT send.
//
// Design (owner's rules): white fill, colour only on the border, no tint, no pill
// shape (radius 10). On the dark seller panels the fill stays the panel colour,
// with the same red border.
export default function QuickReplies({ t, kind, onPick, centre = null }) {
  const { t: tr, i18n } = useTranslation();
  const lang = String(i18n.language || 'ms').startsWith('en') ? 'en' : 'ms';
  const lines = CHAT_QUICK_REPLIES.filter((q) =>
    !(q.findMeOnly && kind !== 'find_me') && !(q.listingOnly && kind !== 'listing'));
  if (!lines.length) return null;
  const light = t.bg === '#fff';

  return (
    <div role="group" aria-label={tr('chatQuick.label')}
      style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '0 0 7px', scrollbarWidth: 'none', ...centre }}>
      {lines.map((q) => (
        <button key={q.id} type="button"
          // Keeps focus (and the phone keyboard) where it is, like the Send button.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(q[lang] || q.ms)}
          style={{
            flexShrink: 0, whiteSpace: 'nowrap', padding: '7px 11px', borderRadius: 10,
            border: '1.5px solid var(--sp-accent,#dc2626)', background: light ? '#fff' : 'transparent',
            color: light ? '#b91c1c' : t.text, fontSize: 12.5, fontWeight: 600,
            fontFamily: t.font, cursor: 'pointer',
          }}>
          {q[lang] || q.ms}
        </button>
      ))}
    </div>
  );
}
