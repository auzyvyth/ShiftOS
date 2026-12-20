// CHAT-FLOWS: is the flows migration in, and how far has this thread's loan check got?
//
// One call, chat_loan_status(thread) (migration 20261223c_chat_card_flows.sql):
//   * the function exists      -> ready: true, the cards show their next-step buttons (card_reply)
//   * it does not exist yet    -> ready: false, every card draws as before (no buttons that the database would refuse)
//   * it answers {sent, opened, done} for the two sides of the thread only; never the answers or the DSR
//     (the seller still reads those from loan_checks, LoanCheckStatus in ChatCards.jsx).
// `tick` re-reads it (ChatThread passes the message count, so a new message refreshes the loan status).
import { useEffect, useState } from 'react';
import { supabase } from '../../../supabaseClient';

let known = null; // null = not checked yet; true / false once a call has answered

export default function useChatFlows(threadId, tick = 0) {
  const [state, setState] = useState({ ready: known === true, loan: null });
  useEffect(() => {
    let live = true;
    if (!threadId || known === false) return undefined;
    supabase.rpc('chat_loan_status', { p_thread_id: threadId }).then(({ data, error }) => {
      if (!live) return;
      if (error) {
        // PGRST202: the function is not there (migration not applied). Anything else: keep what we knew.
        if (/PGRST202|chat_loan_status/i.test(`${error.code} ${error.message}`)) known = false;
        setState((s) => ({ ...s, ready: known === true }));
        return;
      }
      known = true;
      setState({ ready: true, loan: data || null });
    }, () => {});
    return () => { live = false; };
  }, [threadId, tick]);
  return state;
}
