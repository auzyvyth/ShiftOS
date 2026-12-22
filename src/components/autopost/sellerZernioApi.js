// Calls to the `zernio-seller` edge function: a seller's OWN social accounts (SELLER-SOCIAL step 1).
// Used by SellerSocialSettings.jsx (Settings > Media sosial) and SellerPostSheet.jsx (a car's
// "Siar ke media sosial"), both shown in Salesman Premium (src/pages/SalesmanPremium.jsx,
// src/pages/salesmanPremium/ListingsTab.jsx). Drevo's own pages use zernioApi.js instead.
// The server decides who may use it; `status` answers { allowed: false } for everyone else,
// and the app then shows nothing.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';

export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'tiktok'];

// Turns an edge-function failure into { data, err }.
export async function callSeller(body) {
  const { data, error } = await supabase.functions.invoke('zernio-seller', { body });
  if (!error) return { data, err: data?.error ? data : null };
  let j = null;
  try { j = await error.context.json(); } catch { /* not json */ }
  return { data: null, err: j || { error: 'network' } };
}

// The seller's words for a server error code: `sellerSocial.err.<code>` in en.json / ms.json.
export const explainSeller = (t, e) => {
  if (e?.error === 'text_rejected') return t('sellerSocial.err.text_rejected');
  return t(`sellerSocial.err.${e?.error}`, { defaultValue: t('sellerSocial.err.generic'), limit: e?.limit });
};

// One status read per panel open: { allowed, accounts[{platform,name,state}] } or null while loading.
// `reload()` after connect / disconnect.
export function useSellerSocial(enabled = true) {
  const [state, setState] = useState(null);
  const reload = useCallback(async () => {
    const { data, err } = await callSeller({ action: 'status' });
    setState(err || !data ? { allowed: false, failed: !!err } : data);
  }, []);
  useEffect(() => { if (enabled) reload(); }, [enabled, reload]);
  return [state, reload];
}
