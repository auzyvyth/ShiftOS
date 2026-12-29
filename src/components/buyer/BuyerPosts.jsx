// BUYER-POSTS (owner, 2026-12-29: "make users be able to upload images post and highlights posts"): the TikTok-style
// pieces shared by /account (MyPosts) and the public page (/u/:handle). A 3-across grid, highlight circles, a
// full-screen viewer you swipe up through, the composer and the report sheet. Rules: utils/buyerPosts.js.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Flag, ImagePlus, Plus, Trash2, User, X } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { markBuyerIntent } from '../../lib/buyerAuth';
import { cdnImg, imgFallback } from '../../utils/img';
import { useModalHistory } from '../../hooks/useModalHistory';
import { askConfirm } from '../popups/dialog';
import {
  CAPTION_MAX, HL_NAME_MAX, HL_PHOTOS, PAGE_NAME_MAX, POST_PHOTOS, REPORT_REASONS, cleanCaption, cleanName, hasPhone,
} from '../../utils/buyerPosts';
import { addBuyerPost, deleteBuyerPost, reportBuyerPost } from '../../utils/buyerPostsApi';
import './BuyerPosts.css';

export function HighlightRow({ highlights, onOpen, onNew }) {
  const { t } = useTranslation();
  if (!highlights.length && !onNew) return null;
  return (
    <div className="bp-hls">
      {onNew && (
        <button type="button" className="bp-hl" onClick={onNew}>
          <span className="bp-ring bp-ring--new"><Plus size={22} /></span>
          <span>{t('bp.newHighlight')}</span>
        </button>
      )}
      {highlights.map((h) => (
        <button type="button" key={h.name} className="bp-hl" onClick={() => onOpen(h.name)}>
          <span className="bp-ring"><img src={cdnImg(h.cover, 160, 70)} onError={imgFallback(h.cover)} alt="" loading="lazy" /></span>
          <span>{h.name}</span>
        </button>
      ))}
    </div>
  );
}

export function PostGrid({ posts, onOpen, onNew }) {
  const { t } = useTranslation();
  if (!posts.length && !onNew) return null;
  return (
    <div className="bp-grid">
      {onNew && (
        <button type="button" className="bp-tile bp-tile--new" onClick={onNew}>
          <ImagePlus size={24} /><span>{t('bp.newPost')}</span>
        </button>
      )}
      {posts.map((p) => (
        <button type="button" key={p.id} className="bp-tile" onClick={() => onOpen(p.id)} aria-label={p.caption || t('bp.openPost')}>
          <img src={cdnImg(p.images[0], 420, 70)} onError={imgFallback(p.images[0])} alt="" loading="lazy" decoding="async" />
          {p.images.length > 1 && <i>{p.images.length}</i>}
        </button>
      ))}
    </div>
  );
}

// Back button, Escape and scroll lock. Only the overlay on top reacts to keys.
const stack = [];
function useOverlay(onClose, keys, isDirty) {
  useModalHistory(true, onClose, { isDirty });
  const ref = useRef({ onClose, keys });
  ref.current = { onClose, keys };
  useEffect(() => {
    const me = {};
    stack.push(me);
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = 'hidden';
    const on = (e) => {
      if (stack[stack.length - 1] !== me || document.querySelector('[data-popup-layer] > *')) return;
      if (e.key === 'Escape') ref.current.onClose();
      else ref.current.keys?.[e.key]?.(e);
    };
    window.addEventListener('keydown', on);
    return () => { stack.splice(stack.indexOf(me), 1); root.style.overflow = was; window.removeEventListener('keydown', on); };
  }, []);
}

export const Avatar = ({ src, size = 34 }) => (src
  ? <img className="bp-av" style={{ width: size, height: size }} src={cdnImg(src, size * 3, 80)} alt="" referrerPolicy="no-referrer" />
  : <span className="bp-av" style={{ width: size, height: size }}><User size={Math.round(size * 0.5)} /></span>);

