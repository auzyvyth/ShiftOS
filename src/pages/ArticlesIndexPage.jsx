// /articles: search and topics on top, the newest news large with three more beside it, then a grid of
// pictures and titles. Picture defaults: config/articleCovers.js; uploads: console > Marketplace > Article pictures.
import React from 'react';
import { Helmet } from 'react-helmet';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import MarketplaceHeader from '../components/MarketplaceHeader';
import MarketplaceFooter from '../components/MarketplaceFooter';
import ArticleCover from '../components/articles/ArticleCover';
import useMarketplaceSettings from '../hooks/useMarketplaceSettings';
import { ARTICLES, BUYER_ARTICLE_CATEGORIES } from '../config/articleList';
import './articlesIndex.css';

const FIRST_ROWS = 9;
// Newest first; articles published the same day keep the owner's order from articleList.
const BY_DATE = [...ARTICLES].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
const TOPICS = [...new Set([...BUYER_ARTICLE_CATEGORIES, ...ARTICLES.map((a) => a.category)])]
  .filter((c) => ARTICLES.some((a) => a.category === c));
// The big card is the newest news; the three beside it are the newest other buyer articles.
const LEAD = BY_DATE.find((a) => a.category === 'Berita') || BY_DATE[0];
const SIDE = BY_DATE.filter((a) => a !== LEAD && BUYER_ARTICLE_CATEGORIES.includes(a.category)).slice(0, 3);

const textOf = (a) => `${a.title} ${a.description} ${a.category} ${a.keywords || ''}`.toLowerCase();

export default function ArticlesIndexPage() {
  const { t, i18n } = useTranslation();
  const { settings } = useMarketplaceSettings();
  const uploads = settings?.home_hero?.article_images;
  const [params, setParams] = useSearchParams();
  const [showAll, setShowAll] = React.useState(false);
  const q = params.get('q') || '';
  const topic = TOPICS.includes(params.get('topik')) ? params.get('topik') : '';

  // Search and topic live in the address, so Back from an article returns to the same results.
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const browsing = !words.length && !topic;
  const matches = browsing
    ? BY_DATE.filter((a) => a !== LEAD && !SIDE.includes(a))
    : BY_DATE.filter((a) => (!topic || a.category === topic) && words.every((w) => textOf(a).includes(w)));
  const cards = browsing && !showAll ? matches.slice(0, FIRST_ROWS) : matches;

  const date = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(
    i18n.language?.startsWith('en') ? 'en-MY' : 'ms-MY', { day: 'numeric', month: 'short', year: 'numeric' });
  // The line above every title: topic in red, then date and reading time.
  const kicker = (a) => (
    <small className="ar-kicker">
      <b>{a.category}</b>
      <span>{`${date(a.date)} · ${t('art.min', { n: a.readMins })}`}</span>
    </small>
  );

  const PAGE_TITLE = t('art.pageTitle');
  const PAGE_DESCRIPTION = t('art.pageDesc');
  return (
    <>
      <Helmet>
        <html lang={i18n.language?.startsWith('en') ? 'en' : 'ms'} />
        <title>{PAGE_TITLE}</title>
        <meta name="description" content={PAGE_DESCRIPTION} />
        <meta property="og:title" content={PAGE_TITLE} />
        <meta property="og:description" content={PAGE_DESCRIPTION} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://drevo.my/articles" />
        <link rel="canonical" href="https://drevo.my/articles" />
      </Helmet>

      <div className="ar-root">
        <MarketplaceHeader />

        <main className="ar-main">
          <header className="ar-head">
            <div>
              <h1>{t('art.h1')}</h1>
              <p>{t('art.intro')}</p>
              {t('art.langNote') && <p className="ar-note">{t('art.langNote')}</p>}
            </div>

            <div className="ar-search" role="search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={q}
                onChange={(e) => set('q', e.target.value)}
                placeholder={t('art.search')}
                aria-label={t('art.search')}
              />
              {q && <button type="button" onClick={() => set('q', '')} aria-label={t('art.clear')}><X size={16} /></button>}
            </div>

            <div className="ar-tabs">
              {['', ...TOPICS].map((c) => (
                <button key={c || 'all'} type="button" aria-pressed={topic === c} onClick={() => set('topik', c)}>
                  {c || t('art.all')}
                </button>
              ))}
            </div>
          </header>

          {browsing && (
            <section className="ar-top">
              <Link to={`/articles/${LEAD.slug}`} className="ar-lead">
                <span className="ar-studio"><ArticleCover slug={LEAD.slug} uploads={uploads} eager /></span>
                {kicker(LEAD)}
                <h2>{LEAD.title}</h2>
                <p>{LEAD.description}</p>
              </Link>
              <div className="ar-side">
                {SIDE.map((a) => (
                  <Link key={a.slug} to={`/articles/${a.slug}`}>
                    <span className="ar-studio"><ArticleCover slug={a.slug} uploads={uploads} eager /></span>
                    <span>
                      {kicker(a)}
                      <strong>{a.title}</strong>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="ar-list">
            <div className="ar-row">
              <h2>{browsing ? t('art.explore') : t('art.count', { n: matches.length })}</h2>
              {browsing && <p>{t('art.exploreBody')}</p>}
            </div>

            {!matches.length && <p className="ar-none">{t('art.none')}</p>}

            <div className="ar-grid">
              {cards.map((a) => (
                <Link key={a.slug} to={`/articles/${a.slug}`} className="ar-card">
                  <span className="ar-studio"><ArticleCover slug={a.slug} uploads={uploads} /></span>
                  {kicker(a)}
                  <strong>{a.title}</strong>
                  <span className="ar-desc">{a.description}</span>
                </Link>
              ))}
            </div>

            {browsing && !showAll && matches.length > FIRST_ROWS && (
              <button type="button" className="ar-more" onClick={() => setShowAll(true)}>
                {t('art.viewAll', { n: ARTICLES.length })}
              </button>
            )}
          </section>

          <div className="ar-cta">
            <div>
              <h2>{t('art.ctaTitle')}</h2>
              <p>{t('art.ctaBody')}</p>
            </div>
            <Link to="/showroom">{t('art.ctaBtn')}</Link>
          </div>
          <p className="ar-ai">{t('art.ai')}</p>
        </main>

        <MarketplaceFooter />
      </div>
    </>
  );
}
