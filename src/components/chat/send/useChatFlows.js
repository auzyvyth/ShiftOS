// CHAT-FLOWS: is the flows migration in, and how far has this thread's loan check got?
//
// One call, chat_loan_status(thread) (migration 20261223c_chat_card_flows.sql):
//   * the function exists      -> ready: true, the cards show their next-step buttons (card_reply)
//   * it does not exist yet    -> ready: false, every card draws as before (no buttons that the database would refuse)
//   * it answers {sent, opened, done} for the two sides of the thread only; never the answers or the DSR
//     (the seller still reads those from loan_checks, LoanCheckStatus in ChatCards.jsx).
//
// LIVE (owner 2026-12-21: "This needs to update live"). New chat messages already arrive live (useChat.js). What
// does NOT come as a message is the buyer finishing the loan check on /semak-loan and the buyer opening a quote, so:
//   * `tick` (ChatThread passes the message count) re-reads on every new message;
//   * the window coming back into view (the buyer returning from the loan check page) re-reads at once;
//   * while a loan check is out and not finished, it re-reads every 15 seconds (one small call, only while the chat
//     is open and visible).
// `liveTick` goes up on every read, so the seller's DSR box and the quote's "opened" line re-read with it.
import { useEffect, useState } from 'react';
import { supabase } from '../../../supabaseClient';

let known = null; // null = not checked yet; true / false once a call has answered
const POLL_MS = 15000;

export default function useChatFlows(threadId, tick = 0) {
  const [state, setState] = useState({ ready: known === true, loan: null, liveTick: 0 });
  const [nudge, setNudge] = useState(0);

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
      setState((s) => ({ ready: true, loan: data || null, liveTick: s.liveTick + 1 }));
    }, () => {});
    return () => { live = false; };
  }, [threadId, tick, nudge]);

  // Back in view: re-read now.
  useEffect(() => {
    const again = () => { if (document.visibilityState === 'visible') setNudge((n) => n + 1); };
    document.addEventListener('visibilitychange', again);
    window.addEventListener('focus', again);
    return () => { document.removeEventListener('visibilitychange', again); window.removeEventListener('focus', again); };
  }, []);

  // A loan check is out and not finished: look again every 15 s while the chat is visible.
  const waiting = !!state.loan?.sent && !state.loan?.done;
  useEffect(() => {
    if (!waiting) return undefined;
    const id = setInterval(() => { if (document.visibilityState === 'visible') setNudge((n) => n + 1); }, POLL_MS);
    return () => clearInterval(id);
  }, [waiting]);

  return state;
}
