// CHAT-SEND: what the + sheet needs to know about the open thread.
//   leadId       the lead a loan check is made on (set by chat_after_message on the buyer's first message)
//   listingId    the car the chat is about (listing chats); first in the quote's car list
//   subjectModel the model the chat is about, so the matching brand deal comes first
//   carLabel / carPrice  the chat's own car (listing chats), a starting point for the loan check's price
//   userId       the signed-in seller (their own brand deals)
// Read once per thread, through RLS (chat_threads_participant_select). Find me threads take their model from
// chat_post_subjects, because sellers cannot read find_me_posts. Sellers only: the buyer's sheet needs none of this.
import { useEffect, useState } from 'react';
import { supabase } from '../../../supabaseClient';

// `refresh`: ChatThread passes the message count while there is no lead yet, so the lead shows up once the buyer
// writes; after that it passes 0 and nothing is read again.
export default function useThreadInfo(threadId, role, refresh = 0) {
  const [info, setInfo] = useState({ leadId: null, listingId: null, subjectModel: null, userId: null, carLabel: null, carPrice: null });
  useEffect(() => {
    let live = true;
    if (!threadId || role !== 'seller') return undefined;
    (async () => {
      const [{ data: { user } }, { data: th }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('chat_threads').select('lead_id, listing_id, find_me_post_id').eq('id', threadId).maybeSingle(),
      ]);
      let model = null; let carLabel = null; let carPrice = null;
      if (th?.listing_id) {
        const { data: car } = await supabase.from('car_listings').select('year, brand, model, variant, selling_price').eq('id', th.listing_id).maybeSingle();
        model = car?.model || null;
        carLabel = car ? [car.year, car.brand, car.model, car.variant].filter(Boolean).join(' ') : null;
        carPrice = Number(car?.selling_price) > 0 ? Number(car.selling_price) : null;
      } else if (th?.find_me_post_id) {
        const { data: subj } = await supabase.rpc('chat_post_subjects', { p_thread_ids: [threadId] });
        model = subj?.[0]?.model || null;
      }
      if (live) setInfo({ leadId: th?.lead_id || null, listingId: th?.listing_id || null, subjectModel: model, userId: user?.id || null, carLabel, carPrice });
    })().catch((e) => console.error('useThreadInfo:', e));
    return () => { live = false; };
  }, [threadId, role, refresh]);
  return info;
}
