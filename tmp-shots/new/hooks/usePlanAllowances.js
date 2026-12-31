// LITE-TASTE (owner, 2026-12-21): what the signed-in seller has left of the small Premium allowances on Lite.
// Reads ONE DB function, my_plan_allowances() (migration 20261226a_lite_allowances.sql):
//   { premium, quote_limit, quotes_used, quotes_left, resets_at, find_me_head_start_min }
// The numbers (3 quotes a month, 60 minutes Find me head start) live only in the DB
// (lite_quote_monthly_limit(), find_me_premium_head_start()); never copy them into the app.
//
// Returns null until loaded, and stays null when the function is missing (migration not applied yet):
// every Lite surface that uses this hides itself on null, so nothing new shows before the DB is ready.
// Used by: components/premium/LiteAllowanceNote.jsx, chat/send/sellerForms.jsx (QuoteForm),
//          pages/salesmanLite/LiteQuoteSheet.jsx, pages/FindMePage.jsx.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient.js';
export function usePlanAllowances(enabled = true) {
    const [data, setData] = useState(null);
    const reload = useCallback(async () => {
        if (!enabled) {
            setData(null);
            return;
        }
        try {
            const { data: d, error } = await supabase.rpc('my_plan_allowances');
            setData(error || !d ? null : d);
        }
        catch {
            setData(null);
        }
    }, [enabled]);
    useEffect(() => { reload(); }, [reload]);
    return { allowance: data, reload };
}
// When a Lite salesman may answer a Find me request: posted time + the head start. null = may answer now.
export function findMeOpensAt(post, allowance) {
    const mins = Number(allowance?.find_me_head_start_min) || 0;
    if (!mins || !post?.created_at || post.i_replied)
        return null;
    const at = new Date(new Date(post.created_at).getTime() + mins * 60000);
    return at > new Date() ? at : null;
}
// Server error code for a Lite seller whose monthly quotes are used up (raised by _quote_gate).
export const isLiteQuoteLimit = (err) => String(err?.message || err || '').includes('lite_quote_limit');
