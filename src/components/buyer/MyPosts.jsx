// BUYER-POSTS: the buyer's own posts and highlights on /account. Draws nothing until the database answers, so the
// page looks as before while the tables are not there.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { splitFeed } from '../../utils/buyerPosts';
import { loadMyPosts } from '../../utils/buyerPostsApi';
import { Composer, HighlightRow, HighlightViewer, PostGrid, PostViewer } from './BuyerPosts';

export default function MyPosts({ userId, fullName, avatar, onName }) {
  const { t } = useTranslation();
  const [mine, setMine] = useState(null);
  const reload = useCallback(() => loadMyPosts(userId).then(setMine).catch(() => setMine(null)), [userId]);
  useEffect(() => { if (userId) reload(); }, [userId, reload]);
  // The colour pack follows the name on the public page, which can differ from the account name.
  useEffect(() => { onName?.(mine?.name || ''); }, [mine, onName]);
  const { posts, highlights } = useMemo(() => splitFeed(mine?.rows), [mine]);
  const [viewPost, setViewPost] = useState(null);
  const [viewHl, setViewHl] = useState(null);
  const [compose, setCompose] = useState(null);
  if (!mine) return null;
  const who = { name: mine.name || fullName, avatar };
  const any = posts.length > 0 || highlights.length > 0;
  return (
    <section id="posts" className="ac-section">
      <div className="ac-sec-head">
        <h2>{t('bp.title')}</h2>
        {any && mine.handle && <Link to={`/u/${mine.handle}`} className="ac-all">{t('bp.pageLink')} <ArrowRight size={15} /></Link>}
      </div>
      {!any && <p className="ac-note">{t('bp.empty')}</p>}
      <HighlightRow highlights={highlights} onOpen={setViewHl} onNew={() => setCompose({ kind: 'highlight' })} />
      <PostGrid posts={posts} onOpen={setViewPost} onNew={() => setCompose({ kind: 'post' })} />
      {viewPost && <PostViewer posts={posts} start={viewPost} who={who} ownerId={userId} onClose={() => setViewPost(null)} onChanged={reload} />}
      {viewHl && (
        <HighlightViewer
          highlight={highlights.find((h) => h.name === viewHl)} who={who} ownerId={userId}
          onClose={() => setViewHl(null)} onChanged={reload} onAdd={(name) => setCompose({ kind: 'highlight', name })}
        />
      )}
      {compose && (
        <Composer
          compose={compose} userId={userId} hasPage={!!mine.handle} pageName={who.name} highlights={highlights}
          onClose={() => setCompose(null)} onDone={reload}
        />
      )}
    </section>
  );
}
