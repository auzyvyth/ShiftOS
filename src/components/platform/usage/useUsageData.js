// USAGE-PAGE: every read behind Console > Usage, in one place. All superadmin-only database
// functions through the console's own session (never a plain table read: owner-only RLS would
// return an empty list with no error).
//   get_usage_metrics          NEW (migration 20270123a): internal use, every page, button taps.
//                              Until the migration runs the page says so (`notLive`).
//   get_marketplace_overview   visitor totals and sources (same numbers as Marketplace > Overview)
//   get_platform_engagement    push alerts and home-screen installs
import { useEffect, useState } from "react";
import { platformClient as supabase } from "../../../lib/platformClient";

const missing = (e) => !!e && (e.code === "PGRST202" || e.code === "42883" || /could not find the function/i.test(e.message || ""));

export function useUsageData(days, tick) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let alive = true;
    setState({ loading: true });
    const to = new Date();
    const range = { p_from: new Date(to.getTime() - days * 86400000).toISOString(), p_to: to.toISOString() };
    Promise.all([
      supabase.rpc("get_usage_metrics", range),
      supabase.rpc("get_marketplace_overview", range),
      supabase.rpc("get_platform_engagement", range),
    ]).then(([usage, overview, app]) => {
      if (!alive) return;
      const errors = [usage, overview, app].map((r) => r.error).filter((e) => e && !missing(e)).map((e) => e.message);
      setState({
        loading: false,
        notLive: missing(usage.error),
        error: errors[0] || null,
        usage: usage.error ? null : usage.data,
        overview: overview.error ? null : overview.data,
        app: app.error ? null : app.data,
      });
    }).catch((e) => { if (alive) setState({ loading: false, error: e?.message || "Could not load" }); });
    return () => { alive = false; };
  }, [days, tick]);
  return state;
}
