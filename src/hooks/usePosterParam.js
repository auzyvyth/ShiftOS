import { useEffect, useRef } from "react";

// IDEA-62: `?poster=<listing id>` on a seller panel (from the Live report's
// "Make its loan poster") opens the Loan poster sheet for that car once the
// seller's own cars have loaded, then takes the parameter off the address so
// Back / a reload does not open it again. Only a car in the seller's own list
// opens: the id grants nothing (claim_loan_poster re-checks the car too).
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function usePosterParam(listings, open) {
  const wanted = useRef(undefined);
  if (wanted.current === undefined) {
    const id = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("poster") : null;
    wanted.current = id && UUID_RE.test(id) ? id : null;
  }
  useEffect(() => {
    const id = wanted.current;
    if (!id) return;
    const car = (listings || []).find((c) => c.id === id);
    if (!car) return;
    wanted.current = null;
    const params = new URLSearchParams(window.location.search);
    params.delete("poster");
    const qs = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
    open(car);
  }, [listings, open]);
}