const Who = ({ who, sub }) => (
  <div className="bp-who"><Avatar src={who.avatar} /><p><b>{who.name}</b>{sub && <small>{sub}</small>}</p></div>
);

const day = (iso, lang) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kuala_Lumpur' });
};

function Slide({ post }) {
  const [at, setAt] = useState(0);
  return (
    <>
      <div className="bp-shots" onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {post.images.map((u) => (
          <div key={u}><img src={cdnImg(u, 1080, 80)} onError={imgFallback(u)} alt={post.caption || ''} loading="lazy" decoding="async" /></div>
        ))}
      </div>
      {post.images.length > 1 && (
        <div className="bp-dots" aria-hidden="true">{post.images.map((u, i) => <span key={u} className={i === at ? 'on' : ''} />)}</div>
      )}
    </>
  );
}

// ownerId set = the buyer's own posts (delete). onReport set = a visitor (report).
export function PostViewer({ posts, start, who, ownerId, onClose, onChanged, onReport }) {
  const { t, i18n } = useTranslation();
  const box = useRef(null);
  const [failed, setFailed] = useState(false);
  const step = (n) => (e) => { e.preventDefault(); box.current?.scrollBy({ top: n * box.current.clientHeight, behavior: 'smooth' }); };
  useOverlay(onClose, { ArrowDown: step(1), ArrowUp: step(-1) });
  useLayoutEffect(() => {
    const i = posts.findIndex((p) => p.id === start);
    if (box.current && i > 0) box.current.scrollTop = i * box.current.clientHeight;
  }, []);
  const remove = async (p) => {
    if (!(await askConfirm(t('bp.deletePostAsk'), { danger: true }))) return;
    try {
      await deleteBuyerPost({ id: p.id, urls: p.images, ownerId });
      onClose();
      await onChanged();
    } catch { setFailed(true); }
  };
  return createPortal(
    <div className="bp-view" role="dialog" aria-modal="true" aria-label={who.name}>
      <button type="button" className="bp-x" onClick={onClose} aria-label={t('bp.close')}><X size={22} /></button>
      <div className="bp-feed" ref={box}>
        {posts.map((p) => (
          <section key={p.id} className="bp-slide">
            <Slide post={p} />
            <div className="bp-foot">
              <div className="bp-foot-row">
                <Who who={who} sub={day(p.created_at, i18n.language)} />
                {ownerId && <button type="button" className="bp-act" onClick={() => remove(p)}><Trash2 size={16} /> {failed ? t('bp.notDeleted') : t('bp.deletePost')}</button>}
                {onReport && <button type="button" className="bp-act" onClick={() => onReport(p.id)}><Flag size={15} /> {t('bp.report')}</button>}
              </div>
              {p.caption && <p className="bp-cap">{p.caption}</p>}
            </div>
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}

export function HighlightViewer({ highlight, who, ownerId, onClose, onChanged, onAdd, onReport }) {
  const { t, i18n } = useTranslation();
  const items = highlight?.items || [];
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const i = Math.min(at, Math.max(0, items.length - 1));
  const next = () => (i + 1 < items.length ? setAt(i + 1) : onClose());
  const prev = () => setAt(Math.max(0, i - 1));
  useOverlay(onClose, { ArrowRight: next, ArrowLeft: prev });
  const item = items[i];
  if (!item) return null;
  const remove = async () => {
    if (!(await askConfirm(t('bp.deletePhotoAsk'), { danger: true }))) return;
    try {
      await deleteBuyerPost({ id: item.id, urls: [item.src], ownerId });
      if (items.length === 1) onClose();
      await onChanged();
    } catch { setFailed(true); }
  };
  return createPortal(
    <div className="bp-view" role="dialog" aria-modal="true" aria-label={highlight.name}>
      <div className="bp-story">
        <div className="bp-bars" aria-hidden="true">{items.map((x, n) => <span key={x.id} className={n <= i ? 'on' : ''} />)}</div>
        <div className="bp-top">
          <Who who={who} sub={`${highlight.name} · ${day(item.created_at, i18n.language)}`} />
          <button type="button" className="bp-x bp-x--in" onClick={onClose} aria-label={t('bp.close')}><X size={22} /></button>
        </div>
        <div className="bp-stage">
          <img key={item.id} src={cdnImg(item.src, 1080, 80)} onError={imgFallback(item.src)} alt={highlight.name} />
          <button type="button" className="bp-tap bp-tap--l" onClick={prev} aria-label={t('bp.prevPhoto')} />
          <button type="button" className="bp-tap bp-tap--r" onClick={next} aria-label={t('bp.nextPhoto')} />
        </div>
        <div className="bp-own">
          {ownerId && (
            <>
              <button type="button" className="bp-act" onClick={() => { onClose(); onAdd(highlight.name); }}><Plus size={16} /> {t('bp.addPhotos')}</button>
              <button type="button" className="bp-act" onClick={remove}><Trash2 size={16} /> {failed ? t('bp.notDeleted') : t('bp.deletePhoto')}</button>
            </>
          )}
          {onReport && <button type="button" className="bp-act" onClick={() => onReport(item.id)}><Flag size={15} /> {t('bp.report')}</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function Composer({ compose, userId, hasPage, pageName, highlights, onClose, onDone }) {
  const { t } = useTranslation();
  const post = compose.kind === 'post';
  const max = post ? POST_PHOTOS : HL_PHOTOS;
  const [picked, setPicked] = useState([]); // [{ file, url }]
  const [caption, setCaption] = useState('');
  const [title, setTitle] = useState(compose.name || '');
  const [shownAs, setShownAs] = useState(cleanName(pageName, PAGE_NAME_MAX));
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const busy = !!progress;
  const urls = useRef([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const close = () => { if (!busy) onClose(); };
  useOverlay(close, undefined, () => picked.length > 0); // Back asks before throwing photos away

  const pick = (e) => {
    const files = [...(e.target.files || [])].filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    const room = max - picked.length;
    setError(files.length > room ? t('bp.tooMany', { n: max }) : '');
    setPicked((cur) => [...cur, ...files.slice(0, Math.max(0, room)).map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { file, url };
    })]);
  };

  const phone = hasPhone(shownAs) || hasPhone(post ? caption : title);
  const ready = picked.length > 0 && !busy && !phone && !!cleanName(shownAs, PAGE_NAME_MAX) && (post || !!cleanName(title));
  const send = async () => {
    if (!ready) return;
    setError('');
    setProgress({ n: 1, total: picked.length });
    try {
      await addBuyerPost({
        userId, hasPage, pageName: cleanName(shownAs, PAGE_NAME_MAX), kind: compose.kind,
        title: cleanName(title), caption: cleanCaption(caption),
        files: picked.map((p) => p.file), onProgress: (n, total) => setProgress({ n, total }),
      });
      await onDone();
      onClose();
    } catch (err) {
      const m = String(err?.message || '');
      setError(m.includes('post_cap') ? t('bp.postCap') : m.includes('day_cap') ? t('bp.dayCap') : m.includes('bad_photo') ? t('bp.badPhoto') : t('bp.notPosted'));
      setProgress(null);
    }
  };

  return createPortal(
    <div className="bp-sheet-back" onClick={(e) => { if (e.target === e.currentTarget && !picked.length) close(); }}>
      <div className="bp-sheet" role="dialog" aria-modal="true" aria-label={post ? t('bp.newPost') : t('bp.newHighlightT')}>
        <div className="bp-sheet-h">
          <h2>{post ? t('bp.newPost') : t('bp.newHighlightT')}</h2>
          <button type="button" className="bp-close" onClick={close} aria-label={t('bp.close')} disabled={busy}><X size={20} /></button>
        </div>
        <div className="bp-picks">
          {picked.map((p, n) => (
            <div key={p.url}>
              <img src={p.url} alt="" />
              {!busy && <button type="button" onClick={() => setPicked((cur) => cur.filter((_, k) => k !== n))} aria-label={t('bp.removePhoto')}><X size={13} /></button>}
            </div>
          ))}
          {picked.length < max && !busy && (
            <label>
              <ImagePlus size={22} /><span>{t('bp.choosePhotos')}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pick} />
            </label>
          )}
        </div>
        {post ? (
          <textarea value={caption} maxLength={CAPTION_MAX} rows={3} placeholder={t('bp.captionHint')} aria-label={t('bp.captionHint')} disabled={busy} onChange={(e) => setCaption(e.target.value)} />
        ) : (
          <>
            <input type="text" value={title} maxLength={HL_NAME_MAX} placeholder={t('bp.nameHint')} aria-label={t('bp.nameHint')} disabled={busy} onChange={(e) => setTitle(e.target.value)} />
            {highlights.length > 0 && (
              <div className="bp-chips">
                {highlights.map((h) => (
                  <button type="button" key={h.name} aria-pressed={cleanName(title) === h.name} disabled={busy} onClick={() => setTitle(h.name)}>{h.name}</button>
                ))}
              </div>
            )}
          </>
        )}
        <label className="bp-field">
          <span>{t('bp.nameLabel')}</span>
          <input type="text" value={shownAs} maxLength={PAGE_NAME_MAX} disabled={busy} onChange={(e) => setShownAs(e.target.value)} />
        </label>
        <p className="bp-note">{t('bp.publicNote')}</p>
        {(phone || error) && <p className="bp-err" role="alert">{phone ? t('bp.noPhone') : error}</p>}
        <button type="button" className="bp-send xd-crimson-fill" disabled={!ready} onClick={send}>
          {busy ? t('bp.uploading', { n: progress.n, total: progress.total }) : t('bp.post')}
        </button>
      </div>
    </div>,
    document.body,
  );
}

const ERRORS = ['rate_limited', 'already_reported', 'post_not_found', 'own_post', 'not_signed_in'];

export function ReportSheet({ postId, onClose }) {
  const { t } = useTranslation();
  const [signedIn, setSignedIn] = useState(null);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  useOverlay(onClose);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session && !data.session.user.is_anonymous)); }, []);

  const signIn = async () => {
    sessionStorage.setItem('post_auth_return', window.location.href);
    markBuyerIntent();
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } });
  };
  const send = async () => {
    if (!reason || busy) return;
    setBusy(true); setError('');
    const { error: err } = await reportBuyerPost(postId, reason, note.trim());
    setBusy(false);
    if (!err) { setDone(true); return; }
    const code = ERRORS.find((k) => err.message?.includes(k));
    setError(t(`bp.err.${code || 'generic'}`));
  };

  return createPortal(
    <div className="bp-sheet-back bp-sheet-back--top" onClick={onClose}>
      <div className="bp-sheet" role="dialog" aria-modal="true" aria-label={t('bp.reportT')} onClick={(e) => e.stopPropagation()}>
        <div className="bp-sheet-h">
          <h2>{t('bp.reportT')}</h2>
          <button type="button" className="bp-close" onClick={onClose} aria-label={t('bp.close')}><X size={20} /></button>
        </div>
        {done ? <p className="bp-note">{t('bp.sent')}</p> : signedIn === false ? (
          <>
            <p className="bp-note">{t('bp.signInNote')}</p>
            <button type="button" className="bp-send xd-crimson-fill" onClick={signIn}>{t('bp.signIn')}</button>
          </>
        ) : (
          <>
            <div className="bp-reasons">
              {REPORT_REASONS.map((r) => (
                <label key={r}>
                  <input type="radio" name="bp-reason" checked={reason === r} onChange={() => { setReason(r); setError(''); }} />
                  <span>{t(`bp.reason.${r}`)}</span>
                </label>
              ))}
            </div>
            <textarea value={note} rows={2} maxLength={500} placeholder={t('bp.notePh')} aria-label={t('bp.notePh')} onChange={(e) => setNote(e.target.value)} />
            {error && <p className="bp-err" role="alert">{error}</p>}
            <button type="button" className="bp-send xd-crimson-fill" disabled={!reason || busy || !signedIn} onClick={send}>{busy ? t('bp.sending') : t('bp.send')}</button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
