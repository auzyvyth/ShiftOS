// HeaderAccountButton: the signed-in user's round profile picture in the marketplace header.
//
// Shown by:   src/components/MarketplaceHeader.jsx (right side of the bar, every width),
//             only when someone is signed in. Signed out, the header shows "Log Masuk" instead.
// Reads:      nothing itself. MarketplaceHeader already reads the user's own `profiles` row
//             (role, plan, full_name, avatar_url) to decide where the account link goes, and passes
//             the picture + name in. No extra query, no database change.
// Tapping:    goes to the same place the old "Papan Pemuka" / "Akaun Saya" link went
//             (routeForProfile in src/hooks/useRoleRedirect.js): a seller's panel or a buyer's /account.
// Fallbacks:  photo -> the first letter of the name (or email) -> a plain person icon.
//             A photo that fails to load (an old Google picture link) drops to the letter.
// Design:     white fill, the colour is on the border only (owner rule: no tints, no pills, no badges).
//             CSS lives with the other header styles in MarketplaceHeader.jsx (.mh-acct*).
import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { initialFor } from '../utils/accountInitial';

export default function HeaderAccountButton({ to, label, avatarUrl, name, email, onClick }) {
  const [broken, setBroken] = useState(false);
  // A new picture (a different user signing in) gets a fresh try.
  useEffect(() => { setBroken(false); }, [avatarUrl]);

  const initial = initialFor(name, email);
  const showPhoto = !!avatarUrl && !broken;

  return (
    // <a href>, as the old account link was: the panels are separate bundles and
    // expect a full page load.
    <a href={to} className="mh-acct" aria-label={label} title={label} onClick={onClick}>
      <span className="mh-acct-ring" aria-hidden="true">
        {showPhoto ? (
          <img
            src={avatarUrl}
            alt=""
            width="32"
            height="32"
            // Google profile pictures refuse to load when a referrer is sent.
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
          />
        ) : initial ? (
          <span className="mh-acct-initial">{initial}</span>
        ) : (
          <User size={17} strokeWidth={2.2} />
        )}
      </span>
      <span className="mh-acct-label">{label}</span>
    </a>
  );
}
