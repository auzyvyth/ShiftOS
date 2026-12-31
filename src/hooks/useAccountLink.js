// Who is signed in, for the account icon: used by MarketplaceHeader and the showroom's own top
// row (listing/showroom/ShowroomTop.jsx). Reads the user's OWN `profiles` row, writes nothing.
import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { routeForProfile, isSellerRole, ROUTE_PROFILE_COLUMNS } from './useRoleRedirect';

export default function useAccountLink() {
  // Auth-aware header link. Signed-out → "Sign In". A business user (dealer/
  // salesman/…) → "Dashboard" to their panel. A buyer (session, no business role)
  // → "My Account" (/account). null = not logged in.
  // It also carries the user's own picture + name for the round account icon
  // (HeaderAccountButton): read from the same profiles row, no extra query.
  const [authLink, setAuthLink] = useState(null);

  useEffect(() => {
    let active = true;
    const resolve = async (session) => {
      if (!session?.user?.id) { if (active) setAuthLink(null); return; }
      const { data: profile } = await supabase
        // dealer_id + plan: a standalone salesman's home is /salesman-lite or
        // /salesman-premium, and the role on its own cannot tell you which.
        // full_name + avatar_url: the round account icon in the bar (HeaderAccountButton).
        .from('profiles').select(`${ROUTE_PROFILE_COLUMNS}, full_name, avatar_url`).eq('id', session.user.id).maybeSingle();
      if (!active) return;
      // One shared resolver decides the destination; only the WORDING differs
      // here. A buyer's home is /account and reads "My Account"; every business
      // role gets "Dashboard" to its own panel.
      // Picture: the profile photo first; a buyer who signed in with Google and
      // has no saved photo yet falls back to the Google picture on the session.
      const meta = session.user.user_metadata || {};
      setAuthLink({
        to: routeForProfile(profile),
        kind: isSellerRole(profile?.role) ? 'seller' : 'buyer',
        avatarUrl: (profile?.avatar_url || meta.avatar_url || meta.picture || '').toString().trim(),
        name: profile?.full_name || meta.full_name || meta.name || '',
        email: session.user.email || '',
      });
    };
    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    // Braces, not `=> resolve(s)`: never RETURN the promise to supabase. It
    // awaits this callback while holding the auth lock, and resolve() runs a
    // query that needs that lock -- so on a background token refresh the tab
    // deadlocked and every later request (showroom search included) never
    // left the browser. The query runs after the callback returns instead.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => { resolve(s); });
    // One Tap corrects a fresh signup's role AFTER SIGNED_IN fires; it dispatches
    // this once the profile is a real 'buyer' so the link flips from the stale
    // "Dashboard" to "My Account" without a page reload.
    const reResolve = () => supabase.auth.getSession().then(({ data }) => resolve(data.session));
    window.addEventListener('drevo:auth-refreshed', reResolve);
    return () => { active = false; subscription.unsubscribe(); window.removeEventListener('drevo:auth-refreshed', reResolve); };
  }, []);

  return authLink;
}
