// "Sumber" list at the end of an article: each official fact links to where it came from
// (JPJ, PUSPAKOM, Bank Negara, UMW Toyota, JPDP). Why: AI search and Google trust and cite a
// page more when its facts point to the source (owner picked "Source links in articles" from
// the AI SEO checklist, 2026-12-22).
//
// WHERE THINGS CONNECT
// - Each article keeps its own list in its own file: `const SOURCES = [{ org, title, url }]`,
//   then `<ArticleSources items={SOURCES} />` near the bottom. Never import the list from a
//   config file: tools/generate-article-pages.mjs turns every import into nothing, so a list
//   that lives elsewhere would vanish from the crawler page.
// - Crawlers never run this component. tools/generate-article-pages.mjs has a plain-HTML
//   stand-in with the same name (KIT_STANDINS.ArticleSources). Change the words here, change
//   them there too.
// - Only link a page you have opened and that says what the article says. `title` is our own
//   short description in Malay, not text copied from the page.
//
// Design rules (owner): white background, no tint, no pills, no badges. Links in red text.
import React from 'react';

const H2 = { fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 12 };
const NOTE = { color: '#4b5563', lineHeight: 1.75, marginBottom: 12, fontSize: 14 };
const LIST = { padding: '0 0 0 18px', margin: 0, color: '#4b5563', fontSize: 14, lineHeight: 1.7 };
const LINK = { color: '#dc2626' };

export default function ArticleSources({ title = 'Sumber', note, items = [] }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 style={H2}>{title}</h2>
      {note && <p style={NOTE}>{note}</p>}
      <ul style={LIST}>
        {items.map((s) => (
          <li key={s.url}>
            {s.org}: <a href={s.url} target="_blank" rel="noopener noreferrer" style={LINK}>{s.title}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
