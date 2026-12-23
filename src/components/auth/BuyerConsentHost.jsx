// Asks a signed-in buyer to agree to the Terms and Privacy Policy when their account has no agreement on record
// (PDPA). Mounted once in App.jsx; shows only on the pages a buyer uses, never on a dealer's own site.
//
// Why: Google One Tap, "Continue with Google" on /login and the magic link create a buyer account with no page of
// ours in between, so nothing was ever saved for them. The buyer sign-up form (tick) and the chat / save sign-in box
// (agreement line) save it themselves, so people from there never see this.
// Reads and writes: profiles.role, pdpa_consent, pdpa_consent_at (the buyer's own row). The box: BuyerConsentSheet.jsx.
// Wakes on: page change, and 'xdrive:auth-refreshed' (One Tap and the sign-in box send it once the profile is ready).
import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { isRealBuyer } from '../../lib/buyerAuth';
import { isSubdomain } from '../../hooks/useTenant';

const BuyerConsentSheet = lazy(() => import('./BuyerConsentSheet'));

// Not /login, /auth, /terms or /privacy: those must stay readable and usable without agreeing first.
const BUYER_PAGES = /^\/(?:$|(?:showroom|cars|used-cars|new-cars|deals|sales-advisors|compare|saved|find-me|account)(?:\/|$))/;

export default function BuyerConsentHost() {
  const { pathname } = useLocation();
  const onBuyerPage = BUYER_PAGES.test(pathname) && !isSubdomain();
  const [userId, setUserId] = useState(null); // the buyer who still has to agree
  const settled = useRef(null);               // the account already checked and fine

  const check = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!isRealBuyer(user)) { settled.current = null; setUserId(null); return; }
      if (settled.current === user.id) return;
      const { data, error } = await supabase.from('profiles').select('role, pdpa_consent').eq('id', user.id).maybeSingle();
      if (error || !data) return; // not ready yet: the next page or event checks again
      if (data.role === 'buyer' && data.pdpa_consent !== true) { setUserId(user.id); return; }
      settled.current = user.id;
      setUserId(null);
    } catch { /* offline: asked on the next page */ }
  }, []);

  useEffect(() => { if (onBuyerPage) check(); }, [onBuyerPage, pathname, check]);
  useEffect(() => {
    if (!onBuyerPage) return undefined;
    window.addEventListener('xdrive:auth-refreshed', check);
    return () => window.removeEventListener('xdrive:auth-refreshed', check);
  }, [onBuyerPage, check]);

  if (!userId || !onBuyerPage) return null;
  return (
    <Suspense fallback={null}>
      <BuyerConsentSheet userId={userId} onAgreed={() => { settled.current = userId; setUserId(null); }} />
    </Suspense>
  );
}
