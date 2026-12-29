import { useTranslation } from 'react-i18next';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { cdnImg, imgFallback } from '../../../utils/img';
import { useModalHistory } from '../../../hooks/useModalHistory';
import { askConfirm } from '../../popups/dialog';
import { CAPTION_MAX, HL_NAME_MAX, POST_PHOTOS, cleanCaption, cleanName, hasPhone, splitFeed } from '../../../utils/sellerPosts';
import { addSellerPost, deleteSellerPost, loadSellerPosts } from '../../../utils/sellerPostsApi';

// SELLER-POSTS (owner, 2026-12-29): photo posts and highlights on the Profile-style page. Visitors open a post
// full screen and swipe up for the next one; a highlight plays photo by photo. The signed-in seller adds and
// deletes on the page itself. Nothing here draws until the database answers, and a page with no posts looks as
// it did before (to visitors).

export function useSellerFeed(slug, ownerId) {
  const [rows, setRows] = useState(null); // null = not available, draw nothing
  const reload = useCallback(() => loadSellerPosts(slug).then(setRows).catch(() => setRows(null)), [slug]);
  useEffect(() => { setRows(null); if (slug) reload(); }, [slug, reload]);
  const { posts, highlights } = useMemo(() => splitFeed(rows), [rows]);
  const canEdit = !!ownerId && rows !== null;
  const [viewPost, setViewPost] = useState(null); // post id
  const [viewHl, setViewHl] = useState(null); // highlight name
  const [compose, setCompose] = useState(null); // { kind, name }
  return {
    posts, highlights, canEdit, ownerId, reload,
    hasPosts: posts.length > 0 || canEdit,
    viewPost, setViewPost, viewHl, setViewHl, compose, setCompose,
  };
}

export function HighlightRow({ feed }) {
  const { t } = useTranslation();
  const { highlights, canEdit, setViewHl, setCompose } = feed;
  if (!highlights.length && !canEdit) return null;
  return (
    <div className="sp-hls">
      {canEdit && (
        <button type="button" className="sp-hl" onClick={() => setCompose({ kind: 'highlight' })}>
          <span className="sp-ring sp-ring--new"><Plus size={22} /></span>
          <span className="sp-hl-n">{t('apx.newHighlight')}</span>
        </button>
      )}
      {highlights.map((h) => (
        <button type="button" key={h.name} className="sp-hl" onClick={() => setViewHl(h.name)}>
          <span className="sp-ring"><img src={cdnImg(h.cover, 160, 70)} onError={imgFallback(h.cover)} alt="" loading="lazy" /></span>
          <span className="sp-hl-n">{h.name}</span>
        </button>
      ))}
    </div>
  );
}

// `preview` = the one row of the newest posts shown before any tab is tapped.
export function PostGrid({ feed, preview = false, onSeeAll }) {
  const { t } = useTranslation();
  const { posts, canEdit, setViewPost, setCompose } = feed;
  const shown = preview ? posts.slice(0, canEdit ? 2 : 3) : posts;
  if (!posts.length && !canEdit) return null;
  return (
    <>
      {preview && (
        <div className="sp-head">
          <h2>{t('apx.tPosts')}</h2>
          {posts.length > shown.length && <button type="button" onClick={onSeeAll}>{t('apx.seeAll', { n: posts.length })}</button>}
        </div>
      )}
      <div className="sp-grid">
        {canEdit && (
          <button type="button" className="sp-tile sp-tile--new" onClick={() => setCompose({ kind: 'post' })}>
            <ImagePlus size={24} /><span>{t('apx.newPost')}</span>
          </button>
        )}
        {shown.map((p) => (
          <button type="button" key={p.id} className="sp-tile" onClick={() => setViewPost(p.id)} aria-label={p.caption || t('apx.openPost')}>
            <img src={cdnImg(p.images[0], 420, 70)} onError={imgFallback(p.images[0])} alt="" loading="lazy" decoding="async" />
            {p.images.length > 1 && <i>{p.images.length}</i>}
          </button>
        ))}
      </div>
    </>
  );
}

