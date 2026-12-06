// What the new home-page sections need that the profile lookup does not give the public
// (STOREFRONT phase D): the dealer's "What you get" ticks, their FAQ, and their team (name, photo,
// job title, page slug, has_whatsapp; never a number). ONE read per dealer per page load through
// get_storefront_extras (migration 20261206a), shared by the sections (module cache), only when
// one of them is drawn. publicClient: a public read never waits on a login.
import { useEffect, useState } from "react";
import { publicClient } from "../../../supabaseClient";
import { withTimeout } from "../../../config/marketplaceConfig";

const cache = new Map(); // subdomain -> Promise<extras>
const EMPTY = { included: null, faq: [], team: [] };

function load(sub) {
  if (!cache.has(sub)) {
    const p = withTimeout(publicClient.rpc("get_storefront_extras", { p_subdomain: sub }))
      .then(({ data, error }) => {
        if (error) throw error;
        return data && typeof data === "object" ? { ...EMPTY, ...data } : EMPTY;
      })
      .catch(() => {
        cache.delete(sub); // tried again on the next page load, never kept
        return EMPTY;
      });
    cache.set(sub, p);
  }
  return cache.get(sub);
}

// -> { included, faq, team }, or null while loading. A failed read = nothing to show.
export function useStorefrontExtras(sub) {
  const [v, setV] = useState(null);
  useEffect(() => {
    if (!sub) return undefined;
    let on = true;
    load(sub).then((r) => on && setV(r));
    return () => { on = false; };
  }, [sub]);
  return sub ? v : EMPTY;
}
