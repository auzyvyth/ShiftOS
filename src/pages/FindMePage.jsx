import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import MarketplaceHeader from '../components/MarketplaceHeader';
import MarketplaceFooter from '../components/MarketplaceFooter';
import ChatSheet from '../components/chat/ChatSheet';
import { supabase } from '../supabaseClient';
import { setPostAuthReturn } from '../lib/buyerAuth';
import { postTitle, postName, findMeError } from '../utils/findMe';
import { FIND_ME_SEO } from '../config/findMeCopy';
import { SITE_URL } from '../config/site';
import { Sheet, useViewer } from './findme/shared';
import FindMeLanding from './findme/FindMeLanding';
import FindMeWizard, { readDraft, clearDraft } from './findme/FindMeWizard';
import FindMeRequest from './findme/FindMeRequest';
// LITE-TASTE (owner 2026-12-21, migration 20261226a): Premium salesmen answer a new request first.
import { usePlanAllowances, findMeOpensAt } from '../hooks/usePlanAllowances';
import { LITE_UPGRADE_PATH } from '../components/premium/LiteAllowanceNote';
import './findme/findme.css';
import { useMarketplaceTracking } from '../hooks/useMarketplaceTracking';

// "Find me" posts (FINDME-1). A buyer posts the car they want; approved
// dealers and agents answer "I have it", which opens a chat. /find-me is the
// landing, /find-me/:id one request. Every rule (who may post, 5 sellers per post,
// the buyer staying anonymous until they reply) lives in the find_me_* DB
// functions; these pages only render their answers.
//
// FINDME-2 (migration 20261221a): consent tick, photo opt-in, seller alerts, the buyer's
// list of who answered. FINDME-3 (20261221b): new or used, budget total or monthly,
// cash or loan, when, trade-in, body type.
//
// FINDME-4 (2026-12-20, facelift, no DB change). This file is now only the router and
// the small sheets. The screens live in src/pages/findme/:
//   FindMeLanding.jsx  /find-me: headline, New | Used buttons, requests table with "Saya ada", how it works
//   FindMeWizard.jsx   the form, one question per screen (big picture cards)
//   FindMeRequest.jsx  /find-me/:id for the buyer (replies) and for sellers ("Saya ada")
//   shared.jsx         useViewer, model photos, Sheet, Avatar, car drawings
//   findme.css         the look (owner's design); DESIGN.md "Find me page" has the rules
// Entry links: MarketplacePage hero, header menu, NewCarModelPage + DealsPage
// ("/find-me?condition=new&brand=..&model=.." opens the form pre-filled), seller alerts.

