import React, { useCallback, useEffect, useState } from 'react';
import { useModalHistory } from '../hooks/useModalHistory';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { X, ArrowLeft, MapPin, Wallet, Users, Clock, Lock, Star } from 'lucide-react';
import MarketplaceHeader from '../components/MarketplaceHeader';
import MarketplaceFooter from '../components/MarketplaceFooter';
import ChatSheet from '../components/chat/ChatSheet';
import { supabase, publicClient } from '../supabaseClient';
import { CAR_DATA } from '../data/carData';
import { MY_STATES } from '../utils/locations';
import { YEARS, BODY_TYPES } from '../config/marketplaceConfig';
import { NEW_CAR_BRANDS, slugPart } from '../utils/newCars';
import { setPostAuthReturn } from '../lib/buyerAuth';
import {
  postTitle, postBudget, postPlace, postAge, postDaysLeft, findMeError, postTags,
  MAX_SELLERS_PER_POST, NOTE_MAX,
} from '../utils/findMe';

// "Find me" posts (FINDME-1). A buyer posts the car they want; approved
// dealers and agents answer "I have it", which opens a chat. /find-me is the
// board, /find-me/:id one post. Every rule (who may post, 5 sellers per post,
// the buyer staying anonymous until they reply) lives in the find_me_* DB
// functions — this page only renders their answers.
//
// FINDME-2 (2026-12-20, migration 20261221a):
//  - Posting needs the consent tick (p_contact_consent): a reply hands the seller the
//    buyer's name, phone and email (chat_after_message -> leads). The DB refuses without it.
//  - "Show my profile photo" (p_show_photo, off by default). The board RPCs return
//    buyer_avatar ONLY to an approved seller, never to anon or other buyers.
//  - The buyer's own post page lists who answered (get_find_me_replies): seller photo,
//    name, rating, a link to their page and to the chat (/account/messages?t=<thread>).
//  - Sellers are alerted by the DB (trg_find_me_alert_sellers -> bell + push), and see
//    matching posts on their dashboard (src/components/findme/FindMeMatchesCard.jsx).

const INK = '#111827', MUTED = '#6b7280', LINE = '#e5e7eb', RED = '#dc2626';
const GUTTER = 'clamp(20px, 4vw, 48px)';
const FONT = "'Outfit', system-ui, sans-serif";
const SHADOW = '0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.05)';
const SELLER_ROLES = ['dealer', 'owner', 'salesman'];

const btn = (primary) => ({
  flex: 1, minHeight: 42, padding: '10px 16px', borderRadius: 10, fontSize: 14, fontWeight: 700,
  fontFamily: FONT, cursor: 'pointer', textAlign: 'center', textDecoration: 'none',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  background: primary ? RED : '#fff', color: primary ? '#fff' : INK,
  border: primary ? `1px solid ${RED}` : `1px solid ${LINE}`,
});
const field = {
  width: '100%', boxSizing: 'border-box', minHeight: 42, padding: '10px 12px', borderRadius: 10,
  border: `1px solid ${LINE}`, background: '#fff', color: INK, fontSize: 15, fontFamily: FONT,
};
const label = { display: 'block', fontSize: 13, fontWeight: 600, color: INK, margin: '0 0 6px' };
const check = { display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14, color: INK, lineHeight: 1.5, cursor: 'pointer' };
const checkBox = { width: 20, height: 20, margin: '1px 0 0', flexShrink: 0, accentColor: RED, cursor: 'pointer' };

const initials = (name) => String(name || 'S').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// A face on both sides (FINDME-2). A missing photo is the usual case, so the
// initials fallback has to look intentional rather than broken.
function Avatar({ src, name, size = 40 }) {
  const common = { width: size, height: size, borderRadius: '50%', flexShrink: 0, objectFit: 'cover' };
  if (src) return <img src={src} alt="" referrerPolicy="no-referrer" style={common} />;
  return (
    <div aria-hidden style={{ ...common, background: '#E7E3DB', color: '#6E6A63', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.38, fontWeight: 700 }}>
      {initials(name)}
    </div>
  );
}

