import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { useModalHistory } from '../../hooks/useModalHistory';
import { supabase, publicClient } from '../../supabaseClient';
import { findMePhotoUrl } from '../../utils/findMePhoto';

// Pieces every Find me screen shares (FINDME-4). Connects to:
//   - FindMePage.jsx (router + sheets), FindMeLanding.jsx, FindMeWizard.jsx, FindMeRequest.jsx
//   - profiles.role (who is looking), new_car_model_media (model photos for request rows)

export const SELLER_ROLES = ['dealer', 'owner', 'salesman'];

// Who is looking: drives which buttons a screen shows. Guests and anonymous
// guest-chat sessions can fill the form; only role='buyer' can post.
export function useViewer() {
  const [v, setV] = useState({ ready: false });
  useEffect(() => {
    let alive = true;
    const load = async (session) => {
      const user = session?.user;
      if (!user) { if (alive) setV({ ready: true }); return; }
      const { data: p } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
      if (!alive) return;
      const isAnon = !!user.is_anonymous;
      setV({
        ready: true, user, isAnon,
        isBuyer: !isAnon && p?.role === 'buyer',
        isSeller: !isAnon && SELLER_ROLES.includes(p?.role),
      });
    };
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((evt, session) => {
      if (evt === 'SIGNED_IN' || evt === 'SIGNED_OUT') load(session);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);
  return v;
}

// Model photos already shown on /new-cars (new_car_model_media), keyed "brand|model".
// A request has no photo of its own, so its row borrows the model's; none -> CarOutline.
let photoCache = null;
export function useModelPhotos() {
  const [map, setMap] = useState(photoCache || {});
  useEffect(() => {
    if (photoCache) return undefined;
    let alive = true;
    publicClient.from('new_car_model_media').select('brand, model, images').then(({ data }) => {
      const m = {};
      (data || []).forEach((r) => { if (r.images?.[0]) m[`${r.brand}|${r.model}`.toLowerCase()] = r.images[0]; });
      photoCache = m;
      if (alive) setMap(m);
    });
    return () => { alive = false; };
  }, []);
  return map;
}
// The picture for a request: the buyer's own photo (FINDME-5; the server sends car_photo only to
// the buyer and approved sellers), else the catalogue photo of that model, else null (outline).
export const photoFor = (map, p) => findMePhotoUrl(p?.car_photo)
  || (p?.brand && p?.model ? map[`${p.brand}|${p.model}`.toLowerCase()] : null) || null;

// Plain car drawings (no brand marks). kind: sedan | suv | mpv | hatchback | coupe | pickup.
const BODY_PATHS = {
  sedan: 'M4 16h40l-1.5-6-8-2.5-6-5.5H15L9 8.5 4 10z',
  hatchback: 'M4 16h40v-5l-7-3-6-6H14L8 8 4 10z',
  suv: 'M4 18h40v-7l-7-2.5-4-7H11L7 9 4 11z',
  mpv: 'M4 18h40v-6l-5-3-5-7H10L6 8 4 11z',
  coupe: 'M4 16h40l-2-5-10-3-6-5H17l-7 5-6 2z',
  pickup: 'M4 16h40v-6H27l-3-7H11L7 9 4 10z',
};
export function CarDrawing({ kind = 'sedan', color = '#374151', size = 48 }) {
  const d = BODY_PATHS[String(kind).toLowerCase()] || BODY_PATHS.sedan;
  const y = kind === 'suv' || kind === 'mpv' ? 19 : 17;
  return (
    <svg width={size} height={size * 0.5} viewBox="0 0 48 24" aria-hidden="true">
      <path d={d} fill={color} />
      <circle cx="13" cy={y} r="3.6" fill="#111827" /><circle cx="35" cy={y} r="3.6" fill="#111827" />
    </svg>
  );
}

export function Thumb({ src, kind }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="fm-thumb">
      {src && !broken
        ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
        : <CarDrawing kind={kind || 'sedan'} color="#9ca3af" size={56} />}
    </div>
  );
}

// grey: the quiet grey shield beside "Percuma untuk pembeli" on the landing.
export function ShieldIcon({ size = 16, grey = false }) {
  return (
    <svg width={size} height={size * 1.08} viewBox="0 0 24 26" aria-hidden="true">
      <path d="M12 1 22 5v7c0 6.5-4.3 11.2-10 13C6.3 23.2 2 18.5 2 12V5z" fill={grey ? '#6b7280' : '#16a34a'} />
      <path d="m7.5 13 3 3 6-6.5" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const initials = (name) => String(name || 'S').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export function Avatar({ src, name, size = 40 }) {
  const common = { width: size, height: size, borderRadius: '50%', flexShrink: 0, objectFit: 'cover' };
  if (src) return <img src={src} alt="" referrerPolicy="no-referrer" style={common} />;
  return (
    <div aria-hidden style={{ ...common, background: '#E7E3DB', color: '#6E6A63', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.38, fontWeight: 700 }}>
      {initials(name)}
    </div>
  );
}

// Bottom sheet for short asks (sign in, join as seller, reply, errors).
export function Sheet({ title, onClose, children }) {
  const { t } = useTranslation();
  useModalHistory(true, onClose);
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  return createPortal(
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(15,17,21,0.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title} className="fm"
        style={{ width: '100%', maxWidth: 520, maxHeight: '92vh', overflowY: 'auto', borderRadius: '18px 18px 0 0', padding: '20px 20px calc(24px + env(safe-area-inset-bottom, 0px))', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <h2 className="fm-h" style={{ fontSize: 20, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{title}</h2>
          <button onClick={onClose} aria-label={t('fm.close')} className="fmw-icon"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
