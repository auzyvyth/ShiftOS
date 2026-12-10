import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { getStorefrontUrl } from '../hooks/useTenant';
import NotFoundPage from './NotFoundPage';

export default function DealerSlugRedirect() {
  const { dealerSlug } = useParams();
  // 'checking' while we look the slug up; 'notfound' renders the 404 page so a
  // typo'd URL (e.g. /asdf) shows a real Page Not Found instead of silently
  // bouncing to the marketplace.
  const [state, setState] = useState('checking');

  useEffect(() => {
    let cancelled = false;
    const redirect = async () => {
      let sub = null;
      try {
        // Look up dealer by subdomain, then by page name (slug): a dealer's page name
        // can differ from its subdomain (slug "sentimas", subdomain "chew"), so
        // drevo.my/<page name> used to 404. Only a plain name is looked up.
        const key = String(dealerSlug || '').toLowerCase();
        if (/^[a-z0-9-]{1,63}$/.test(key)) {
          const { data: bySub } = await supabase
            .from('public_dealer_profiles')
            .select('subdomain')
            .eq('subdomain', key)
            .maybeSingle();
          sub = bySub?.subdomain || null;
          if (!sub) {
            const { data: bySlug } = await supabase
              .from('public_dealer_profiles')
              .select('subdomain')
              .eq('slug', key)
              .not('subdomain', 'is', null)
              .limit(1);
            sub = bySlug?.[0]?.subdomain || null;
          }
        }
      } catch (e) {
        sub = null;
      }
      if (cancelled) return;
      // Validate subdomain is alphanumeric/hyphens only before using in URL
      if (sub && /^[a-z0-9-]{1,63}$/.test(sub)) {
        window.location.href = getStorefrontUrl(sub);
      } else {
        setState('notfound');
      }
    };
    redirect();
    return () => { cancelled = true; };
  }, [dealerSlug]);

  if (state === 'notfound') return <NotFoundPage />;

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <p className="text-gray-400 text-sm">Loading...</p>
    </div>
  );
}
