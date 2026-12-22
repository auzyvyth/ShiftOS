import { supabase } from '../supabaseClient';
import { startSiteFor } from '../utils/pageSite';

// START-LOOK (owner, 2026-12-11): give a seller's Premium page its starting look ONCE, the moment the page becomes
// Premium (signup on Premium, or a Lite seller starting the free trial). Everyone starts on the Showroom; a brand
// advisor also gets the advisor section order (`startSiteFor`, pageSite.js; 2026-12-22, was Recon for non-advisors). Only when nothing is saved yet: a look the seller set is never touched.
// set_my_page_site refuses a Lite page, so this only works once the account is Premium. Never throws, never blocks
// more than a few seconds: a failure just leaves the default look.
export async function applyStartLook(userId) {
  if (!userId) return;
  const run = (async () => {
    const { data: cur, error } = await supabase.from('profiles').select('page_site, new_car_brand').eq('id', userId).maybeSingle();
    if (error || !cur || cur.page_site) return;
    await supabase.rpc('set_my_page_site', { p_site: startSiteFor(cur.new_car_brand) });
  })().catch(() => {});
  await Promise.race([run, new Promise((r) => setTimeout(r, 4000))]);
}

// The id from a supabase.auth.getUser() answer, or null.
export const userIdOf = (res) => res?.data?.user?.id || null;
