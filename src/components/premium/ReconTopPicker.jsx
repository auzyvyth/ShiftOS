import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { premiumDark as PD } from '../../theme/tokens';
import { cdnImg } from '../../utils/img';
import { coverObjectPosition } from '../../utils/coverFocus';
import { applyCarOrder } from '../../utils/liveMaths';
import { isStockCar, RECON_TOP_CARS } from '../../utils/reconPage';
import { useTranslation } from 'react-i18next';

// RECON-TOP (owner, 2026-12-11): which photos the Recon look's top slides through. A tick per car (all ticked by
// default; the page keeps the seller's #N order, set in Live > Arrange, so there is no second order list here) and
// one switch to put the cover photo first. Saved on tap with the page look (page_site.heroHide / heroCover, cleaned
// in pageSite.js); the rule for what shows is reconTopSlides (reconPage.js). Loads its own cars in its own query.
export default function ReconTopPicker({ userId, hide = [], cover = false, onSave }) {
  const { t } = useTranslation();
  const [cars, setCars] = useState(null);
  const [coverUrl, setCoverUrl] = useState(null);

  useEffect(() => {
    let off = false;
    Promise.all([
      supabase.from('car_listings').select('id, brand, model, year, variant, images, condition, is_recon, is_model_card, new_car_model_id')
        .or(`dealer_id.eq.${userId},assigned_to.eq.${userId}`).in('status', ['available', 'reserved'])
        .order('created_at', { ascending: false }).limit(60),
      supabase.from('profiles').select('cover_url, car_order').eq('id', userId).maybeSingle(),
    ]).then(([c, p]) => {
      if (off) return;
      const rows = (c.data || []).filter((x) => isStockCar(x) && Array.isArray(x.images) && x.images.some(Boolean));
      setCars(applyCarOrder(rows, p.data?.car_order));
      setCoverUrl(p.data?.cover_url || null);
    }, () => { if (!off) setCars([]); });
    return () => { off = true; };
  }, [userId]);

  const hidden = new Set(hide);
  const shownCount = (cars || []).filter((c) => !hidden.has(c.id)).length;
  const toggleCar = (id) => onSave({ heroHide: hidden.has(id) ? hide.filter((x) => x !== id) : [...hide, id] });
  const box = { background: PD.raised, borderRadius: PD.radius.row, padding: 12, marginTop: 12 };
  const sub = { margin: '4px 0 10px', fontSize: 12, lineHeight: 1.5, color: PD.textMuted };

  return (
    <div style={box}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: PD.text }}>{t('pageSite.topPhotos')}</p>
      <p style={sub}>{t('pageSite.topPhotosHint', { n: RECON_TOP_CARS })}</p>

      {/* The cover as the first slide. Off by default: a cover is a mood shot with no car to caption. */}
      <button type="button" role="switch" aria-checked={cover && !!coverUrl} disabled={!coverUrl} onClick={() => onSave({ heroCover: cover ? undefined : true })}
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 56, padding: 8, borderRadius: 12, border: 'none', background: PD.hover,
          color: PD.text, fontFamily: 'inherit', textAlign: 'left', cursor: coverUrl ? 'pointer' : 'default', opacity: coverUrl ? 1 : 0.6 }}>
        <span style={{ flex: 'none', width: 64, height: 40, borderRadius: 8, overflow: 'hidden', background: 'var(--sp-canvas,#0c0d10)' }}>
          {coverUrl && <img src={cdnImg(coverUrl, 200, 70)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: coverObjectPosition(coverUrl), display: 'block' }} />}
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{t('pageSite.topCover')}</span>
          <span style={{ display: 'block', fontSize: 11.5, color: PD.textMuted }}>{coverUrl ? t('pageSite.topCoverHint') : t('pageSite.topCoverNone')}</span>
        </span>
        <span aria-hidden="true" style={{ flex: 'none', width: 40, height: 24, borderRadius: 12, padding: 2, boxSizing: 'border-box', background: cover && coverUrl ? PD.text : PD.raised, transition: 'background .15s' }}>
          <span style={{ display: 'block', width: 20, height: 20, borderRadius: 10, background: cover && coverUrl ? PD.canvas || 'var(--sp-canvas,#0b0c0f)' : PD.textMuted, transform: `translateX(${cover && coverUrl ? 16 : 0}px)`, transition: 'transform .15s' }} />
        </span>
      </button>

      {cars === null ? (
        <p style={{ ...sub, marginTop: 10 }}>{t('pageSite.topLoading')}</p>
      ) : cars.length === 0 ? (
        <p style={{ ...sub, marginTop: 10 }}>{t('pageSite.topNoCars')}</p>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8, marginTop: 10 }}>
            {cars.map((c) => {
              const on = !hidden.has(c.id);
              const name = [c.year, c.brand, c.model].filter(Boolean).join(' ');
              return (
                <button key={c.id} type="button" role="checkbox" aria-checked={on} onClick={() => toggleCar(c.id)} aria-label={name}
                  style={{ position: 'relative', padding: 0, borderRadius: 10, border: 'none', overflow: 'hidden', cursor: 'pointer', background: PD.hover, fontFamily: 'inherit', textAlign: 'left' }}>
                  <img src={cdnImg(c.images.find(Boolean), 240, 65)} alt="" loading="lazy" style={{ display: 'block', width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', opacity: on ? 1 : 0.35 }} />
                  <span style={{ position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: on ? PD.text : 'rgba(0,0,0,.55)', color: on ? (PD.canvas || 'var(--sp-canvas,#0b0c0f)') : '#fff', boxShadow: on ? 'none' : 'inset 0 0 0 2px rgba(255,255,255,.7)' }}>
                    {on && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span style={{ display: 'block', padding: '5px 7px 6px', fontSize: 11, fontWeight: 600, color: on ? PD.text : PD.textMuted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                </button>
              );
            })}
          </div>
          <p style={{ ...sub, margin: '10px 0 0' }}>
            {shownCount === 0 && !(cover && coverUrl) ? t('pageSite.topNoneTicked')
              : shownCount > RECON_TOP_CARS ? t('pageSite.topOverCap', { n: RECON_TOP_CARS })
                : t('pageSite.topOrder')}
          </p>
        </>
      )}
    </div>
  );
}
