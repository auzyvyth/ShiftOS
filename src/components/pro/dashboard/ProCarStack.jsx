// PRO-DASH, top right: the cars buyers look at most, as a looping stack of cards (two peek
// behind). Swipe sideways or tap on a phone, scroll or arrow keys on a desktop.
// `cars` = [{ car, views, taps }], already ranked (ProDashboardTab). No reads of its own.
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, Car } from 'lucide-react';
import InfoDot from './InfoDot';
import { W, chip, title } from './proTheme';

const HEIGHT = 170;
const PLACE = [{ top: 42, scale: 1 }, { top: 20, scale: 0.93 }, { top: 0, scale: 0.86 }];
const SWIPE_MS = 260;

export default function ProCarStack({ cars, onShare, onAnalytics, onAdd }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(null); // { i, dir } while a card slides out
  const stage = useRef(null);
  const drag = useRef(null);
  const swiped = useRef(false);
  const timer = useRef(null);
  const n = cars.length;
  const front = n ? index % n : 0;

  const step = (by) => {
    if (n < 2 || timer.current) return;
    setLeaving({ i: front, dir: by });
    timer.current = setTimeout(() => {
      timer.current = null;
      setIndex((v) => (((v + by) % n) + n) % n);
      setLeaving(null);
    }, SWIPE_MS);
  };
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => () => clearTimeout(timer.current), []);

  // Scrolling over the stack turns the cards instead of moving the page. React's own wheel
  // handler cannot stop the page, so it is attached by hand.
  useEffect(() => {
    const el = stage.current;
    if (!el || n < 2) return undefined;
    let sum = 0;
    let last = 0;
    const wheel = (e) => {
      e.preventDefault();
      sum += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(sum) < 40 || Date.now() - last < 420) return;
      last = Date.now();
      stepRef.current(sum > 0 ? 1 : -1);
      sum = 0;
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [n]);

  const down = (e) => { drag.current = e.clientX; swiped.current = false; };
  const up = (e) => {
    if (drag.current === null) return;
    const dx = e.clientX - drag.current;
    drag.current = null;
    if (Math.abs(dx) > 40) { swiped.current = true; step(dx < 0 ? 1 : -1); }
  };

  const depthOf = (i) => {
    const base = leaving ? (((front + leaving.dir) % n) + n) % n : front;
    return (i - base + n) % n;
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 14 }}>
        <h2 style={title}>{t('salesmanPremium.proDash.popular')}<InfoDot label={t('salesmanPremium.proDash.more')} text={t('salesmanPremium.proDash.popularInfo')} /></h2>
        <button type="button" onClick={onAdd} style={{ ...chip, background: 'rgba(255,255,255,0.14)', border: 'none' }}>{t('salesmanPremium.proDash.add')}</button>
      </div>

      {n === 0 ? (
        <button type="button" onClick={onAdd} style={{ width: '100%', height: HEIGHT, borderRadius: 18, border: `1px dashed ${W.sec}`, background: 'transparent', color: W.text, fontSize: 14, fontFamily: 'inherit', cursor: 'pointer' }}>
          {t('salesmanPremium.proDash.addFirst')}
        </button>
      ) : (
        <div ref={stage} role="group" aria-label={t('salesmanPremium.proDash.popular')} tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); } if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); } }}
          onPointerDown={down} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}
          onClick={() => { if (!swiped.current) step(1); swiped.current = false; }}
          style={{ position: 'relative', height: PLACE[0].top + HEIGHT, touchAction: 'pan-y', userSelect: 'none', cursor: n > 1 ? 'pointer' : 'default', overflow: 'hidden', borderRadius: 18 }}>
          {cars.map(({ car, views, taps }, i) => {
            const depth = depthOf(i);
            const out = leaving?.i === i;
            const shown = depth < 3;
            const place = PLACE[Math.min(depth, 2)];
            const isFront = depth === 0 && !out;
            return (
              <div key={car.id} className="pro-card" aria-hidden={!isFront}
                style={{
                  position: 'absolute', left: 0, right: 0, top: out ? PLACE[0].top : place.top, height: HEIGHT,
                  zIndex: out ? 10 : 5 - Math.min(depth, 4),
                  transform: out ? `translateX(${leaving.dir > 0 ? '-' : ''}108%)` : `scale(${place.scale})`,
                  transformOrigin: 'top center', opacity: out ? 0.2 : shown ? 1 : 0,
                  borderRadius: 18, border: '1px solid rgba(255,255,255,0.16)', overflow: 'hidden', color: W.text,
                  background: depth === 0 || out ? 'linear-gradient(135deg,#46322a 0%,#1e1510 100%)' : 'linear-gradient(135deg,#382820 0%,#1e1510 100%)',
                }}>
                {(out || depth === 0) && (
                  car.images?.[0]
                    ? <img src={car.images[0]} alt="" draggable={false} style={{ position: 'absolute', top: 0, right: 0, width: '58%', height: '100%', objectFit: 'cover', WebkitMaskImage: 'linear-gradient(90deg,transparent 0%,#000 45%)', maskImage: 'linear-gradient(90deg,transparent 0%,#000 45%)' }} />
                    : <Car size={44} color={W.muted} style={{ position: 'absolute', right: 36, top: 56 }} />
                )}
                <div style={{ position: 'absolute', left: 14, right: 14, top: 9, display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}>{car.brand}</span>
                  {!(out || depth === 0) && <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>{views.toLocaleString('en-MY')}</span>}
                </div>
                {(out || depth === 0) && (
                  <>
                    <span style={{ position: 'absolute', left: 14, top: 30, maxWidth: '62%', fontSize: 12, color: W.sec, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
                      {[car.year, car.model, car.variant].filter(Boolean).join(' ')}
                    </span>
                    <span style={{ position: 'absolute', left: 14, bottom: 44, fontSize: 11.5, color: W.sec }}>{t('salesmanPremium.proDash.views30')}</span>
                    <span style={{ position: 'absolute', left: 14, bottom: 10, fontSize: 28, fontWeight: 500, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{views.toLocaleString('en-MY')}</span>
                    <span style={{ position: 'absolute', right: 12, bottom: 12, padding: '4px 9px', borderRadius: 8, background: 'rgba(20,70,40,0.85)', color: W.green, fontSize: 11.5, fontWeight: 600 }}>
                      ↑ {t('salesmanPremium.proDash.taps', { n: taps })}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
        <button type="button" onClick={onAnalytics} style={{ ...chip, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'rgba(255,255,255,0.16)' }}>
          <ArrowDownRight size={15} />{t('salesmanPremium.proDash.analytics')}
        </button>
        <button type="button" disabled={!n} onClick={() => onShare(cars[front].car)} style={{ ...chip, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: W.orange, border: 'none', opacity: n ? 1 : 0.5 }}>
          <ArrowUpRight size={15} />{t('salesmanPremium.proDash.share')}
        </button>
      </div>
    </div>
  );
}
