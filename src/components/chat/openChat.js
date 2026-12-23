// CHAT-QUIET (2026-12-23): the chat on screen already shows a new message, so it does not ring too.
//
// Who registers: ChatThread.jsx, every open conversation (Drevo chat: its thread id; a Facebook /
//   Instagram chat: also the lead id, because those alerts point at the lead).
// Who asks:
//   - the pop-up toasts: SalesmanPremium, SalesmanLite, Salesmanpanel (quietForOpenChat);
//   - the phone alert: public/push-sw.js sends {type:'drevo-push-open?', tag} to the focused window
//     before showing it. Tags: 'snotif-<salesman_notifications id>' (the database trigger) and
//     'chat-<thread id>' (a seller's reply, to the buyer).
// "On screen" = the window is visible and focused and the chat is drawn. Nothing else is silenced.
import { supabase } from '../../supabaseClient';

const open = new Set(); // { threadId, leadId, el: () => node }

const looking = () => typeof document !== 'undefined' && document.visibilityState === 'visible' && document.hasFocus();
const drawn = (entry) => { const el = entry.el?.(); return !el || el.getClientRects().length > 0; };

export function isOnScreen(type, refId) {
  if (!refId || !looking()) return false;
  return [...open].some((c) => drawn(c) && (
    (type === 'chat_message' && c.threadId === refId) || (type === 'social_lead' && c.leadId === refId)
  ));
}

// A new salesman_notifications row: true = show no pop-up; the row is marked read, it was seen.
export function quietForOpenChat(n) {
  if (!n || !isOnScreen(n.type, n.ref_id)) return false;
  supabase.from('salesman_notifications').update({ is_read: true }).eq('id', n.id).then(() => {}, () => {});
  return true;
}

async function answer(tag) {
  if (!open.size || !looking()) return false;
  if (tag.startsWith('chat-')) return isOnScreen('chat_message', tag.slice(5));
  if (!tag.startsWith('snotif-')) return false;
  const { data } = await supabase.from('salesman_notifications').select('id, type, ref_id').eq('id', tag.slice(7)).maybeSingle();
  return quietForOpenChat(data);
}

let listening = false;
function listen() {
  if (listening || typeof navigator === 'undefined' || !navigator.serviceWorker) return;
  listening = true;
  navigator.serviceWorker.addEventListener('message', (e) => {
    const port = e.ports?.[0];
    if (e.data?.type !== 'drevo-push-open?' || !port) return;
    answer(String(e.data.tag || '')).then((yes) => port.postMessage(yes), () => port.postMessage(false));
  });
  navigator.serviceWorker.startMessages?.();
}

export function registerOpenChat(entry) {
  listen();
  open.add(entry);
  return () => { open.delete(entry); };
}
