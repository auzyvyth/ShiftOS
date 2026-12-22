// MKT-OVERVIEW (2026-12-21): every read behind Console > Marketplace > Overview, in one place.
//
//   get_marketplace_overview   NEW (migration 20261225a): visitors per page, channel, share tag,
//                              seller, day; stock; the fix list. Until the migration runs this
//                              answers "function not found" and the tab says so (`notLive`).
//   get_marketplace_search     MET-1 (was in the old Funnel tab): searches, "found no car".
//   get_marketplace_top        (was in Funnel): most viewed cars, busiest storefronts.
//   get_landing_page_visits    (was in Funnel): the DrevoOS sign-up pages.
//   platform_traffic_by_seller TRACK-REAL (was the Traffic tab): engaged / bounced per seller.
//   get_assistant_failure_summary  ASK-5: how often the marketplace assistant failed a buyer.
//
// All are superadmin-only database functions, read through the console's own session
// (platformClient). Never swap one for a plain table read: several tables here are
// owner-only RLS and would come back EMPTY WITH NO ERROR for a superadmin.
import { useCallback, useEffect, useState } from "react";
import { platformClient as supabase } from "../../../lib/platformClient";

const missing = (e) => !!e && (e.code === "PGRST202" || e.code === "42883" || /could not find the function/i.test(e.message || ""));

export function useOverviewData(days) {
  const [state, setState] = useState({ loading: true });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    const to = new Date();
    const from = new Date(to.getTime() - days * 86400000);
    const range = { p_from: from.toISOString(), p_to: to.toISOString() };
    Promise.all([
      supabase.rpc("get_marketplace_overview", range),
      supabase.rpc("get_marketplace_search", { ...range, p_limit: 8 }),
      supabase.rpc("get_marketplace_top", { ...range, p_limit: 8 }),
      supabase.rpc("get_landing_page_visits", range),
      supabase.rpc("platform_traffic_by_seller", range),
      supabase.rpc("get_assistant_failure_summary", { p_days: days }),
    ]).then(([ov, search, top, landing, traffic, assistant]) => {
      if (!alive) return;
      setState({
        loading: false,
        notLive: missing(ov.error),
        error: ov.error && !missing(ov.error) ? ov.error.message : null,
        ov: ov.error ? null : ov.data,
        search: search.error ? null : search.data,
        top: top.error ? null : top.data,
        landing: landing.error ? null : landing.data,
        traffic: traffic.error ? [] : traffic.data || [],
        assistant: assistant.error ? null : assistant.data,
        at: new Date(),
      });
    }).catch((e) => { if (alive) setState({ loading: false, error: e?.message || "Could not load" }); });
    return () => { alive = false; };
  }, [days, tick]);

  return [state, reload];
}
