// BUYER-POSTS: a buyer's public page, /u/:handle. Name, photo, highlights and a 3-across grid; a post opens full
// screen and swipes up to the next. Read only, with Report on every post. Kept out of search engines.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Share2, User } from 'lucide-react';
import { supabase } from '../supabaseClient';
import MarketplaceHeader from '../components/MarketplaceHeader';
import MarketplaceFooter from '../components/MarketplaceFooter';
import { Avatar, HighlightRow, HighlightViewer, PostGrid, PostViewer, ReportSheet } from '../components/buyer/BuyerPosts';
import { splitFeed } from '../utils/buyerPosts';
import { loadBuyerPage } from '../utils/buyerPostsApi';
import { packFor } from '../utils/buyerPack';
import { initialFor } from '../utils/accountInitial';
import './AccountPage.css';
import '../components/buyer/BuyerPack.css';

export default function BuyerProfilePage() {
  const { handle } = useParams();
  const { t } = useTranslation();
  const [state, setState] = useState({ loading: true, page: null, failed: false });
  const [mine, setMine] = useState(false);
  const [viewPost, setViewPost] = useState(null);
  const [viewHl, setViewHl] = useState(null);
  const [reportId, setReportId] = useState(null);

  const load = useCallback(() => {
    setState({ loading: true, page: null, failed: false });
    loadBuyerPage(handle)
      .then(({ page, failed }) => setState({ loading: false, page, failed }))
      .catch(() => setState({ loading: false, page: null, failed: true }));
  }, [handle]);
  useEffect(() => { load(); }, [load]);

  // Is this the visitor's own page? Then no Report button, a way back to manage it instead.
  useEffect(() => {
    let active = true;
    setMine(false);
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const own = await supabase.from('buyer_pages').select('handle').eq('user_id', data.session.user.id).maybeSingle();
      if (active) setMine(own.data?.handle === handle);
    });
    return () => { active = false; };
  }, [handle]);

  const { page, loading, failed } = state;
  const { posts, highlights } = useMemo(() => splitFeed(page?.posts), [page]);
  const who = { name: page?.name || '', avatar: page?.avatar || '' };
  const onReport = mine ? null : setReportId;

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: who.name, url });
      else { await navigator.clipboard.writeText(url); toast.success(t('bp.copied')); }
    } catch { /* the share sheet was closed */ }
  };

  return (
    <div className={`ac-page bp-pack bp-pack--${packFor(who.name)}`}>
      <Helmet>
        <title>{page ? t('bp.pageTitle', { name: who.name }) : 'Drevo'}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <MarketplaceHeader />
      <main className="ac-wrap bp-wrap">
        {loading ? <p className="ac-muted">{t('acct.loading')}</p> : failed ? (
          <div className="ac-card ac-empty">
            <p>{t('bp.loadFail')}</p>
            <button type="button" className="ac-btn" onClick={load}>{t('bp.retry')}</button>
          </div>
        ) : !page ? (
          <div className="ac-card ac-empty">
            <p><b>{t('bp.notFoundT')}</b><br />{t('bp.notFound')}</p>
            <Link to="/showroom" className="ac-btn xd-crimson-fill">{t('bp.browse')}</Link>
          </div>
        ) : (
          <>
            <header className="bp-head">
              <span className="bp-cover" aria-hidden="true" />
              {who.avatar
                ? <Avatar src={who.avatar} size={92} />
                : <span className="bp-face" aria-hidden="true">{initialFor(who.name) || <User size={40} />}</span>}
              <h1>{who.name}</h1>
              <p className="ac-muted">{t('bp.postCount', { count: posts.length })}</p>
              <div>
                <button type="button" className="ac-btn bp-share" onClick={share}><Share2 size={14} /> {t('bp.share')}</button>
                {mine && <Link to="/account" className="ac-btn">{t('bp.manage')}</Link>}
              </div>
            </header>
            <HighlightRow highlights={highlights} onOpen={setViewHl} />
            <PostGrid posts={posts} onOpen={setViewPost} />
          </>
        )}
      </main>
      <MarketplaceFooter />
      {viewPost && <PostViewer posts={posts} start={viewPost} who={who} onClose={() => setViewPost(null)} onReport={onReport} />}
      {viewHl && <HighlightViewer highlight={highlights.find((h) => h.name === viewHl)} who={who} onClose={() => setViewHl(null)} onReport={onReport} />}
      {reportId && <ReportSheet postId={reportId} onClose={() => setReportId(null)} />}
    </div>
  );
}