// Who is looking: drives which buttons a card shows.
function useViewer() {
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

function Sheet({ title, onClose, children }) {
  const { t } = useTranslation();
  useModalHistory(true, onClose);
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  return createPortal(
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,17,21,0.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}
        style={{ width: '100%', maxWidth: 520, maxHeight: '92vh', overflowY: 'auto', background: '#fff', borderRadius: '16px 16px 0 0', padding: '20px 20px 28px', boxSizing: 'border-box', fontFamily: FONT }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: INK, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{title}</h2>
          <button onClick={onClose} aria-label={t('fm.close')} style={{ width: 40, height: 40, borderRadius: '50%', border: 'none', background: '#F0EEE8', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <X size={18} color={INK} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// One-tap answer chips (FINDME-3). `value` null = nothing picked; tapping the
// picked chip again clears an optional answer.
function Chips({ options, value, onChange, required = false, label: lbl }) {
  return (
    <div role="radiogroup" aria-label={lbl} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([v, text]) => {
        const on = value === v;
        return (
          <button key={String(v)} type="button" role="radio" aria-checked={on}
            onClick={() => onChange(on && !required ? null : v)}
            style={{ minHeight: 40, padding: '8px 14px', borderRadius: 999, fontSize: 14, fontWeight: 600, fontFamily: FONT, cursor: 'pointer',
              background: on ? INK : '#fff', color: on ? '#fff' : INK, border: `1px solid ${on ? INK : LINE}` }}>
            {text}
          </button>
        );
      })}
    </div>
  );
}

// New-car brands, models and variants come from the official price list
// (new_car_models, the same rows /new-cars and /kalkulator-loan read). Used cars
// keep CAR_DATA. Loaded once, only when the buyer picks "New".
function useNewCarCatalogue(enabled) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!enabled || rows) return undefined;
    let alive = true;
    publicClient.from('new_car_models').select('brand, model, variant').eq('is_active', true)
      .then(({ data }) => { if (alive) setRows(data || []); });
    return () => { alive = false; };
  }, [enabled, rows]);
  return rows || [];
}

const uniq = (xs) => [...new Set(xs.filter(Boolean))];

