import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { premiumDark as PD } from '../../theme/tokens';
import { compressImageFile, photoExt } from '../../utils/compressImage';
import { cdnImg } from '../../utils/img';
import { saveReason } from '../../utils/saveReason';

// Premium Settings > Logo on your car photos (PHOTO-MARK 2, owner 2026-12-09).
// The seller's logo goes top left on the FIRST photo of each of their cars, on the car
// page and the WhatsApp/Facebook preview (api/_cards/mark.js via get_photo_brand). Lite
// and a lapsed trial get the Drevo mark only; that rule lives in the database, not here.
// Saved as profiles.logo_url, the same field the Studio brand kit uses (one logo).
// Loads and saves in its own query, so the main Settings save can never fail on it.

const OWN = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/(avatars|car-images)\//;

export default function PhotoLogoCard({ userId, samplePhoto }) {
  const { t } = useTranslation();
  const tr = (k, fallback) => t(`salesmanPremium.settings.photoLogo.${k}`, { defaultValue: fallback });
  const [logo, setLogo] = useState(undefined); // undefined = loading, null = none
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    supabase.from('profiles').select('logo_url').eq('id', userId).maybeSingle()
      .then(({ data }) => { if (live) setLogo(OWN.test(data?.logo_url || '') ? data.logo_url : null); });
    return () => { live = false; };
  }, [userId]);

  const save = async (url) => {
    const { data, error } = await supabase.from('profiles').update({ logo_url: url }).eq('id', userId).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('not saved');
  };

  const onPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setMsg({ bad: true, text: tr('notImage', 'Pick an image file.') }); return; }
    setBusy(true); setMsg(null);
    try {
      // A logo with a see-through background stays see-through (WebP/PNG); others become JPEG.
      const blob = await compressImageFile(file, { maxDim: 800, quality: 0.9 });
      const path = `${userId}/photo-logo.${photoExt(blob)}`;
      const up = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: blob.type || 'image/jpeg' });
      if (up.error) throw up.error;
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path);
      const url = `${publicUrl}?t=${Date.now()}`;
      await save(url);
      setLogo(url);
      setMsg({ text: tr('saved', 'Saved. New shares show it straight away; a car page already opened today can take up to a day.') });
    } catch (err) {
      console.error('PhotoLogoCard save:', err);
      setMsg({ bad: true, text: `${tr('failed', 'Could not save your logo. Try again.')} ${saveReason(err, t)}` });
    }
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true); setMsg(null);
    try {
      await save(null);
      setLogo(null); setMsg({ text: tr('removed', 'Removed. Your photos show the Drevo mark only.') });
    } catch (err) {
      console.error('PhotoLogoCard remove:', err);
      setMsg({ bad: true, text: `${tr('failed', 'Could not save your logo. Try again.')} ${saveReason(err, t)}` });
    }
    setBusy(false);
  };

  const btn = { display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 14px', borderRadius: 10, background: PD.raised, border: 'none', color: PD.text, fontSize: 12.5, fontWeight: 600, cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit' };
  const photo = samplePhoto ? cdnImg(samplePhoto, 640, 70) : null;

  return (
    <div style={{ padding: 18, background: PD.card, borderRadius: PD.radius.card }}>
      <label style={{ fontSize: 11, color: PD.textMuted, display: 'block', marginBottom: 6 }}>{tr('title', 'Logo on your car photos')}</label>

      {/* What a buyer sees: the logo top left on the first photo, at the same 10% size as the server draws it. */}
      <div aria-hidden="true" style={{ position: 'relative', aspectRatio: '4 / 3', maxWidth: 360, borderRadius: PD.radius.row, overflow: 'hidden', background: photo ? `var(--sp-hover,#2a2d33) url("${photo}") center / cover` : 'linear-gradient(135deg,#3a3f47,#1d2025)' }}>
        {logo ? (
          <span style={{ position: 'absolute', left: '14%', top: '6%', width: '12%', padding: '1.2%', borderRadius: 6, background: 'rgba(255,255,255,.82)', display: 'flex' }}>
            <img src={logo} alt="" style={{ width: '100%', height: 'auto', display: 'block' }} />
          </span>
        ) : (
          <span style={{ position: 'absolute', left: '14%', top: '6%', padding: '4px 8px', borderRadius: 6, border: '1px dashed rgba(255,255,255,.5)', color: 'rgba(255,255,255,.8)', fontSize: 10.5 }}>
            {tr('slot', 'Your logo')}
          </span>
        )}
        {!photo && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,.45)', fontSize: 12 }}>{tr('sample', 'Your car photo')}</span>}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <button type="button" style={btn} disabled={busy || logo === undefined} onClick={() => inputRef.current?.click()}>
          <ImagePlus size={15} /> {busy ? tr('uploading', 'Saving...') : logo ? tr('change', 'Change logo') : tr('upload', 'Upload logo')}
        </button>
        {logo && (
          <button type="button" style={btn} disabled={busy} onClick={remove}>
            <Trash2 size={15} /> {tr('remove', 'Remove')}
          </button>
        )}
        <input ref={inputRef} type="file" accept="image/png,image/webp,image/jpeg" style={{ display: 'none' }} onChange={onPick} />
      </div>
      {msg && <p role="status" style={{ margin: '8px 0 0', fontSize: 11.5, color: msg.bad ? PD.accentText : PD.text }}>{msg.text}</p>}
      <p style={{ margin: '8px 0 0', fontSize: 10.5, color: PD.textMuted, lineHeight: 1.5 }}>
        {tr('hint', 'Shows small, top left, on the first photo of each car, on your car pages and when a car is shared on WhatsApp or Facebook. A PNG with a see-through background looks best. Your saved photos stay clean.')}
      </p>
    </div>
  );
}
