import React from 'react';
import { useTranslation } from 'react-i18next';
import { Radio } from 'lucide-react';

// FINDME-8 (owner, 21 Dec 2026): the ONE active signal for a buyer's Find me request that is still
// open. An icon (a live signal) plus, where there is room, the word "Aktif" in the same green.
// Owner's design rules: no pill, no badge, no tint. So: no background, no border, no padding box.
//
// Used by: the Assistant's Find me list (AssistantFeed.jsx via FindMeMatchesList), Lite's
// dashboard card (FindMeMatchesCard.jsx), the Enquiries lead cards (SalesmanPremium.jsx,
// SalesmanLite.jsx), the chat list (SellerInbox.jsx) and the pinned request card in a chat
// (PinnedRequestCard.jsx). What counts as active is decided in the database, not here
// (find_me_my_matches, find_me_my_threads, chat_thread_pin; see src/hooks/useFindMeActive.js).
//
// Props: color (the green of the panel it sits on), word (false = icon only, for tight rows).
export default function FindMeActive({ color = '#047857', word = true, size = 13, style }) {
  const { t } = useTranslation();
  const label = t('fmActive.title');
  return (
    <span role="img" aria-label={label} title={label} data-findme-active
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color, fontSize: 11.5, fontWeight: 600, lineHeight: 1, whiteSpace: 'nowrap', flexShrink: 0, ...style }}>
      <Radio size={size} strokeWidth={2.25} aria-hidden />
      {word && <span aria-hidden>{t('fmActive.word')}</span>}
    </span>
  );
}
