// Is car_listings.drivetrain there yet? Migration 20270118a adds it. Until it has run, the
// drive-wheel filter and the listing form's field stay off, so nothing asks the database for a
// column it does not have. Once it has run they switch on by themselves.
// Reads: one row of public_car_listings, once per page load. Used by: the advanced search,
// the showroom, the filter counts and CarForm.
import { useEffect, useState } from 'react';
import { publicClient } from '../supabaseClient';

let known = null;    // true | false once an answer came back
let pending = null;

export function hasDriveColumn() {
  if (known !== null) return Promise.resolve(known);
  if (!pending) {
    pending = publicClient.from('public_car_listings').select('*').limit(1)
      .then(({ data, error }) => {
        pending = null;
        if (error || !data?.length) return false; // ask again next time
        known = 'drivetrain' in data[0];
        return known;
      }, () => { pending = null; return false; });
  }
  return pending;
}

// null while asking, then true or false.
export function useHasDrive(enabled = true) {
  const [has, setHas] = useState(known);
  useEffect(() => {
    if (!enabled || known !== null) { if (known !== null) setHas(known); return undefined; }
    let live = true;
    hasDriveColumn().then((v) => { if (live) setHas(v); });
    return () => { live = false; };
  }, [enabled]);
  return has;
}