function useOverlay(onClose, keys) {
  useModalHistory(true, onClose);
  const ref = useRef({ onClose, keys });
  ref.current = { onClose, keys };
  useEffect(() => {
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = 'hidden';
    const on = (e) => {
      if (document.querySelector('[data-popup-layer] > *')) return; // a confirm box is on top
      if (e.key === 'Escape') ref.current.onClose();
      else ref.current.keys?.[e.key]?.(e);
    };
    window.addEventListener('keydown', on);
    return () => { root.style.overflow = was; window.removeEventListener('keydown', on); };
  }, []);
}

const Who = ({ profile, sub }) => (
  <div className="sp-who">
    {profile.avatar_url
      ? <img src={cdnImg(profile.avatar_url, 96, 80)} alt="" />
      : <span>{(profile.full_name || 'A')[0].toUpperCase()}</span>}
    <p><b>{profile.full_name}</b>{sub && <small>{sub}</small>}</p>
  </div>
);

const day = (iso, lang) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kuala_Lumpur' });
};

function Slide({ post }) {
  const [at, setAt] = useState(0);
  return (
    <>
      <div className="sp-shots" onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {post.images.map((u) => (
          <div key={u}><img src={cdnImg(u, 1080, 80)} onError={imgFallback(u)} alt={post.caption || ''} loading="lazy" decoding="async" /></div>
        ))}
      </div>
      {post.images.length > 1 && (
        <div className="sp-dots" aria-hidden="true">{post.images.map((u, i) => <span key={u} className={i === at ? 'on' : ''} />)}</div>
      )}
    </>
  );
}

