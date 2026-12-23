// OMNICHAT (2026-12-23): the seller's Facebook / Instagram buyers, shaped like Drevo chat
// threads, so the Chat tab lists them in its normal rows.
//
// Used by: src/components/chat/SellerInbox.jsx (Salesman Premium, Chat tab) and
// src/pages/SalesmanPremium.jsx (useHasSocialChat, the lead drawer's Chat button).
// Reads: social_leads joined to its lead and car (the seller's own rows only, RLS; migrations
// 20261231a, 20270101a). No message history: that is read from Zernio when a chat is opened
// (useSocialThread.js). Before the migration is applied the read fails and the list is empty.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../../supabaseClient';
import { socialThreadId } from './useSocialThread';

const SELECT = 'id, lead_id, platform, handle, last_at, '
  + 'leads(buyer_name, stage, last_contacted_at, is_deleted, car_listings(year, brand, model, images))';

export function toThread(row) {
  const lead = row.leads;
  return {
    id: socialThreadId(row.id),
    social: row.platform,
    buyer_label: lead?.buyer_name || (row.handle ? `@${row.handle}` : row.platform),
    buyer_is_anon: true, // not a signed-up Drevo buyer, so no verified mark
    listing: lead?.car_listings || null,
    last_message_at: row.last_at,
    seller_unread: !lead?.last_contacted_at || Date.parse(lead.last_contacted_at) < Date.parse(row.last_at) ? 1 : 0,
    lead_id: row.lead_id,
    lead: lead ? { stage: lead.stage } : null,
  };
}

// Whether this lead has a Facebook / Instagram conversation behind it, so the lead drawer only
// shows Chat when there is one. A link enquiry can also say "facebook" without having one, and
// before the migration the read fails: both give false.
export function useHasSocialChat(leadId) {
  const [found, setFound] = useState(null);
  useEffect(() => {
    if (!leadId) return undefined;
    let dead = false;
    supabase.from('social_leads').select('id').eq('lead_id', leadId).limit(1)
      .then(({ data }) => { if (!dead) setFound(data?.length ? leadId : null); });
    return () => { dead = true; };
  }, [leadId]);
  return !!leadId && found === leadId;
}

export default function useSocialChats(sellerId) {
  const [threads, setThreads] = useState([]);

  const reload = useCallback(async () => {
    if (!sellerId) return;
    const { data, error } = await supabase.from('social_leads').select(SELECT)
      .eq('seller_id', sellerId).order('last_at', { ascending: false }).limit(100);
    if (!error) setThreads((data || []).filter((r) => r.leads && !r.leads.is_deleted).map(toThread));
  }, [sellerId]);

  useEffect(() => {
    if (!sellerId) return undefined;
    reload();
    const tick = () => { if (document.visibilityState === 'visible') reload(); };
    const timer = window.setInterval(tick, 10000);
    window.addEventListener('focus', tick);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', tick); };
  }, [sellerId, reload]);

  return { threads, reload };
}
