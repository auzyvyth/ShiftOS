// On phones a popup owns a history entry; the caller hears about the pick only after that entry is
// gone, so a pick that changes the URL (the showroom sort) is not undone by the popup closing.
import { useCallback, useEffect, useRef } from 'react';
import { whenOverlaysSettled } from '../../hooks/useModalHistory';

export function useDeferredPick(open, deliver) {
  const pending = useRef(null);
  const latest = useRef(deliver);
  latest.current = deliver;

  useEffect(() => {
    if (open || !pending.current) return;
    const { value } = pending.current;
    pending.current = null;
    whenOverlaysSettled(() => latest.current(value));
  }, [open]);

  return useCallback((value) => { pending.current = { value }; }, []);
}
