import { useEffect } from "react";

// WA-LINK-1: `?lead=<id>` on a seller panel opens that lead's panel once, then the
// parameter is taken off the address so Back / a reload does not open it again.
// The lead itself is still read through RLS by the panel, so the id grants nothing.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useLeadParam(open) {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("lead");
    if (!id || !UUID_RE.test(id)) return;
    params.delete("lead");
    const qs = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
    open(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
