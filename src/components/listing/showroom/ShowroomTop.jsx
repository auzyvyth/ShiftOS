// What is left of the site header on /showroom (owner, 2026-12-30: "people just want to look for
// cars"): the logo (back to the front page), saved cars and account / sign in. Placed by
// CarListingPage: desktop = logo on the red rail + actions beside the search bar; phone = one row.
// Reads: the signed-in user's own profile (useAccountLink), saved cars on the device.
import React, { useState, useRef, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Heart, User } from 'lucide-react';
import { useSavedCars } from '../../../hooks/useSavedCars';
import useAccountLink from '../../../hooks/useAccountLink';
import HeaderAccountButton from '../../HeaderAccountButton';

const SavedCarsPanel = lazy(() => import('../../SavedCarsPanel'));

export function ShowroomLogo() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="shr-logo" aria-label={t('shell.homeAria')}>
      <img src="/drevo-logo.svg" alt="Drevo" width="688" height="120" />
    </Link>
  );
}

export function ShowroomActions() {
  const { t } = useTranslation();
  const authLink = useAccountLink();
  const { savedIds } = useSavedCars();
  const [open, setOpen] = useState(false);
  const used = useRef(false);
  if (open) used.current = true;
  const saved = savedIds.size;
  return (
    <div className="shr-acts">
      <button type="button" className="shr-act" aria-label={t('shell.savedAria')} onClick={() => setOpen(true)}>
        <Heart size={20} fill={saved ? '#c8102e' : 'none'} stroke={saved ? '#c8102e' : 'currentColor'} />
        {saved > 0 && <b>{saved}</b>}
      </button>
      {authLink ? (
        <HeaderAccountButton
          to={authLink.to}
          label={authLink.kind === 'seller' ? t('shell.dashboard') : t('shell.myAccount')}
          avatarUrl={authLink.avatarUrl}
          name={authLink.name}
          email={authLink.email}
        />
      ) : (
        <a href="/login" className="shr-act shr-signin" aria-label={t('shell.signIn')}>
          <User size={20} />
          <span>{t('shell.signIn')}</span>
        </a>
      )}
      {used.current && <Suspense fallback={null}><SavedCarsPanel open={open} onClose={() => setOpen(false)} /></Suspense>}
    </div>
  );
}
