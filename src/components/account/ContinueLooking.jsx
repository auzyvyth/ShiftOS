// "Continue looking" on /account: cars opened on this device and not saved yet.
// The list of ids stays on the device (REVISIT-1, utils/viewProgress.js); only cars
// still for sale are shown. Nothing to show = no section.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { publicClient } from '../../supabaseClient';
import { useViewProgress } from '../../hooks/useViewProgress';
import { CARD_COLS } from '../../hooks/useSavedCars';
import ShowroomCard from '../ShowroomCard';

const MAX_SHOWN = 3;

export default function ContinueLooking({ skipIds, ctaContext, isInCompare, compareFull, addToCompare, removeFromCompare }) {
  const { t } = useTranslation();
  const { list } = useViewProgress();
  const key = list.map((e) => e.id).filter((id) => !skipIds.has(id)).slice(0, 12).join(',');
  const [cars, setCars] = useState([]);

  useEffect(() => {
    const ids = key ? key.split(',') : [];
    if (!ids.length) { setCars([]); return; }
    let alive = true;
    publicClient.from('public_car_listings')
      .select(CARD_COLS)
      .in('id', ids)
      .in('status', ['available', 'reserved'])
      .then(({ data, error }) => {
        if (!alive || error) return;
        const rank = new Map(ids.map((id, i) => [id, i]));
        setCars((data || []).slice().sort((a, b) => rank.get(a.id) - rank.get(b.id)).slice(0, MAX_SHOWN));
      });
    return () => { alive = false; };
  }, [key]);

  if (!cars.length) return null;

  return (
    <section className="ac-section">
      <div className="ac-sec-head"><h2>{t('acct.continueTitle')}</h2></div>
      <div className="sc-grid">
        {cars.map((car) => (
          <ShowroomCard
            key={car.id} car={car} ctaContext={ctaContext}
            inCompare={isInCompare(car.id)} compareFull={compareFull}
            onCompare={() => (isInCompare(car.id) ? removeFromCompare(car.id) : addToCompare(car.id))}
          />
        ))}
      </div>
    </section>
  );
}
