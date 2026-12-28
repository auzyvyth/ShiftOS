import { useState, useCallback, useEffect } from 'react';

const SS_KEY = 'drevo_compare';
export const MAX = 4;

// Guided "compare mode": set when a visitor lands on the empty Compare page and
// taps "Add cars". While active, the global CompareBar auto-opens the comparison
// once the visitor has picked the max number of cars.
export const COMPARE_MODE_KEY = 'drevo_compare_mode';

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(SS_KEY) || '[]'); } catch { return []; }
}

// ── Singleton store ──────────────────────────────────
// All hook instances share this state and get notified together.
let _state = readSession();
const _listeners = new Set();

function _setState(next) {
  _state = next;
  sessionStorage.setItem(SS_KEY, JSON.stringify(next));
  _listeners.forEach(fn => fn(next));
}
// ─────────────────────────────────────────────────────

export function useCompare() {
  const [compareIds, setCompareIds] = useState(_state);

  useEffect(() => {
    const handler = (next) => setCompareIds([...next]);
    _listeners.add(handler);
    return () => _listeners.delete(handler);
  }, []);

  const addToCompare = useCallback((id) => {
    if (_state.includes(id) || _state.length >= MAX) return;
    _setState([..._state, id]);
  }, []);

  const removeFromCompare = useCallback((id) => {
    _setState(_state.filter(x => x !== id));
  }, []);

  const isInCompare = useCallback((id) => _state.includes(id), [compareIds]);

  const clearCompare = useCallback(() => _setState([]), []);

  // Replace the whole tray (the compare page hands it the cars on screen).
  const setCompare = useCallback((ids) => _setState(ids.slice(0, MAX)), []);

  return { compareIds, addToCompare, removeFromCompare, isInCompare, clearCompare, setCompare };
}
