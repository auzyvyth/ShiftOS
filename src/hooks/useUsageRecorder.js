// USAGE-PAGE: the ONE place that counts page opens and button taps for Console > Usage.
// Mounted once, inside the router (App.jsx <UsageRecorder />). How it connects:
//   public page   -> trackEvent 'route_view'   -> analytics_events  (cookie "Analytics" consent applies)
//   public button -> trackEvent 'feature_tap'  -> analytics_events  (metadata.f = the button)
//   dashboard tab -> record_usage('tab', ...)  -> usage_daily       (only sellers who said yes;
//   dashboard tap -> record_usage('tap', ...)  -> usage_daily        the database checks that)
// To count a new button, give it data-usage="name" and add the name in
// src/components/platform/usage/pages.js. Nothing else needs to change.
// route_view / feature_tap carry no seller or car, so no seller's own numbers move.
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { trackEvent } from "../utils/analytics";
import { usageTarget } from "../utils/usage";
import { storefrontSubdomain } from "../config/site";

const REPEAT_MS = 3000;
const recent = new Map();
let missing = false; // the database function is not there yet: stop asking for this visit

function record(kind, key) {
  if (missing) return;
  const id = `${kind}|${key}`;
  const now = Date.now();
  if (now - (recent.get(id) || 0) < REPEAT_MS) return;
  recent.set(id, now);
  supabase.rpc("record_usage", { p_kind: kind, p_key: key }).then(
    ({ error }) => { if (error && (error.code === "PGRST202" || error.code === "42883")) missing = true; },
    () => {},
  );
}

const publicRow = (metadata) => ({
  salesman_slug: null,
  dealer_id: null,
  metadata: storefrontSubdomain(window.location.hostname) ? { ...metadata, site: "store" } : metadata,
});

export default function UsageRecorder() {
  const { pathname } = useLocation();

  useEffect(() => {
    const target = usageTarget(pathname);
    if (!target) return;
    if (target.app === "public") trackEvent(null, "route_view", { page_path: pathname, ...publicRow({}) });
    else record("tab", `${target.app}:${target.key}`);
  }, [pathname]);

  useEffect(() => {
    // Capture phase: a button that stops the click (a card inside a link) is still counted.
    const onClick = (e) => {
      const el = e.target?.closest?.('[data-usage], a[href*="wa.me/"]');
      if (!el) return;
      const target = usageTarget(window.location.pathname);
      if (!target) return;
      // A plain wa.me link counts on a dashboard only: public WhatsApp taps are already 'whatsapp_click'.
      const key = el.dataset.usage || (target.app !== "public" ? "wa_link" : null);
      if (!key) return;
      if (target.app === "public") trackEvent(null, "feature_tap", publicRow({ f: key }));
      else record("tap", `${target.app}:${key}`);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
