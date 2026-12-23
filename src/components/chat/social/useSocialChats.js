// OMNICHAT (2026-12-23): the seller's Facebook / Instagram buyers, for the Chat tab's list.
//
// Used by: src/components/chat/SellerInbox.jsx (Salesman Premium, Chat tab).
// Reads: social_leads joined to its lead and car (the seller's own rows only, RLS; migrations
// 20261231a, 20270101a). No message history: that is read from Zernio when a chat is opened
// (SocialThread.jsx). Before the migration is applied the read fails and the list is empty.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../../supabaseClient';

const SELECT = 'id, lead_id, platform, kind, handle, message, link, last_at, '
  + 'leads(buyer_name, stage, last_contacted_at, is_deleted, car_listings(year, brand, model, images))';

export function toChat(row) {
  const lead = row.leads;
  const car = lead?.car_listings;
  return {
    id: row.id,
    platform: row.platform,
    kind: row.kind,
    handle: row.handle,
    link: row.link,
    message: row.message,
    stage: lead?.stage || null,
    at: row.last_at,
    name: lead?.buyer_name || (row.handle ? `@${row.handle}` : ''),
    car: car ? [car.year, car.brand, car.model].filter(Boolean).join(' ') : '',
    photo: car?.images?.[0] || null,
    unanswered: !lead?.last_contacted_at || Date.parse(lead.last_contacted_at) < Date.parse(row.last_at),
  };
}

export default function useSocialChats(sellerId) {
  const [chats, setChats] = useState([]);

  const reload = useCallback(async () => {
    if (!sellerId) return;
    const { data, error } = await supabase.from('social_leads').select(SELECT)
      .eq('seller_id', sellerId).order('last_at', { ascending: false }).limit(100);
    if (!error) setChats((data || []).filter((r) => r.leads && !r.leads.is_deleted).map(toChat));
  }, [sellerId]);

  useEffect(() => {
    if (!sellerId) return undefined;
    reload();
    const tick = () => { if (document.visibilityState === 'visible') reload(); };
    const timer = window.setInterval(tick, 60000);
    window.addEventListener('focus', tick);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', tick); };
  }, [sellerId, reload]);

  return { chats, reload };
}
