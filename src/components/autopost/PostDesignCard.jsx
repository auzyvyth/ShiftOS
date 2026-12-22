// "Reka bentuk siaran" card inside Settings > Media sosial (POST-DESIGN, 2026-12-23).
//
// What it is: the seller picks ONE look for a normal post and ONE for a Story. Every post after
// that, by hand (SellerPostSheet) or automatic (the 15-minute sweep), uses it, until they change it
// (owner: "edit once, then post a lot more").
//   Normal post: Asal (the original look), 5 white designs, or the app's Showroom poster.
//   Story:       Asal, the 5 white designs, or the app's Story / Card posters (both 9:16).
// White designs post every photo: slide 1 = 1 photo + details, then 2 photos a slide.
//
// Shown by: SellerSocialSettings.jsx, under AutoPostCard.
// Reads: seller_autopost_settings.feed_design / story_design (own row, RLS) and the seller's newest
//        live car (for a real preview). Writes: only set_seller_post_design() (migration 20261229a).
//        Before that migration the read has no design columns and this card renders nothing.
// Pictures: thumbnails are fixed samples in public/post-designs/. The big preview is drawn by
//        api/_cards/post.js (?d=) from the seller's own newest car, so it is exactly what posts.
// Look: premiumDark tokens, no tint, no pill, no badge; the picked design has a red border.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { premiumDark as P } from '../../theme/tokens';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
const WHITE = ['galeri', 'spesifikasi', 'harga', 'pameran', 'pandu'];
// Must match FEED_DESIGNS / STORY_DESIGNS in supabase/functions/zernio-seller/publish.ts and the migration.
const FEED = ['asal', ...WHITE, 'showroom'];
const STORY = ['asal', ...WHITE, 'story', 'card'];

// The picture the server will post, for the preview.
function previewUrls(slug, design, story) {
  if (!slug) return [];
  const base = `/api/post-photo?car=${encodeURIComponent(slug)}&lang=ms`;
  if (design === 'asal') return [`${base}&i=0&cover=1${story ? '&story=1' : ''}`];
  if (['showroom', 'story', 'card'].includes(design)) return [`${base}&i=0&d=${design}`];
  if (story) return [`${base}&i=0&j=1&story=1&d=${design}`];
  return [`${base}&i=0&d=${design}`, `${base}&i=1&j=2&two=1&k=2&n=2&d=${design}`];
}

export default function PostDesignCard({ userId }) {
  const { t } = useTranslation();
  const [row, setRow] = useState(undefined); // undefined = loading, null = not available yet
  const [slug, setSlug] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;
    let dead = false;
    (async () => {
      const s = await supabase.from('seller_autopost_settings').select('*').eq('seller_id', userId).maybeSingle();
      if (dead) return;
      if (s.error || (s.data && !('feed_design' in s.data))) { setRow(null); return; } // migration not applied yet
      setRow({ feed_design: s.data?.feed_design || 'asal', story_design: s.data?.story_design || 'asal' });
      const c = await supabase.from('car_listings').select('slug, images').eq('dealer_id', userId)
        .in('status', ['available', 'active']).order('created_at', { ascending: false }).limit(5);
      if (!dead && !c.error) setSlug((c.data || []).find((x) => Array.isArray(x.images) && x.images.length >= 3)?.slug || c.data?.[0]?.slug || null);
    })();
    return () => { dead = true; };
  }, [userId]);

  if (!row) return null;

  const save = async (next) => {
    const prev = row;
    setRow(next); setSaving(true); setMsg(null);
    const { error } = await supabase.rpc('set_seller_post_design', { p_feed: next.feed_design, p_story: next.story_design });
    setSaving(false);
    if (error) { setRow(prev); setMsg({ bad: true, text: t('sellerSocial.design.saveFailed') }); return; }
    setMsg({ bad: false, text: t('sellerSocial.design.saved') });
  };

  const card = { padding: 18, background: P.card, borderRadius: P.radius.card };
  const strip = { display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6, marginTop: 8 };
  const tile = (on, tall) => ({
    flex: '0 0 auto', width: tall ? 84 : 104, padding: 4, borderRadius: 12, cursor: 'pointer', fontFamily: font,
    background: 'transparent', border: `2px solid ${on ? P.accent : P.line}`, color: on ? P.text : P.textSec, textAlign: 'center',
  });

  const row1 = (key, list, story) => (
    <div style={{ marginTop: 14 }}>
      <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: P.text }}>{t(`sellerSocial.design.${story ? 'story' : 'feed'}`)}</p>
      <div style={strip}>
        {list.map((d) => {
          const on = row[key] === d;
          return (
            <button key={d} type="button" disabled={saving} aria-pressed={on} onClick={() => !on && save({ ...row, [key]: d })} style={tile(on, story)}>
              <img src={`/post-designs/${d}-${story ? 'story' : 'feed'}.jpg`} alt="" loading="lazy"
                style={{ width: '100%', aspectRatio: story ? '9 / 16' : '4 / 5', objectFit: 'cover', borderRadius: 8, display: 'block' }} />
              <span style={{ display: 'block', marginTop: 6, fontSize: 11.5, fontWeight: on ? 600 : 500 }}>{t(`sellerSocial.design.name.${d}`)}</span>
            </button>
          );
        })}
      </div>
      {slug && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          {previewUrls(slug, row[key], story).map((u) => (
            <img key={u} src={u} alt={t('sellerSocial.design.previewAlt')} loading="lazy"
              style={{ width: story ? '45%' : '48%', borderRadius: 10, border: `1px solid ${P.line}`, display: 'block' }} />
          ))}
        </div>
      )}
    </div>
  );

  const feedNote = WHITE.includes(row.feed_design) ? 'slidesNote' : row.feed_design === 'showroom' ? 'posterNote' : null;
  return (
    <div style={card}>
      <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: P.text }}>{t('sellerSocial.design.title')}</p>
      <p style={{ margin: '4px 0 0', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t('sellerSocial.design.intro')}</p>
      {row1('feed_design', FEED, false)}
      {feedNote && <p style={{ margin: '8px 0 0', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t(`sellerSocial.design.${feedNote}`)}</p>}
      {row1('story_design', STORY, true)}
      {['story', 'card'].includes(row.story_design) && <p style={{ margin: '8px 0 0', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t('sellerSocial.design.posterNote')}</p>}
      <p style={{ margin: '10px 0 0', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t(slug ? 'sellerSocial.design.previewMine' : 'sellerSocial.design.previewNone')}</p>
      {msg && <p role="status" style={{ margin: '8px 0 0', fontSize: 12.5, color: msg.bad ? P.accentText : P.up }}>{msg.text}</p>}
    </div>
  );
}
