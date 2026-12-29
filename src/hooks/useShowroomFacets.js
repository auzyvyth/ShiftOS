// Live counts for the showroom filters ("SUV (36)", "Show 77 cars", "Remove Sedan: 12 cars").
//
// ONE small read per page scope: every live car the page could show, with only the columns a
// filter tests (FACET_FIELDS), and the search words already applied on the server. Every count
// after that is worked out in the browser with matches() from src/utils/showroomFilters.js, the
// same rule the grid's query is built from, so a tap never costs a database call.
//
// - Kept per scope (marketplace, or one dealer's site) + search words, for the page's life.
//   refresh() reloads it when it is older than a minute: call it when the panel opens, so a car
//   sold a while ago does not stay in the counts.
// - `degraded`: the read hit its row limit, so the counts would be short. Callers hide counts
//   then (the grid still works; it never depended on this).
// - Read through publicClient: a public read must never wait on the login lock.
import { useCallback, useEffect, useState } from 'react';
import { publicClient } from '../supabaseClient';
import { withTimeout } from '../config/marketplaceConfig';
import { FACET_FIELDS, applyScope, applySearch, facetCounts, countWhere } from '../utils/showroomFilters';
import { hasDriveColumn } from '../utils/driveColumn';

// PostgREST answers at most 1000 rows per request. Past it the counts are wrong, so say so.
export const FACET_ROW_LIMIT = 1000;
const WARN_AT = 800;
const FRESH_MS = 60 * 1000;

const cache = new Map(); // scopeKey -> { rows, at, degraded }
const inflight = new Map(); // scopeKey -> Promise

export function facetScopeKey({ isMarketplace, dealerId, q }) {
  return `${isMarketplace ? 'market' : `dealer:${dealerId || ''}`}|${(q || '').toLowerCase()}`;
}

async function load(scope, key) {
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    const fields = (await hasDriveColumn()) ? `${FACET_FIELDS},drivetrain` : FACET_FIELDS;
    let query = publicClient.from('public_car_listings').select(fields);
    query = applyScope(query, scope);
    query = applySearch(query, scope.q);
    const { data, error } = await withTimeout(query.range(0, FACET_ROW_LIMIT - 1));
    if (error) throw error;
    const rows = data || [];
    const degraded = rows.length >= FACET_ROW_LIMIT;
    if (rows.length >= WARN_AT && import.meta.env?.DEV) {
      console.warn(`[useShowroomFacets] ${rows.length} live cars in one read; counts break at ${FACET_ROW_LIMIT}. Move the counting to the database before then.`);
    }
    const entry = { rows, at: Date.now(), degraded };
    cache.set(key, entry);
    return entry;
  })();
  inflight.set(key, p);
  try { return await p; } finally { inflight.delete(key); }
}

// scope = { isMarketplace, dealerId, q }. `enabled` false = do nothing (e.g. tenant still loading).
export default function useShowroomFacets(scope, { enabled = true } = {}) {
  const { isMarketplace, dealerId, q } = scope;
  const key = facetScopeKey({ isMarketplace, dealerId, q });
  const [state, setState] = useState(() => ({ entry: cache.get(key) || null, error: null, loading: false }));

  const run = useCallback(async (force) => {
    const have = cache.get(key);
    if (have && !force) { setState({ entry: have, error: null, loading: false }); return; }
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const entry = await load({ isMarketplace, dealerId, q }, key);
      setState({ entry, error: null, loading: false });
    } catch (error) {
      // Keep the last good counts if there were any; a failed refresh is not "no cars".
      setState((s) => ({ entry: s.entry && cache.get(key) ? s.entry : null, error, loading: false }));
    }
  }, [key, isMarketplace, dealerId, q]);

  useEffect(() => { if (enabled) run(false); }, [enabled, run]);

  const refresh = useCallback(() => {
    const have = cache.get(key);
    if (!have || Date.now() - have.at > FRESH_MS) run(true);
  }, [key, run]);

  const rows = state.entry?.rows || null;
  return {
    rows,
    ready: !!rows && !state.entry.degraded,
    degraded: !!state.entry?.degraded,
    loading: state.loading,
    error: state.error,
    refresh,
    // Counts for every facet of the panel for these filters (null until loaded or when degraded).
    facets: (f) => (rows && !state.entry.degraded ? facetCounts(rows, f, { isMarketplace }) : null),
    // How many cars with these filters, leaving `skip` out, also passing `pred`.
    count: (f, opts = {}) => (rows && !state.entry.degraded ? countWhere(rows, f, { isMarketplace, ...opts }) : null),
  };
}
