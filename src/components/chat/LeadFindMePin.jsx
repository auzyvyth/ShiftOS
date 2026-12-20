import React from 'react';
import { useChatPin } from '../../hooks/useChatPin';
import PinnedRequestCard from './PinnedRequestCard';
import { THEMES } from './ChatThread';

// CHAT-CRM: the buyer's Find me answers inside the LEAD panel, so the CRM shows the
// same budget, cash or loan, trade-in and timing the seller sees in the chat.
//
// Where it connects:
//   lead -> chat_threads.lead_id (written by the chat_after_message trigger when the
//   buyer's first message creates the lead) -> the panel already knows that thread
//   (threadByLead in SalesmanPremium / SalesmanLite, chatThread in LeadDrawer)
//   -> threadId here -> useChatPin -> RPC chat_thread_pin -> PinnedRequestCard.
//
// Only Find me leads show it: a car enquiry lead already shows its car in the panel.
// Nothing renders until migration 20261221c is applied, or when the lead has no chat.
// One RPC call when a lead panel opens, never per card in a list.
export default function LeadFindMePin({ threadId, theme = 'light' }) {
  const pin = useChatPin(threadId);
  if (!pin || pin.kind !== 'find_me') return null;
  return (
    <div style={{ margin: '0 -12px' }}>
      <PinnedRequestCard pin={pin} t={THEMES[theme] || THEMES.light} role="seller" />
    </div>
  );
}
