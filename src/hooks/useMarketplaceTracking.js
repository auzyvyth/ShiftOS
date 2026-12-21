import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { trackPageView } from "../utils/analytics";

/**
 * Tracks a marketplace page visit (page_view + page_exit with time_spent).
 * Pass condition=false to skip tracking (e.g. on dealer subdomains).
 *
 * MKT-OVERVIEW (2026-12-21): fires again when the PATH changes, so moving from
 * /deals to /deals/proton or from one brand hub to another inside the app is a
 * new page view (it used to count only the first page of the visit). Read by
 * get_marketplace_overview (Console > Marketplace > Overview).
 */
export function useMarketplaceTracking(condition = true) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!condition) return;
    const cleanup = trackPageView(supabase);
    return cleanup;
  }, [condition, pathname]);
}
