// Pieces shared by the festive home hero and the festive /deals page: the day/night switch, the fonts,
// a car (or the brand mark when there is no cut-out photo) and the Malay words for an offer figure.
// Every figure comes from live offers (pages/deals/useDeals.js); nothing is typed here.
import React, { useSyncExternalStore } from 'react';
import { Helmet } from 'react-helmet';
import { Moon, Sun } from 'lucide-react';
import { COPY } from './seasonCopy';
import { LOGOS } from '../../config/brandLogos';
import { cdnImg, isSeeThroughPhoto } from '../../utils/img';
import { rm } from '../../utils/newCars';
import { termsIn } from '../../utils/heroSlides';
import './festive.css';

// Day or night. The bright look is the default; the choice is remembered on the device.
const DARK_KEY = 'xd_festive_dark';
const listeners = new Set();
let dark = (() => { try { return localStorage.getItem(DARK_KEY) === '1'; } catch { return false; } })();
const subscribe = (cb) => { listeners.add(cb); return () => listeners.delete(cb); };
function setDark(v) {
  dark = v;
  try { localStorage.setItem(DARK_KEY, v ? '1' : '0'); } catch { /* blocked */ }
  listeners.forEach((cb) => cb());
}
export const useFestiveDark = () => useSyncExternalStore(subscribe, () => dark, () => false);

export function ThemeButton() {
  const on = useFestiveDark();
  return (
    <button type="button" className="fs-tool fs-theme" aria-pressed={on} aria-label="Tema malam" onClick={() => setDark(!on)}>
      {on ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

export const FestiveFont = ({ season }) => <Helmet><link rel="stylesheet" href={COPY[season].font} /></Helmet>;

// Console cut-outs sit on one 1200x900 frame ("-fit" files); this crops the empty band above the car.
const isFramed = (url) => /-fit\d*\.(webp|png)$/i.test(String(url || '').split(/[?#]/)[0]);

export function CarPic({ photo, brand, width = 480, eager }) {
  if (photo && isSeeThroughPhoto(photo)) {
    return <img className={isFramed(photo) ? 'fs-cut' : undefined} src={cdnImg(photo, width, 75)} alt="" loading={eager ? undefined : 'lazy'} />;
  }
  return <span className="fs-logo">{LOGOS[brand] && <img src={LOGOS[brand]} alt="" />}</span>;
}

// "Rebat hingga RM x", or gifts only.
export const offerLead = (m) => (m.rebate ? 'Rebat hingga' : 'Tiada rebat tunai');
export const offerAmount = (m) => (m.rebate ? rm(m.rebate) : 'HADIAH PERCUMA');

// When the top rebate is tied to a version (and its terms), say which: "up to" alone is not enough.
export function versionNote(m) {
  if (!m.version) return null;
  const [name, ...rest] = String(m.version.label).split(', ');
  const several = /^(\d+) versions$/.exec(name);
  const terms = rest.length ? termsIn('ms', rest.join(', ')) : null;
  return [several ? `pada ${several[1]} varian sahaja` : `pada ${name} sahaja`, terms].filter(Boolean).join(', ');
}