function PostForm({ onClose, onPosted }) {
  const { t } = useTranslation();
  const [f, setF] = useState({
    condition: null, brand: '', model: '', variant: '', minYear: '', maxYear: '',
    budgetKind: 'cash', budget: '', state: '', note: '',
    pay: null, when: null, tradeIn: null, bodyType: null,
    consent: false, showPhoto: false,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const isNew = f.condition === 'new';
  const catalogue = useNewCarCatalogue(isNew);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value,
    ...(k === 'brand' ? { model: '', variant: '' } : {}), ...(k === 'model' ? { variant: '' } : {}) }));
  const pick = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  const brands = isNew ? uniq(catalogue.map((r) => r.brand)).sort() : Object.keys(CAR_DATA);
  const models = !f.brand ? [] : isNew
    ? uniq(catalogue.filter((r) => r.brand === f.brand).map((r) => r.model)).sort()
    : CAR_DATA[f.brand] || [];
  const variants = isNew && f.model ? uniq(catalogue.filter((r) => r.brand === f.brand && r.model === f.model).map((r) => r.variant)) : [];

  const submit = async (e) => {
    e.preventDefault();
    if (!f.condition) { setErr(t('fm.pickCond')); return; }
    if (!f.brand) { setErr(t('fm.pickBrand')); return; }
    if (!isNew && f.minYear && f.maxYear && Number(f.minYear) > Number(f.maxYear)) { setErr(t('fm.yearOrder')); return; }
    if (!f.consent) { setErr(t('fm.consentNeeded')); return; }
    setBusy(true); setErr('');
    const amount = f.budget ? Number(f.budget) : null;
    const { data, error } = await supabase.rpc('create_find_me_post', {
      p_brand: f.brand, p_model: f.model || null,
      p_min_year: !isNew && f.minYear ? Number(f.minYear) : null, p_max_year: !isNew && f.maxYear ? Number(f.maxYear) : null,
      p_max_budget: f.budgetKind === 'cash' ? amount : null, p_state: f.state || null, p_note: f.note.trim() || null,
      p_contact_consent: f.consent, p_show_photo: f.showPhoto,
      // FINDME-3 (migration 20261221b). The DB decides who gets the alert from p_condition.
      p_condition: f.condition, p_variant: isNew && f.variant ? f.variant : null,
      p_max_monthly: f.budgetKind === 'monthly' ? amount : null,
      p_pay_method: f.pay, p_buy_when: f.when, p_trade_in: f.tradeIn,
      p_body_type: !f.model ? f.bodyType : null,
    });
    setBusy(false);
    if (error) { setErr(findMeError(error)); return; }
    onPosted(data);
  };

  return (
    <Sheet title={t('fm.formTitle')} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 16 }}>
        <div>
          <p style={label}>{t('fm.condTitle')}</p>
          <Chips label={t('fm.condTitle')} required value={f.condition}
            onChange={(v) => setF((s) => ({ ...s, condition: v, brand: '', model: '', variant: '' }))}
            options={[['new', t('fm.condNew')], ['used', t('fm.condUsed')]]} />
        </div>
        {f.condition && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <label style={label} htmlFor="fm-brand">{t('fm.brand')}</label>
                <select id="fm-brand" style={field} value={f.brand} onChange={set('brand')}>
                  <option value="">{t('fm.choose')}</option>
                  {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div style={{ minWidth: 0 }}>
                <label style={label} htmlFor="fm-model">{t('fm.model')}</label>
                <select id="fm-model" style={field} value={f.model} onChange={set('model')} disabled={!f.brand}>
                  <option value="">{t('fm.anyModel')}</option>
                  {models.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              {isNew ? (
                variants.length > 0 && (
                  <div style={{ minWidth: 0, gridColumn: '1 / -1' }}>
                    <label style={label} htmlFor="fm-variant">{t('fm.variant')} <span style={{ color: MUTED, fontWeight: 400 }}>{t('fm.optional')}</span></label>
                    <select id="fm-variant" style={field} value={f.variant} onChange={set('variant')}>
                      <option value="">{t('fm.anyVariant')}</option>
                      {variants.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </div>
                )
              ) : (
                <>
                  <div style={{ minWidth: 0 }}>
                    <label style={label} htmlFor="fm-y1">{t('fm.yearFrom')}</label>
                    <select id="fm-y1" style={field} value={f.minYear} onChange={set('minYear')}>
                      <option value="">{t('fm.any')}</option>
                      {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <label style={label} htmlFor="fm-y2">{t('fm.yearTo')}</label>
                    <select id="fm-y2" style={field} value={f.maxYear} onChange={set('maxYear')}>
                      <option value="">{t('fm.any')}</option>
                      {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                </>
              )}
            </div>

            {!f.model && (
              <div>
                <p style={label}>{t('fm.bodyType')} <span style={{ color: MUTED, fontWeight: 400 }}>{t('fm.optional')}</span></p>
                <Chips label={t('fm.bodyType')} value={f.bodyType} onChange={pick('bodyType')}
                  options={BODY_TYPES.map((b) => [b, b])} />
              </div>
            )}

            <div>
              <p style={label}>{t('fm.budgetKind')} <span style={{ color: MUTED, fontWeight: 400 }}>{t('fm.optional')}</span></p>
              <Chips label={t('fm.budgetKind')} required value={f.budgetKind} onChange={pick('budgetKind')}
                options={[['cash', t('fm.budgetCash')], ['monthly', t('fm.budgetMonthly')]]} />
              <input aria-label={t('fm.budgetKind')} style={{ ...field, marginTop: 8 }} inputMode="numeric"
                placeholder={f.budgetKind === 'monthly' ? t('fm.monthlyPh') : t('fm.budgetPh')}
                value={f.budget} onChange={(e) => setF((s) => ({ ...s, budget: e.target.value.replace(/\D/g, '').slice(0, 8) }))} />
            </div>

            <div>
              <p style={label}>{t('fm.payTitle')}</p>
              <Chips label={t('fm.payTitle')} value={f.pay} onChange={pick('pay')}
                options={[['cash', t('fm.payCash')], ['loan', t('fm.payLoan')]]} />
            </div>

            <div>
              <p style={label}>{t('fm.whenTitle')}</p>
              <Chips label={t('fm.whenTitle')} value={f.when} onChange={pick('when')}
                options={[['this_month', t('fm.whenThisMonth')], ['3_months', t('fm.when3Months')], ['looking', t('fm.whenLooking')]]} />
            </div>

            <div>
              <p style={label}>{t('fm.tradeTitle')} <span style={{ color: MUTED, fontWeight: 400 }}>{t('fm.optional')}</span></p>
              <Chips label={t('fm.tradeTitle')} value={f.tradeIn} onChange={pick('tradeIn')}
                options={[[true, t('fm.yes')], [false, t('fm.no')]]} />
            </div>

            <div style={{ minWidth: 0 }}>
              <label style={label} htmlFor="fm-state">{t('fm.where')}</label>
              <select id="fm-state" style={field} value={f.state} onChange={set('state')}>
                <option value="">{t('fm.anywhereShort')}</option>
                {MY_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div>
              <label style={label} htmlFor="fm-note">{t('fm.anything')} <span style={{ color: MUTED, fontWeight: 400 }}>{t('fm.optional')}</span></label>
              <textarea id="fm-note" rows={3} maxLength={NOTE_MAX} style={{ ...field, resize: 'vertical' }}
                placeholder={t('fm.notePh')} value={f.note} onChange={set('note')} />
              <p style={{ margin: '4px 0 0', fontSize: 12, color: MUTED, textAlign: 'right' }}>{f.note.length}/{NOTE_MAX}</p>
            </div>
          </>
        )}
        <p style={{ margin: 0, fontSize: 13, color: MUTED, lineHeight: 1.5, display: 'flex', gap: 8 }}>
          <Lock size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <span style={{ minWidth: 0 }}>{t('fm.privacy')}</span>
        </p>
        {/* PDPA: the tick is required (create_find_me_post raises consent_required without it).
            The photo opt-in is off by default and only ever reaches approved sellers. */}
        <label style={check}>
          <input type="checkbox" checked={f.consent} style={checkBox}
            onChange={(e) => setF((s) => ({ ...s, consent: e.target.checked }))} />
          <span style={{ minWidth: 0 }}>{t('fm.consent')}</span>
        </label>
        <label style={check}>
          <input type="checkbox" checked={f.showPhoto} style={checkBox}
            onChange={(e) => setF((s) => ({ ...s, showPhoto: e.target.checked }))} />
          <span style={{ minWidth: 0 }}>{t('fm.showPhoto')}</span>
        </label>
        {err && <p role="alert" style={{ margin: 0, fontSize: 14, color: '#b91c1c' }}>{err}</p>}
        <button type="submit" disabled={busy} style={{ ...btn(true), opacity: busy ? 0.7 : 1 }}>{busy ? t('fm.posting') : t('fm.post')}</button>
      </form>
    </Sheet>
  );
}

// Guests and logged-out visitors: posting needs a real buyer account, because
// sellers' replies have to reach somebody after the tab closes.
function SignInPrompt({ viewer, onClose }) {
  const { t } = useTranslation();
  const go = (to) => { setPostAuthReturn(`${window.location.origin}/find-me?post=1`); window.location.href = to; };
  return (
    <Sheet title={t('fm.signInTitle')} onClose={onClose}>
      <p style={{ margin: '0 0 16px', fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>
        {t('fm.signInBody')}
      </p>
      {viewer.isAnon && (
        <p style={{ margin: '0 0 16px', fontSize: 13, color: MUTED, lineHeight: 1.5 }}>
          {t('fm.guestNote')}
        </p>
      )}
      <div style={{ display: 'grid', gap: 10 }}>
        <button style={btn(true)} onClick={() => go('/buyer-signup')}>{t('fm.createBuyer')}</button>
        <button style={btn(false)} onClick={() => go('/login?as=buyer')}>{t('fm.haveAccount')}</button>
      </div>
    </Sheet>
  );
}

function SellerJoinPrompt({ viewer, onClose }) {
  const { t } = useTranslation();
  return (
    <Sheet title={t('fm.haveTitle')} onClose={onClose}>
      <p style={{ margin: '0 0 16px', fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>
        {t('fm.sellersOnly')}
        {viewer.isBuyer ? t('fm.sellersOnlyBuyer') : ''}
      </p>
      <div style={{ display: 'grid', gap: 10 }}>
        <Link style={btn(true)} to="/for-salesmen">{t('fm.joinAgent')}</Link>
        <Link style={btn(false)} to="/shiftos">{t('fm.joinDealer')}</Link>
        {!viewer.user && <Link style={btn(false)} to="/login">{t('fm.sellerSignIn')}</Link>}
      </div>
    </Sheet>
  );
}

function ReplySheet({ post, onClose, onOpened }) {
  const { t } = useTranslation();
  const [msg, setMsg] = useState(t('fm.replyMsg', { title: postTitle(post) }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async () => {
    setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('find_me_reply', { p_post_id: post.id, p_message: msg.trim() });
    setBusy(false);
    if (error) { setErr(findMeError(error)); return; }
    onOpened(data);
  };
  return (
    <Sheet title={t('fm.replyTitle')} onClose={onClose}>
      <p style={{ margin: '0 0 12px', fontSize: 14, color: MUTED, lineHeight: 1.5 }}>
        {t('fm.replyNote')}
      </p>
      <textarea rows={4} maxLength={2000} style={{ ...field, resize: 'vertical' }} value={msg} onChange={(e) => setMsg(e.target.value)} />
      {err && <p role="alert" style={{ margin: '10px 0 0', fontSize: 14, color: '#b91c1c' }}>{err}</p>}
      <button onClick={send} disabled={busy || !msg.trim()} style={{ ...btn(true), width: '100%', marginTop: 14, opacity: busy ? 0.7 : 1 }}>
        {busy ? t('fm.sending') : t('fm.send')}
      </button>
    </Sheet>
  );
}

function Meta({ Icon, children }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#4b5563', minWidth: 0 }}>
      <Icon size={14} color={MUTED} style={{ flexShrink: 0 }} /> {children}
    </span>
  );
}

function PostCard({ post, detail = false, actions }) {
  const { t } = useTranslation();
  return (
    <article style={{ flex: detail ? 'none' : '1 1 280px', maxWidth: detail ? 'none' : 400, minWidth: 0, background: '#fff', border: `1px solid ${LINE}`, borderRadius: 16, boxShadow: SHADOW, padding: 20, display: 'flex', flexDirection: 'column', gap: 12, boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: MUTED }}>
        {post.buyer_avatar && !post.is_mine && <Avatar src={post.buyer_avatar} name="" size={24} />}
        <span>{t('fm.wanted')}</span>
        {post.is_mine && <span style={{ background: '#ECEAE4', color: INK, borderRadius: 4, padding: '2px 6px', letterSpacing: '0.06em' }}>{t('fm.yours')}</span>}
        <span style={{ marginLeft: 'auto', letterSpacing: 0, textTransform: 'none', fontWeight: 500 }}>{postAge(post.created_at)}</span>
      </div>
      <h3 style={{ margin: 0, fontSize: detail ? 24 : 18, fontWeight: 700, color: INK, lineHeight: 1.25 }}>{postTitle(post)}</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
        <Meta Icon={Wallet}>{postBudget(post)}</Meta>
        <Meta Icon={MapPin}>{postPlace(post)}</Meta>
      </div>
      {postTags(post).length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {postTags(post).map((tg, i) => (
            <span key={tg} style={{ fontSize: 12, fontWeight: 600, padding: '3px 9px', borderRadius: 999,
              background: i === 0 && post.buy_when === 'this_month' ? '#FEE2E2' : '#F0EEE8', color: i === 0 && post.buy_when === 'this_month' ? '#991B1B' : INK }}>{tg}</span>
          ))}
        </div>
      )}
      {post.note && (
        <p style={{ margin: 0, fontSize: 14, color: '#4b5563', lineHeight: 1.55, whiteSpace: 'pre-wrap', ...(detail ? {} : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }) }}>
          {post.note}
        </p>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
        <Meta Icon={Users}>{t('fm.answered', { n: post.reply_count, max: MAX_SELLERS_PER_POST })}</Meta>
        {detail && post.status === 'open' && <Meta Icon={Clock}>{t('fm.daysLeft', { n: postDaysLeft(post.expires_at) })}</Meta>}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 'auto', paddingTop: 4 }}>{actions}</div>
    </article>
  );
}

// The buyer's own post: who answered, with a face, a name and a rating, so the
// buyer can pick who to talk to (FINDME-2). get_find_me_replies only answers the
// post's own buyer. Rating = the seller's visible reviews, as on /s/:slug.
function Replies({ postId }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let alive = true;
    supabase.rpc('get_find_me_replies', { p_post_id: postId }).then(({ data }) => { if (alive) setRows(data || []); });
    return () => { alive = false; };
  }, [postId]);
  if (rows === null) return null;
  return (
    <section style={{ marginTop: 24 }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 700, color: INK }}>{t('fm.repliesTitle')}</h2>
      {rows.length === 0 ? (
        <p style={{ margin: 0, fontSize: 14, color: MUTED, lineHeight: 1.55 }}>{t('fm.repliesEmpty')}</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {rows.map((r) => (
            <div key={r.thread_id} style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#fff', border: `1px solid ${LINE}`, borderRadius: 14, padding: '12px 14px', minWidth: 0 }}>
              <Avatar src={r.seller_avatar} name={r.seller_name} size={44} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: INK, overflowWrap: 'anywhere' }}>{r.seller_name}</p>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: MUTED, display: 'flex', alignItems: 'center', gap: 4 }}>
                  {r.review_count > 0
                    ? <><Star size={13} color="#d97706" fill="#d97706" aria-hidden /> {t('fm.rating', { avg: Number(r.review_avg).toFixed(1), count: r.review_count })}</>
                    : t('fm.noReviews')}
                  {r.buyer_unread > 0 && <span style={{ marginLeft: 6, color: RED, fontWeight: 700 }}>{t('fm.unread', { n: r.buyer_unread })}</span>}
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
                <Link style={{ ...btn(true), flex: 'none', minHeight: 36, padding: '6px 12px', fontSize: 13 }} to={`/account/messages?t=${r.thread_id}`}>{t('fm.openChat')}</Link>
                {r.seller_slug && <Link style={{ ...btn(false), flex: 'none', minHeight: 36, padding: '6px 12px', fontSize: 13 }} to={`/s/${r.seller_slug}`}>{t('fm.viewPage')}</Link>}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function FindMePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const viewer = useViewer();
  const [posts, setPosts] = useState(null);     // board
  const [mine, setMine] = useState([]);         // buyer's own, any status
  const [one, setOne] = useState(undefined);    // detail: undefined loading, null missing
  const [sheet, setSheet] = useState(null);     // { kind, post }
  const [chat, setChat] = useState(null);       // { threadId, post }
  const [loadErr, setLoadErr] = useState('');

  const load = useCallback(async () => {
    setLoadErr('');
    if (id) {
      const { data, error } = await supabase.rpc('get_find_me_post', { p_id: id });
      if (error) { setLoadErr(t('fm.loadPost')); setOne(null); return; }
      setOne(data?.[0] || null);
      return;
    }
    const { data, error } = await supabase.rpc('list_find_me_posts', { p_limit: 60, p_offset: 0 });
    if (error) { setLoadErr(t('fm.loadPosts')); setPosts([]); return; }
    setPosts(data || []);
  }, [id, t]);

  useEffect(() => { if (viewer.ready) load(); }, [viewer.ready, viewer.user?.id, load]);

  // The buyer's own posts, including found / closed / expired ones the board
  // hides. RLS on find_me_posts is own-rows-only.
  const loadMine = useCallback(async () => {
    if (!viewer.isBuyer || id) { setMine([]); return; }
    const { data } = await supabase.from('find_me_posts')
      .select('id, brand, model, min_year, max_year, max_budget, state, note, status, reply_count, created_at, expires_at')
      .eq('buyer_id', viewer.user.id).order('created_at', { ascending: false }).limit(10);
    setMine((data || []).map((p) => ({
      ...p, is_mine: true,
      status: p.status === 'open' && new Date(p.expires_at) <= new Date() ? 'expired' : p.status,
    })));
  }, [viewer.isBuyer, viewer.user?.id, id]);
  useEffect(() => { loadMine(); }, [loadMine]);

  useEffect(() => {
    document.title = id ? t('fm.pageTitleOne') : t('fm.pageTitle');
  }, [id, t]);

  const startPost = useCallback(() => {
    if (!viewer.ready) return;
    if (viewer.isSeller) { setSheet({ kind: 'seller-cant-post' }); return; }
    setSheet({ kind: viewer.isBuyer ? 'post' : 'signin' });
  }, [viewer]);

  // Back from sign-in with ?post=1: open the form they were trying to reach.
  useEffect(() => {
    if (!viewer.ready || params.get('post') !== '1') return;
    setParams((p) => { p.delete('post'); return p; }, { replace: true });
    startPost();
  }, [viewer.ready, params, setParams, startPost]);

  const haveIt = async (post) => {
    if (!viewer.isSeller) { setSheet({ kind: 'join', post }); return; }
    if (post.i_replied) {
      // Already answered: find_me_reply hands back the existing chat.
      const { data, error } = await supabase.rpc('find_me_reply', { p_post_id: post.id, p_message: '' });
      if (error) { setSheet({ kind: 'error', text: findMeError(error) }); return; }
      setChat({ threadId: data, post });
      return;
    }
    setSheet({ kind: 'reply', post });
  };

  const closePost = async (post, found) => {
    const { error } = await supabase.rpc('close_find_me_post', { p_id: post.id, p_found: found });
    if (error) { setSheet({ kind: 'error', text: findMeError(error) }); return; }
    load(); loadMine();
  };

  const actionsFor = (post, detail) => {
    if (post.is_mine) {
      if (post.status !== 'open') {
        return <span style={{ fontSize: 14, fontWeight: 600, color: MUTED }}>{t(`fm.status.${post.status}`, { defaultValue: post.status })}</span>;
      }
      return (
        <>
          {detail
            ? <button style={btn(false)} onClick={() => closePost(post, false)}>{t('fm.closePost')}</button>
            : <Link style={btn(false)} to={`/find-me/${post.id}`}>{t('fm.details')}</Link>}
          <button style={btn(true)} onClick={() => closePost(post, true)}>{t('fm.foundIt')}</button>
        </>
      );
    }
    const full = post.is_full && !post.i_replied;
    return (
      <>
        {!detail && <Link style={btn(false)} to={`/find-me/${post.id}`}>{t('fm.details')}</Link>}
        <button style={{ ...btn(true), opacity: full ? 0.5 : 1 }} disabled={full} onClick={() => haveIt(post)}>
          {post.i_replied ? t('fm.openChat') : full ? t('fm.full') : t('fm.haveIt')}
        </button>
      </>
    );
  };

  const onPosted = (newId) => { setSheet(null); navigate(`/find-me/${newId}`); };
  const openMine = mine.filter((p) => p.status === 'open');
  const boardPosts = (posts || []).filter((p) => !(viewer.isBuyer && p.is_mine));

  return (
    <div style={{ minHeight: '100vh', background: '#F7F6F2', display: 'flex', flexDirection: 'column', fontFamily: FONT }}>
      {id && <Helmet><meta name="robots" content="noindex, follow" /></Helmet>}
      <MarketplaceHeader />

      <main style={{ flex: 1, width: '100%', maxWidth: 1360, margin: '0 auto', padding: `28px ${GUTTER} 72px`, boxSizing: 'border-box' }}>
        {id ? (
          <div style={{ maxWidth: 640, margin: '0 auto' }}>
            <Link to="/find-me" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, color: '#374151', textDecoration: 'none', marginBottom: 16 }}>
              <ArrowLeft size={16} /> {t('fm.allPosts')}
            </Link>
            {one === undefined ? (
              <div style={{ height: 260, borderRadius: 16, background: 'rgba(0,0,0,0.04)' }} />
            ) : one === null ? (
              <div style={{ background: '#fff', border: `1px solid ${LINE}`, borderRadius: 16, padding: '40px 24px', textAlign: 'center' }}>
                <p style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700, color: INK }}>{loadErr || t('fm.notOpen')}</p>
                <p style={{ margin: 0, fontSize: 14, color: MUTED }}>{t('fm.notOpenHint')}</p>
              </div>
            ) : (
              <>
                <PostCard post={one} detail actions={actionsFor(one, true)} />
                {/* FINDME-3: a loan buyer can work out the monthly while sellers answer
                    (the public calculator; the advisor's own loan check comes in the chat). */}
                {one.is_mine && one.pay_method === 'loan' && NEW_CAR_BRANDS.includes(one.brand) && (
                  <Link to={`/kalkulator-loan/${slugPart(one.brand)}`} style={{ ...btn(false), flex: 'none', marginTop: 14, width: '100%', boxSizing: 'border-box' }}>
                    {t('fm.loanCalc', { brand: one.brand })}
                  </Link>
                )}
                {one.is_mine && <Replies postId={one.id} />}
              </>
            )}
          </div>
        ) : (
          <>
            <p style={{ margin: '0 0 8px', fontSize: 11, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: MUTED }}>{t('fm.eyebrow')}</p>
            <h1 style={{ margin: 0, fontFamily: "'Bebas Neue', sans-serif", fontSize: 'clamp(34px, 6vw, 56px)', lineHeight: 0.95, letterSpacing: '0.02em', color: '#0f1115' }}>
              {t('fm.h1')}
            </h1>
            <p style={{ margin: '12px 0 20px', maxWidth: 600, fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>
              {t('fm.intro', { max: MAX_SELLERS_PER_POST })}
            </p>
            <button onClick={startPost} style={{ ...btn(true), flex: 'none', padding: '12px 24px' }}>{t('fm.postWhat')}</button>

            {mine.length > 0 && (
              <section style={{ marginTop: 40 }}>
                <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 700, color: INK }}>
                  {t('fm.yourPosts')} {openMine.length > 0 && <span style={{ color: MUTED, fontWeight: 500 }}>{t('fm.openCount', { n: openMine.length })}</span>}
                </h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                  {mine.map((p) => <PostCard key={p.id} post={p} actions={actionsFor(p, false)} />)}
                </div>
              </section>
            )}

            <section style={{ marginTop: 40 }}>
              <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 700, color: INK }}>{t('fm.looking')}</h2>
              {posts === null ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                  {[1, 2, 3].map((i) => <div key={i} style={{ flex: '1 1 280px', maxWidth: 400, height: 220, borderRadius: 16, background: 'rgba(0,0,0,0.04)' }} />)}
                </div>
              ) : boardPosts.length === 0 ? (
                <div style={{ background: '#fff', border: `1px solid ${LINE}`, borderRadius: 16, padding: '40px 24px', textAlign: 'center', maxWidth: 480 }}>
                  <p style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700, color: INK }}>{loadErr || t('fm.noPosts')}</p>
                  <p style={{ margin: 0, fontSize: 14, color: MUTED }}>{t('fm.noPostsHint')}</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                  {boardPosts.map((p) => <PostCard key={p.id} post={p} actions={actionsFor(p, false)} />)}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <MarketplaceFooter />

      {sheet?.kind === 'post' && <PostForm onClose={() => setSheet(null)} onPosted={onPosted} />}
      {sheet?.kind === 'signin' && <SignInPrompt viewer={viewer} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'join' && <SellerJoinPrompt viewer={viewer} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'reply' && (
        <ReplySheet post={sheet.post} onClose={() => setSheet(null)}
          onOpened={(threadId) => { const post = sheet.post; setSheet(null); setChat({ threadId, post }); load(); }} />
      )}
      {sheet?.kind === 'seller-cant-post' && (
        <Sheet title={t('fm.buyersOnly')} onClose={() => setSheet(null)}>
          <p style={{ margin: 0, fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>
            {t('fm.buyersOnlyBody')}
          </p>
        </Sheet>
      )}
      {sheet?.kind === 'error' && (
        <Sheet title={t('fm.errTitle')} onClose={() => setSheet(null)}>
          <p style={{ margin: 0, fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>{sheet.text}</p>
        </Sheet>
      )}
      {chat && (
        <ChatSheet threadId={chat.threadId} buyerName={t('fm.buyerIn', { state: chat.post.state || 'Malaysia' })}
          carLabel={postTitle(chat.post)} onClose={() => setChat(null)} />
      )}
    </div>
  );
}
