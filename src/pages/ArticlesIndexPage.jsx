import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Clock, ChevronRight, BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import MarketplaceHeader from '../components/MarketplaceHeader';
import MarketplaceFooter from '../components/MarketplaceFooter';
import { ARTICLES } from '../config/articleList';


export default function ArticlesIndexPage() {
  const { t, i18n } = useTranslation();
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

      <div style={{ minHeight: '100vh', background: '#F7F6F2', fontFamily: "system-ui, sans-serif" }}>
        <MarketplaceHeader />

        <main style={{ paddingTop: 72, maxWidth: 800, margin: '0 auto', padding: '72px 20px 64px' }}>

          {/* Breadcrumb */}
          <nav style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9ca3af', marginBottom: 32 }}>
            <Link to="/" style={{ color: '#9ca3af', textDecoration: 'none' }}>{t('art.home')}</Link>
            <ChevronRight size={12} />
            <span style={{ color: '#6b7280' }}>{t('art.crumb')}</span>
          </nav>

          {/* Header */}
          <header style={{ marginBottom: 40 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <BookOpen size={16} style={{ color: '#dc2626' }} />
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#dc2626' }}>{t('art.eyebrow')}</span>
            </div>
            <h1 style={{ fontSize: 'clamp(1.8rem,5vw,2.6rem)', fontWeight: 800, color: '#111827', margin: '0 0 12px', fontFamily: "'Bebas Neue', sans-serif", letterSpacing: '0.02em' }}>
              {t('art.h1')}
            </h1>
            <p style={{ color: '#6b7280', fontSize: 15, lineHeight: 1.7, maxWidth: 560, margin: 0 }}>
              {t('art.intro')}
            </p>
            {t('art.langNote') && (
              <p style={{ margin: '10px 0 0', fontSize: 13, color: '#6b7280', lineHeight: 1.6 }}>{t('art.langNote')}</p>
            )}
            <p style={{ margin: '12px 0 0', fontSize: 11, color: '#b8bcc4', fontStyle: 'italic' }}>
              {t('art.ai')}
            </p>
          </header>

          {/* Articles list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {ARTICLES.map((article) => (
              <Link
                key={article.slug}
                to={`/articles/${article.slug}`}
                style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: '20px 22px', textDecoration: 'none', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#dc2626', background: 'rgba(220,38,38,0.08)', padding: '3px 8px', borderRadius: 99 }}>
                      {article.category}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#9ca3af' }}>
                      <Clock size={10} />
                      {t('art.min', { n: article.readMins })}
                    </span>
                  </div>
                  <p style={{ fontWeight: 700, color: '#111827', fontSize: 15, lineHeight: 1.4, margin: '0 0 6px' }}>
                    {article.title}
                  </p>
                  <p style={{ color: '#6b7280', fontSize: 13, lineHeight: 1.6, margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {article.description}
                  </p>
                </div>
                <ChevronRight size={18} style={{ color: '#d1d5db', flexShrink: 0, marginTop: 4 }} />
              </Link>
            ))}
          </div>

          {/* CTA */}
          <div style={{ marginTop: 48, background: 'rgba(220,38,38,0.05)', border: '1px solid rgba(220,38,38,0.15)', borderRadius: 14, padding: 28, textAlign: 'center' }}>
            <p style={{ fontWeight: 700, fontSize: 18, color: '#111827', marginBottom: 8 }}>{t('art.ctaTitle')}</p>
            <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 20 }}>
              {t('art.ctaBody')}
            </p>
            <Link to="/showroom" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: 14, padding: '10px 22px', borderRadius: 10, textDecoration: 'none' }}>
              {t('art.ctaBtn')}
            </Link>
          </div>

        </main>

        <MarketplaceFooter />
      </div>
    </>
  );
}
