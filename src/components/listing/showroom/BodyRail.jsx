// The red side rail of /showroom (marketplace only, CarListingPage.jsx): "All cars", one tab per
// body type, and "New cars". A tab writes `body_type=` in the link; "New cars" opens the brand row
// (NewBrandRow) inside the panel. Desktop also carries the logo (top) and BM | EN (bottom),
// because the showroom has no header. Reads no table itself. Look: showroom.css.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { valLabel } from '../../../utils/valLabel';
import BodyIcon from '../../marketplace/BodyIcon';
import LanguageToggle from '../../LanguageToggle';
import { ShowroomLogo } from './ShowroomTop';

// The order the owner's mockup shows. Wagon is in the "More" panel, not on the rail.
const RAIL_TYPES = ['MPV', 'SUV', 'Sedan', 'Hatchback', 'Coupe', 'Pickup'];

export default function BodyRail({ picked, onPick, newOpen, onNew, showNew, isPhone }) {
  const { t } = useTranslation();
  const list = picked || [];
  const single = list.length === 1;
  const tab = (key, on, joined, icon, label, value) => (
    <button key={key} type="button" aria-pressed={on} className={`shr-tab${joined ? ' joined' : ''}`} onClick={() => onPick(value)}>
      <BodyIcon type={icon} />
      <span>{label}</span>
    </button>
  );
  return (
    <nav className="shr-rail" aria-label={t('lst.f.bodyType')}>
      <div className="shr-tabs">
        {!isPhone && <ShowroomLogo />}
        {tab('all', !list.length, !list.length, 'Sedan', t('shr.all'), '')}
        {RAIL_TYPES.map((b) => tab(b, list.includes(b), single && list[0] === b, b, valLabel('body', b), b))}
        {showNew && (
          <button type="button" className="shr-new" aria-pressed={newOpen} onClick={onNew}>{t('shr.newCars')}</button>
        )}
        {!isPhone && <LanguageToggle className="shr-lang" />}
      </div>
    </nav>
  );
}
