import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

// FINDME-8 (owner, 21 Dec 2026): which of this seller's Find me chats and leads are still ACTIVE,
// i.e. the buyer's request is open and not past its expiry. Drives the green active icon
// (src/components/findme/FindMeActive.jsx) on:
//   - Enquiries lead cards: SalesmanPremium.jsx / SalesmanLite.jsx renderLeadCard  -> leadIds
//   - the chat list: src/components/chat/SellerInbox.jsx                          -> threadIds
// The Assistant's Find me list does not use this: find_me_my_matches() only returns active requests.
//
// Where it connects: RPC find_me_my_threads() (migration 20261224a). Sellers cannot read
// find_me_posts themselves (RLS), so the rule lives in that function, never here.
// Before the migration is applied the RPC errors and every set stays empty: no icons, nothing breaks.
// One call per mount; `refreshKey` (e.g. the number of chats) re-reads when a new Find me chat appears.
const EMPTY = { threadIds: new Set(), leadIds: new Set(), postIds: new Set() };

export function useFindMeActive(enabled = true, refreshKey = 0) {
  const [state, setState] = useState(EMPTY);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    supabase.rpc('find_me_my_threads').then(({ data, error }) => {
      if (!alive || error) return;
      const next = { threadIds: new Set(), leadIds: new Set(), postIds: new Set() };
      (data || []).forEach((r) => {
        if (!r.active) return;
        next.threadIds.add(r.thread_id);
        if (r.lead_id) next.leadIds.add(r.lead_id);
        next.postIds.add(r.post_id);
      });
      setState(next);
    });
    return () => { alive = false; };
  }, [enabled, refreshKey]);

  return state;
}