export default function FindMePage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const viewer = useViewer();
  // LITE-TASTE: a Lite salesman's head start wait (find_me_head_start_min, 0 for Premium and dealers). null before
  // the migration: then nothing changes here. find_me_reply checks it again ('premium_first').
  const { allowance } = usePlanAllowances(!!viewer.isSeller);
  useMarketplaceTracking(); // MKT-OVERVIEW: one page view per /find-me and /find-me/:id
  const [posts, setPosts] = useState(null);     // latest open requests
  const [mine, setMine] = useState([]);         // buyer's own, any status
  const [one, setOne] = useState(undefined);    // /find-me/:id: undefined loading, null missing
  const [sheet, setSheet] = useState(null);     // { kind, post?, text? }
  const [wizard, setWizard] = useState(null);   // { f, step } start state, or null
  const [chat, setChat] = useState(null);       // { threadId, post }
  const [loadErr, setLoadErr] = useState('');

  // The board does not wait for the sign-in check (FINDME-4): list_find_me_posts answers
  // anon and signed-in alike. The detail page and the buyer's own list do wait.
  const loadBoard = useCallback(async () => {
    const { data, error } = await supabase.rpc('list_find_me_posts', { p_limit: 60, p_offset: 0 });
    if (error) { setLoadErr(t('fm.loadPosts')); setPosts([]); return; }
    setPosts(data || []);
  }, [t]);
  const loadOne = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_find_me_post', { p_id: id });
    if (error) { setLoadErr(t('fm.loadPost')); setOne(null); return; }
    setOne(data?.[0] || null);
  }, [id, t]);
  useEffect(() => { if (!id) loadBoard(); }, [id, loadBoard, viewer.user?.id]);
  useEffect(() => { if (id && viewer.ready) loadOne(); }, [id, viewer.ready, viewer.user?.id, loadOne]);

  // The buyer's own requests, including found / closed / expired ones the board hides.
  // RLS on find_me_posts is own-rows-only.
  const loadMine = useCallback(async () => {
    if (!viewer.isBuyer || id) { setMine([]); return; }
    const { data } = await supabase.from('find_me_posts')
      .select('id, brand, model, variant, condition, body_type, min_year, max_year, max_budget, max_monthly, state, status, reply_count, created_at, expires_at')
      .eq('buyer_id', viewer.user.id).order('created_at', { ascending: false }).limit(10);
    setMine((data || []).map((p) => ({
      ...p, is_mine: true,
      status: p.status === 'open' && new Date(p.expires_at) <= new Date() ? 'expired' : p.status,
    })));
  }, [viewer.isBuyer, viewer.user?.id, id]);
  useEffect(() => { loadMine(); }, [loadMine]);

  useEffect(() => { document.title = id ? t('fm.pageTitleOne') : t('fm.pageTitle'); }, [id, t]);

  // Start the form. Sellers cannot post (the DB refuses), so they get a short note.
  // FINDME-6: one open request per buyer (enforced by create_find_me_post and a unique index,
  // migration 20261223a). If they already have one, ask them to close it before the form opens.
  const openMine = mine.find((p) => p.status === 'open');
  const start = useCallback((prefill) => {
    if (viewer.isSeller) { setSheet({ kind: 'seller-cant-post' }); return; }
    if (openMine) { setSheet({ kind: 'has-open', post: openMine, prefill }); return; }
    const draft = readDraft();
    // Same kind of car as a half-finished draft: carry on where they stopped.
    if (draft && (!prefill?.condition || draft.f.condition === prefill.condition) && !prefill?.brand) { setWizard(draft); return; }
    clearDraft();
    setWizard({ f: { ...(prefill || {}) }, step: null });
  }, [viewer.isSeller, openMine]);

  // ?post=1 = back from sign-in: reopen at the review screen with their answers.
  // ?condition=&brand=&model= = "Ask advisors" on a model or Deals page.
  useEffect(() => {
    if (!viewer.ready || id) return;
    const post = params.get('post') === '1';
    const condition = params.get('condition');
    if (!post && !condition) return;
    const prefill = condition ? {
      condition: ['new', 'used'].includes(condition) ? condition : null,
      brand: params.get('brand') || '', model: params.get('model') || '',
    } : null;
    setParams((p) => { ['post', 'condition', 'brand', 'model'].forEach((k) => p.delete(k)); return p; }, { replace: true });
    if (post) {
      const draft = readDraft();
      if (draft) { setWizard({ f: draft.f, step: 'review' }); return; }
    }
    if (prefill) start(prefill);
  }, [viewer.ready, id, params, setParams, start]);

  const needSignIn = () => { setWizard(null); setSheet({ kind: 'signin' }); };
  const goSignIn = (to) => { setPostAuthReturn(`${window.location.origin}/find-me?post=1`); window.location.href = to; };

  const haveIt = async (post) => {
    if (!viewer.isSeller) { setSheet({ kind: 'join' }); return; }
    if (post.i_replied) {
      // Already answered: find_me_reply hands back the existing chat.
      const { data, error } = await supabase.rpc('find_me_reply', { p_post_id: post.id, p_message: '' });
      if (error) { setSheet({ kind: 'error', text: findMeError(error) }); return; }
      setChat({ threadId: data, post });
      return;
    }
    const opensAt = findMeOpensAt(post, allowance);
    if (opensAt) { setSheet({ kind: 'premium-first', post, at: opensAt }); return; }
    setSheet({ kind: 'reply', post });
  };

  const closePost = async (post, found) => {
    const { error } = await supabase.rpc('close_find_me_post', { p_id: post.id, p_found: found });
    if (error) { setSheet({ kind: 'error', text: findMeError(error) }); return; }
    if (id) loadOne(); else { loadBoard(); loadMine(); }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#fff', display: 'flex', flexDirection: 'column' }}>
      {id
        ? <Helmet><meta name="robots" content="noindex, follow" /></Helmet>
        : (
          <Helmet>
            <meta name="description" content={FIND_ME_SEO[i18n.language?.startsWith('ms') ? 'ms' : 'en'].description} />
            <link rel="canonical" href={`${SITE_URL}/find-me`} />
          </Helmet>
        )}
      <MarketplaceHeader />
      <main id="main-content" className="fm" style={{ flex: 1, paddingBottom: id ? 24 : 0 }}>
        {id
          ? <FindMeRequest post={one} loadErr={loadErr} viewer={viewer} opensAt={findMeOpensAt(one, allowance)} onHaveIt={haveIt} onClosePost={closePost} onReload={loadOne} />
          : <FindMeLanding viewer={viewer} posts={posts} mine={mine} loadErr={loadErr} onStart={(condition) => start({ condition })} onHaveIt={haveIt} />}
      </main>
      <MarketplaceFooter />

      {wizard && (
        <FindMeWizard start={wizard} viewer={viewer} onClose={() => setWizard(null)} onNeedSignIn={needSignIn}
          onPosted={(newId) => { setWizard(null); navigate(`/find-me/${newId}`); }} />
      )}
      {sheet?.kind === 'signin' && (
        <Sheet title={t('fm.signInTitleV2')} onClose={() => setSheet(null)}>
          <p style={{ margin: '0 0 16px', fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>{t('fm.signInBodyV2')}</p>
          {viewer.isAnon && <p style={{ margin: '0 0 16px', fontSize: 13, color: '#6b7280', lineHeight: 1.5 }}>{t('fm.guestNote')}</p>}
          <div style={{ display: 'grid', gap: 10 }}>
            <button type="button" className="fm-btn red" onClick={() => goSignIn('/buyer-signup')}>{t('fm.createBuyer')}</button>
            <button type="button" className="fm-btn" onClick={() => goSignIn('/login?as=buyer')}>{t('fm.haveAccount')}</button>
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'join' && (
        <Sheet title={t('fm.haveTitle')} onClose={() => setSheet(null)}>
          <p style={{ margin: '0 0 16px', fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>
            {t('fm.sellersOnly')}{viewer.isBuyer ? t('fm.sellersOnlyBuyer') : ''}
          </p>
          <div style={{ display: 'grid', gap: 10 }}>
            <Link className="fm-btn red" to="/for-salesmen">{t('fm.joinAgent')}</Link>
            <Link className="fm-btn" to="/shiftos">{t('fm.joinDealer')}</Link>
            {!viewer.user && <Link className="fm-btn" to="/login">{t('fm.sellerSignIn')}</Link>}
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'reply' && (
        <ReplySheet post={sheet.post} onClose={() => setSheet(null)}
          onOpened={(threadId) => { const post = sheet.post; setSheet(null); setChat({ threadId, post }); if (id) loadOne(); }} />
      )}
      {sheet?.kind === 'premium-first' && (
        <Sheet title={t('liteTaste.findMe.title')} onClose={() => setSheet(null)}>
          <p style={{ margin: '0 0 16px', fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>
            {t('liteTaste.findMe.body', { mins: allowance?.find_me_head_start_min, time: sheet.at.toLocaleTimeString(i18n.language?.startsWith('ms') ? 'ms-MY' : 'en-MY', { hour: 'numeric', minute: '2-digit' }) })}
          </p>
          <div style={{ display: 'grid', gap: 10 }}>
            <Link className="fm-btn red" to={LITE_UPGRADE_PATH}>{t('liteTaste.findMe.cta')}</Link>
            <button type="button" className="fm-btn" onClick={() => setSheet(null)}>{t('liteTaste.findMe.later')}</button>
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'seller-cant-post' && (
        <Sheet title={t('fm.buyersOnly')} onClose={() => setSheet(null)}>
          <p style={{ margin: 0, fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>{t('fm.buyersOnlyBody')}</p>
        </Sheet>
      )}
      {sheet?.kind === 'has-open' && (
        <HasOpenSheet post={sheet.post} onClose={() => setSheet(null)}
          onView={() => { setSheet(null); navigate(`/find-me/${sheet.post.id}`); }}
          onClosedIt={async () => {
            const prefill = sheet.prefill;
            setSheet(null);
            await loadMine(); loadBoard();
            clearDraft();
            setWizard({ f: { ...(prefill || {}) }, step: null });
          }} />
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

// FINDME-6: shown when a buyer with an open request starts a new one. Closing uses
// close_find_me_post (not a real delete: that would also delete the sellers' chats).
function HasOpenSheet({ post, onClose, onView, onClosedIt }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const closeIt = async () => {
    setBusy(true); setErr('');
    const { error } = await supabase.rpc('close_find_me_post', { p_id: post.id, p_found: false });
    setBusy(false);
    if (error) { setErr(findMeError(error)); return; }
    onClosedIt();
  };
  return (
    <Sheet title={t('fm.hasOpenTitle')} onClose={onClose}>
      <p style={{ margin: '0 0 8px', fontSize: 15, color: '#4b5563', lineHeight: 1.6 }}>{t('fm.hasOpenBody')}</p>
      <p style={{ margin: '0 0 16px', fontSize: 15, color: '#0f1115', fontWeight: 600 }}>{postName(post)}</p>
      {err && <p role="alert" className="fmw-err">{err}</p>}
      <div style={{ display: 'grid', gap: 10 }}>
        <button type="button" className="fm-btn red" onClick={closeIt} disabled={busy}>
          {busy ? t('fm.closing') : t('fm.closeAndNew')}
        </button>
        <button type="button" className="fm-btn" onClick={onView}>{t('fm.viewMyRequest')}</button>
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
      <p style={{ margin: '0 0 12px', fontSize: 14, color: '#6b7280', lineHeight: 1.5 }}>{t('fm.replyNote')}</p>
      <textarea rows={4} maxLength={2000} className="fmw-field" style={{ resize: 'vertical' }} value={msg} onChange={(e) => setMsg(e.target.value)} />
      {err && <p role="alert" className="fmw-err">{err}</p>}
      <button type="button" onClick={send} disabled={busy || !msg.trim()} className="fm-btn red" style={{ width: '100%', marginTop: 14 }}>
        {busy ? t('fm.sending') : t('fm.send')}
      </button>
    </Sheet>
  );
}