function PostViewer({ feed, profile, waHref, waIcon, firstName, onWaTap }) {
  const { t, i18n } = useTranslation();
  const { posts, viewPost, setViewPost, canEdit, ownerId, reload } = feed;
  const box = useRef(null);
  const [failed, setFailed] = useState(false);
  const close = () => setViewPost(null);
  const step = (n) => (e) => { e.preventDefault(); box.current?.scrollBy({ top: n * box.current.clientHeight, behavior: 'smooth' }); };
  useOverlay(close, { ArrowDown: step(1), ArrowUp: step(-1) });
  useLayoutEffect(() => {
    const i = posts.findIndex((p) => p.id === viewPost);
    if (box.current && i > 0) box.current.scrollTop = i * box.current.clientHeight;
  }, []);
  const remove = async (p) => {
    if (!(await askConfirm(t('apx.deletePostAsk'), { danger: true }))) return;
    try {
      await deleteSellerPost({ id: p.id, urls: p.images, userId: ownerId });
      close();
      await reload();
    } catch { setFailed(true); }
  };
  return (
    <div className="sp-view" role="dialog" aria-modal="true" aria-label={t('apx.tPosts')}>
      <button type="button" className="sp-x" onClick={close} aria-label={t('apx.close')}><X size={22} /></button>
      <div className="sp-feed" ref={box}>
        {posts.map((p) => (
          <section key={p.id} className="sp-slide">
            <Slide post={p} />
            <div className="sp-foot">
              <Who profile={profile} sub={day(p.created_at, i18n.language)} />
              {p.caption && <p className="sp-cap">{p.caption}</p>}
              {canEdit
                ? <button type="button" className="sp-del" onClick={() => remove(p)}><Trash2 size={16} /> {failed ? t('apx.notDeleted') : t('apx.deletePost')}</button>
                : waHref && <a className="sp-wa" href={waHref} target="_blank" rel="noopener noreferrer" onClick={onWaTap}>{waIcon}<span>WhatsApp {firstName}</span></a>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function HighlightViewer({ feed, profile }) {
  const { t, i18n } = useTranslation();
  const { highlights, viewHl, setViewHl, setCompose, canEdit, ownerId, reload } = feed;
  const items = highlights.find((h) => h.name === viewHl)?.items || [];
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const i = Math.min(at, Math.max(0, items.length - 1));
  const close = () => setViewHl(null);
  const next = () => (i + 1 < items.length ? setAt(i + 1) : close());
  const prev = () => setAt(Math.max(0, i - 1));
  useOverlay(close, { ArrowRight: next, ArrowLeft: prev });
  const item = items[i];
  if (!item) return null;
  const remove = async () => {
    if (!(await askConfirm(t('apx.deletePhotoAsk'), { danger: true }))) return;
    try {
      await deleteSellerPost({ id: item.id, urls: [item.src], userId: ownerId });
      if (items.length === 1) close();
      await reload();
    } catch { setFailed(true); }
  };
  return (
    <div className="sp-view" role="dialog" aria-modal="true" aria-label={viewHl}>
      <div className="sp-story">
        <div className="sp-bars" aria-hidden="true">{items.map((x, n) => <span key={x.id} className={n <= i ? 'on' : ''} />)}</div>
        <div className="sp-top">
          <Who profile={profile} sub={`${viewHl} · ${day(item.created_at, i18n.language)}`} />
          <button type="button" className="sp-x sp-x--in" onClick={close} aria-label={t('apx.close')}><X size={22} /></button>
        </div>
        <div className="sp-stage">
          <img key={item.id} src={cdnImg(item.src, 1080, 80)} onError={imgFallback(item.src)} alt={viewHl} />
          <button type="button" className="sp-tap sp-tap--l" onClick={prev} aria-label={t('apx.prevPhoto')} />
          <button type="button" className="sp-tap sp-tap--r" onClick={next} aria-label={t('apx.nextPhoto')} />
        </div>
        {canEdit && (
          <div className="sp-own">
            <button type="button" className="sp-del" onClick={() => { close(); setCompose({ kind: 'highlight', name: viewHl }); }}><Plus size={16} /> {t('apx.addPhotos')}</button>
            <button type="button" className="sp-del" onClick={remove}><Trash2 size={16} /> {failed ? t('apx.notDeleted') : t('apx.deletePhoto')}</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Composer({ feed }) {
  const { t } = useTranslation();
  const { compose, setCompose, ownerId, highlights, reload } = feed;
  const post = compose.kind === 'post';
  const max = post ? POST_PHOTOS : 10;
  const [picked, setPicked] = useState([]); // [{ file, url }]
  const [caption, setCaption] = useState('');
  const [name, setName] = useState(compose.name || '');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const busy = !!progress;
  const urls = useRef([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const close = () => { if (!busy) setCompose(null); };
  useOverlay(close);

  const pick = (e) => {
    const files = [...(e.target.files || [])].filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    const room = max - picked.length;
    setError(files.length > room ? t('apx.tooMany', { n: max }) : '');
    setPicked((cur) => [...cur, ...files.slice(0, Math.max(0, room)).map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { file, url };
    })]);
  };

  const phone = hasPhone(post ? caption : name);
  const ready = picked.length > 0 && !busy && !phone && (post || !!cleanName(name));
  const send = async () => {
    if (!ready) return;
    setError('');
    setProgress({ n: 1, total: picked.length });
    try {
      await addSellerPost({
        userId: ownerId, kind: compose.kind, title: cleanName(name), caption: cleanCaption(caption),
        files: picked.map((p) => p.file), onProgress: (n, total) => setProgress({ n, total }),
      });
      await reload();
      setCompose(null);
    } catch (err) {
      const m = String(err?.message || '');
      setError(m.includes('post_cap') ? t('apx.postCap') : m.includes('not_premium') ? t('apx.driveOnly') : m.includes('bad_photo') ? t('apx.badPhoto') : t('apx.notPosted'));
      setProgress(null);
    }
  };

  return (
    <div className="sp-sheet-back" onClick={(e) => { if (e.target === e.currentTarget && !picked.length) close(); }}>
      <div className="sp-sheet" role="dialog" aria-modal="true" aria-label={post ? t('apx.newPost') : t('apx.newHighlightT')}>
        <div className="sp-sheet-h">
          <h2>{post ? t('apx.newPost') : t('apx.newHighlightT')}</h2>
          <button type="button" className="sp-x sp-x--in" onClick={close} aria-label={t('apx.close')} disabled={busy}><X size={20} /></button>
        </div>
        <div className="sp-picks">
          {picked.map((p, n) => (
            <div key={p.url}>
              <img src={p.url} alt="" />
              {!busy && <button type="button" onClick={() => setPicked((cur) => cur.filter((_, k) => k !== n))} aria-label={t('apx.removePhoto')}><X size={13} /></button>}
            </div>
          ))}
          {picked.length < max && !busy && (
            <label>
              <ImagePlus size={22} /><span>{t('apx.choosePhotos')}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pick} />
            </label>
          )}
        </div>
        {post ? (
          <textarea value={caption} maxLength={CAPTION_MAX} rows={3} placeholder={t('apx.captionHint')} aria-label={t('apx.captionHint')} disabled={busy} onChange={(e) => setCaption(e.target.value)} />
        ) : (
          <>
            <input type="text" className="sp-name" value={name} maxLength={HL_NAME_MAX} placeholder={t('apx.nameHint')} aria-label={t('apx.nameHint')} disabled={busy} onChange={(e) => setName(e.target.value)} />
            {highlights.length > 0 && (
              <div className="sp-chips">
                {highlights.map((h) => (
                  <button type="button" key={h.name} aria-pressed={cleanName(name) === h.name} disabled={busy} onClick={() => setName(h.name)}>{h.name}</button>
                ))}
              </div>
            )}
          </>
        )}
        <p className="sp-note">{t('apx.permNote')}</p>
        {(phone || error) && <p className="sp-err" role="alert">{phone ? t('apx.noPhone') : error}</p>}
        <button type="button" className="sp-send" disabled={!ready} onClick={send}>
          {busy ? t('apx.uploading', { n: progress.n, total: progress.total }) : t('apx.post')}
        </button>
      </div>
    </div>
  );
}

export function SellerPostOverlays({ feed, profile, waHref, waIcon, firstName, onWaTap }) {
  return (
    <>
      <style>{CSS}</style>
      {feed.viewPost && <PostViewer feed={feed} profile={profile} waHref={waHref} waIcon={waIcon} firstName={firstName} onWaTap={onWaTap} />}
      {feed.viewHl && <HighlightViewer feed={feed} profile={profile} />}
      {feed.compose && <Composer feed={feed} />}
    </>
  );
}

const CSS = `
.ap .sp-hls { display: flex; gap: 14px; overflow-x: auto; margin: 0 -16px; padding: 2px 16px; scrollbar-width: none; }
.ap .sp-hls::-webkit-scrollbar { display: none; }
.ap .sp-hl { flex: none; width: 66px; display: grid; justify-items: center; gap: 6px; background: none; border: 0; cursor: pointer; color: var(--t1, #fff); font-family: inherit; }
.ap .sp-ring { width: 64px; height: 64px; border-radius: 50%; border: 1.5px solid var(--line2, rgba(255,255,255,.3)); padding: 3px; display: flex; align-items: center; justify-content: center; }
.ap .sp-ring img { width: 55px; height: 55px; flex: none; border-radius: 50%; object-fit: cover; }
.ap .sp-ring--new { border-style: dashed; color: var(--t2, rgba(255,255,255,.65)); }
.ap .sp-hl-n { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; font-weight: 500; }
.ap .sp-head { display: flex; align-items: center; justify-content: space-between; padding: 6px 16px 0; min-height: 44px; }
.ap .sp-head h2 { font-family: var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-size: 14px; font-weight: 700; color: var(--t1, #fff); }
.ap .sp-head button { min-height: 44px; padding: 0 0 0 12px; background: none; border: 0; color: var(--t2, rgba(255,255,255,.65)); font: 600 13px var(--xd-font-body, 'Outfit', system-ui, sans-serif); cursor: pointer; }
.ap .sp-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px; padding: 3px 4px 0; }
.ap .sp-head + .sp-grid { padding-top: 0; margin-bottom: 14px; }
.ap .sp-tile { position: relative; aspect-ratio: 3 / 4; border: 0; border-radius: 6px; overflow: hidden; background: var(--k1, #15171c); cursor: pointer; color: #fff; font-family: inherit; }
.ap .sp-tile img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ap .sp-tile i { position: absolute; top: 5px; right: 5px; font-style: normal; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 5px; background: rgba(0,0,0,.6); }
.ap .sp-tile--new { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; border: 1.5px dashed var(--line2, rgba(255,255,255,.3)); background: transparent; color: var(--t2, rgba(255,255,255,.7)); font-size: 12px; font-weight: 600; }
.ap .sp-view { position: fixed; inset: 0; z-index: 10100; background: #000; color: #fff; display: flex; justify-content: center; }
.ap .sp-x { position: absolute; top: calc(10px + env(safe-area-inset-top)); left: 10px; z-index: 3; width: 44px; height: 44px; border-radius: 50%; border: 0; background: rgba(0,0,0,.5); color: #fff; display: grid; place-items: center; cursor: pointer; }
.ap .sp-x--in { position: static; flex: none; background: rgba(255,255,255,.1); }
.ap .sp-feed { width: 100%; max-width: 480px; height: 100%; overflow-y: auto; scroll-snap-type: y mandatory; overscroll-behavior: contain; scrollbar-width: none; }
.ap .sp-slide { height: 100%; scroll-snap-align: start; scroll-snap-stop: always; display: flex; flex-direction: column; min-height: 0; }
.ap .sp-shots { flex: 1; min-height: 0; display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.ap .sp-shots > div { flex: 0 0 100%; height: 100%; scroll-snap-align: start; }
.ap .sp-shots img { width: 100%; height: 100%; object-fit: contain; }
.ap .sp-dots { display: flex; justify-content: center; gap: 5px; padding: 8px 0 0; }
.ap .sp-dots span { width: 6px; height: 6px; border-radius: 50%; background: rgba(255,255,255,.3); }
.ap .sp-dots span.on { background: #fff; }
.ap .sp-foot { display: grid; gap: 10px; padding: 12px 16px calc(14px + env(safe-area-inset-bottom)); }
.ap .sp-who { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
.ap .sp-who img, .ap .sp-who > span { width: 34px; height: 34px; flex: none; border-radius: 50%; object-fit: cover; background: #222; display: grid; place-items: center; font-weight: 700; }
.ap .sp-who p { display: grid; min-width: 0; }
.ap .sp-who b { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap .sp-who small { font-size: 12px; color: rgba(255,255,255,.65); }
.ap .sp-cap { font-size: 14px; line-height: 1.45; white-space: pre-line; max-height: 4.4em; overflow-y: auto; overflow-wrap: anywhere; }
.ap a.sp-wa { display: flex; align-items: center; justify-content: center; gap: 8px; height: 46px; border-radius: 12px; background: var(--ink, #dc2626); color: var(--on-ink, #fff); font-weight: 600; font-size: 15px; text-decoration: none; }
.ap a.sp-wa svg { width: 17px; height: 17px; }
.ap .sp-del { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 44px; padding: 0 16px; border: 0; border-radius: 12px; background: rgba(255,255,255,.1); color: #fff; font: 600 14px var(--xd-font-body, 'Outfit', system-ui, sans-serif); cursor: pointer; }
.ap .sp-story { width: 100%; max-width: 480px; height: 100%; display: flex; flex-direction: column; min-height: 0; }
.ap .sp-bars { display: flex; gap: 3px; padding: calc(8px + env(safe-area-inset-top)) 10px 0; }
.ap .sp-bars span { flex: 1; height: 2px; border-radius: 2px; background: rgba(255,255,255,.25); }
.ap .sp-bars span.on { background: #fff; }
.ap .sp-top { display: flex; align-items: center; gap: 10px; padding: 10px; }
.ap .sp-stage { position: relative; flex: 1; min-height: 0; }
.ap .sp-stage img { width: 100%; height: 100%; object-fit: contain; }
.ap .sp-tap { position: absolute; top: 0; bottom: 0; border: 0; background: transparent; cursor: pointer; }
.ap .sp-tap--l { left: 0; width: 33%; }
.ap .sp-tap--r { right: 0; width: 67%; }
.ap .sp-own { display: flex; gap: 8px; padding: 10px 16px calc(12px + env(safe-area-inset-bottom)); }
.ap .sp-own button { flex: 1; min-width: 0; }
.ap .sp-sheet-back { position: fixed; inset: 0; z-index: 10100; background: rgba(0,0,0,.6); display: flex; align-items: flex-end; justify-content: center; }
.ap .sp-sheet { width: 100%; max-width: 480px; max-height: 92dvh; overflow-y: auto; background: #15171c; color: #fff; border-radius: 18px 18px 0 0; padding: 14px 16px calc(16px + env(safe-area-inset-bottom)); display: grid; gap: 12px; }
.ap .sp-sheet-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.ap .sp-sheet-h h2 { font-family: var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-size: 17px; font-weight: 700; }
.ap .sp-picks { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.ap .sp-picks > div, .ap .sp-picks > label { position: relative; aspect-ratio: 3 / 4; border-radius: 10px; overflow: hidden; }
.ap .sp-picks img { width: 100%; height: 100%; object-fit: cover; }
.ap .sp-picks > div button { position: absolute; top: 5px; right: 5px; width: 28px; height: 28px; border-radius: 50%; border: 0; background: rgba(0,0,0,.65); color: #fff; display: grid; place-items: center; cursor: pointer; }
.ap .sp-picks > label { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; border: 1.5px dashed rgba(255,255,255,.3); color: rgba(255,255,255,.75); font-size: 12px; font-weight: 600; text-align: center; padding: 6px; cursor: pointer; }
.ap .sp-picks input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.ap .sp-sheet textarea, .ap .sp-name { width: 100%; padding: 12px; border: 0; border-radius: 10px; background: rgba(255,255,255,.07); color: #fff; font: 400 16px/1.4 var(--xd-font-body, 'Outfit', system-ui, sans-serif); resize: none; }
.ap .sp-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.ap .sp-chips button { min-height: 36px; padding: 0 14px; border-radius: 18px; border: 0; background: rgba(255,255,255,.08); color: #fff; font: 600 13px var(--xd-font-body, 'Outfit', system-ui, sans-serif); cursor: pointer; }
.ap .sp-chips button[aria-pressed="true"] { background: #fff; color: #0f1115; }
.ap .sp-note { font-size: 12px; line-height: 1.45; color: rgba(255,255,255,.55); }
.ap .sp-err { font-size: 13px; font-weight: 600; color: #f87171; }
.ap .sp-send { height: 48px; border: 0; border-radius: 12px; background: var(--ink, #dc2626); color: var(--on-ink, #fff); font: 700 15px var(--xd-font-body, 'Outfit', system-ui, sans-serif); cursor: pointer; }
.ap .sp-send:disabled { opacity: .45; cursor: default; }
@media (min-width: 640px) { .ap .sp-sheet-back { align-items: center; } .ap .sp-sheet { border-radius: 18px; } .ap .sp-head + .sp-grid { grid-template-columns: repeat(3, minmax(0, 200px)); } }
`;
