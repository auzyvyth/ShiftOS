import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// "Apa itu Drevo": a short, plain answer for people (and search engines) who land on
// the homepage and ask what this is. The same words are in api/og.js for crawlers.
export default function AboutDrevo() {
  const { t } = useTranslation();
  const link = { color: '#111827', fontWeight: 600 };
  return (
    <div style={{ background: '#fff' }}>
    <section aria-labelledby="about-drevo" style={{ maxWidth: 760, margin: '0 auto', padding: '40px 20px', minWidth: 0 }}>
      <h2 id="about-drevo" style={{ margin: '0 0 8px', fontSize: 22, color: '#111827' }}>{t('sp2.about.h')}</h2>
      <p style={{ margin: '0 0 12px', fontSize: 15, lineHeight: 1.6, color: '#4b5563' }}>{t('sp2.about.p1')}</p>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.8, display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
        <Link to="/for-salesmen" style={link}>{t('sp2.about.salesmen')}</Link>
        <Link to="/shiftos" style={link}>{t('sp2.about.dealers')}</Link>
        <Link to="/calculator" style={link}>{t('sp2.about.calc')}</Link>
        <Link to="/plans" style={link}>{t('sp2.about.plans')}</Link>
        <Link to="/articles" style={link}>{t('sp2.about.articles')}</Link>
      </p>
    </section>
    </div>
  );
}
