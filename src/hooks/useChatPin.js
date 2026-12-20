import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

// CHAT-PIN: the card pinned at the top of one chat (src/components/chat/PinnedRequestCard.jsx).
//
// Where it connects:
//   ChatThread.jsx  ->  PinnedRequestCard  ->  this hook  ->  RPC chat_thread_pin(thread)
//   (supabase/migrations/20261221c_chat_thread_pin.sql)
//
// The function returns one row: kind 'find_me' (the buyer's Find me answers) or
// 'listing' (the car the enquiry started from), only to the two sides of the chat.
// Until that migration is applied the RPC does not exist: we return null quietly,
// so the chat looks exactly as it did before and nothing breaks.
export function useChatPin(threadId) {
  const [pin, setPin] = useState(null);

  useEffect(() => {
    let live = true;
    setPin(null);
    if (!threadId) return undefined;
    supabase.rpc('chat_thread_pin', { p_thread_id: threadId }).then(({ data, error }) => {
      if (!live) return;
      if (error) {
        // PGRST202 = function not found (migration not applied yet). Anything else is a real error.
        if (error.code !== 'PGRST202') console.error('chat_thread_pin:', error);
        return;
      }
      setPin(Array.isArray(data) ? data[0] || null : data || null);
    }, () => {});
    return () => { live = false; };
  }, [threadId]);

  return pin;
}
