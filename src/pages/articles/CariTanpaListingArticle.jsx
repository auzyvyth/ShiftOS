import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "cari-kereta-tanpa-tengok-listing",
  "title": "Nak Cari Kereta Tapi Malas Tengok Listing? Cara Lain Selain Scroll",
  "description": "Penat scroll iklan kereta? Namakan model dan bajet anda sekali, dan biar penjual yang ada kereta itu menjawab. Bila cara ini sesuai, dan bila tidak.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 3,
  "eyebrow": "Cari Kereta",
  "crumb": "Malas tengok listing",
  "h1": [
    "Malas scroll",
    "listing kereta?"
  ]
};

const SUMMARY = [
  {
    "lead": "Daripada scroll,",
    "text": "anda namakan kereta yang anda mahu sekali sahaja."
  },
  {
    "lead": "Penjual yang ada kereta itu",
    "text": "menjawab, sehingga 5 penjual bagi setiap permintaan."
  },
  {
    "lead": "Tidak dijamin:",
    "text": "kalau tiada penjual yang ada unit itu, anda tidak akan dapat jawapan."
  }
];

const STATS = [];

const TOC = [
  {
    "id": "penat",
    "label": "Kenapa penat"
  },
  {
    "id": "cara",
    "label": "Cara lain"
  },
  {
    "id": "bila",
    "label": "Bila sesuai"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Ada cara cari kereta tanpa scroll listing?",
    "a": "Ya. Di Drevo anda boleh namakan kereta yang dicari di Find Me, dan penjual yang ada kereta itu akan menjawab."
  },
  {
    "q": "Adakah percuma?",
    "a": "Ya, percuma untuk pembeli dan tiada kewajipan membeli."
  },
  {
    "q": "Berapa lama permintaan dibuka?",
    "a": "30 hari, dan anda boleh menutupnya lebih awal. Satu permintaan aktif pada satu masa."
  }
];

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Article',
      headline: ARTICLE.title,
      description: ARTICLE.description,
      datePublished: ARTICLE.datePublished,
      dateModified: ARTICLE.dateModified,
      author: { '@type': 'Organization', name: 'Drevo Malaysia' },
      publisher: { '@type': 'Organization', name: 'Drevo Malaysia', url: SITE_URL },
      url: `${SITE_URL}/articles/${ARTICLE.slug}`,
      inLanguage: 'ms',
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQS.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ],
};

const READ_MORE = [
  {
    "to": "/articles/cara-minta-salesman-cari-kereta",
    "cat": "Panduan Beli",
    "title": "Cara Minta Salesman Cari Kereta Untuk Anda"
  },
  {
    "to": "/articles/request-kereta-terpakai-malaysia",
    "cat": "Panduan Beli",
    "title": "Request Kereta Terpakai: Biar Salesman Hubungi Anda"
  },
  {
    "to": "/articles/harga-axia-myvi-saga-bezza-terpakai",
    "cat": "Panduan Beli",
    "title": "Harga Axia, Myvi, Saga & Bezza Terpakai"
  }
];

export default function CariTanpaListingArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="used">
      <Section id="penat" title="Kenapa Scroll Listing Memenatkan">
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Iklan yang sama muncul berkali-kali</li>
          <li style={{ marginBottom: 8 }}>Unit sudah terjual tetapi iklan masih ada</li>
          <li style={{ marginBottom: 8 }}>Perlu tanya satu per satu untuk tahu harga sebenar</li>
          <li style={{ marginBottom: 8 }}>Nombor telefon anda sampai ke ramai orang sebelum anda pun pilih kereta</li>
        </ul>
      </Section>

      <Section id="cara" title="Cara Request: Tiga Langkah">
        <ol className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}><strong>Namakan kereta.</strong> Jenama, model dan bajet dalam beberapa soalan ringkas.</li>
          <li style={{ marginBottom: 8 }}><strong>Penjual menjawab.</strong> Penjual aktif di Drevo dimaklumkan. Hanya yang ada kereta itu akan menjawab.</li>
          <li style={{ marginBottom: 8 }}><strong>Anda pilih.</strong> Anda tentukan siapa yang boleh menghubungi anda.</li>
        </ol>
      </Section>

      <Section id="bila" title="Bila Cara Ini Sesuai, Bila Tidak">
        <CompareTable heads={["Situasi anda", "Request", "Tengok listing"]} labels={["Semua", "Request", "Tengok listing"]} rows={[["Sudah tahu model dan bajet", "Sesuai", "Boleh"], ["Masih tengok-tengok", "Kurang sesuai", "Lebih sesuai"], ["Perlukan kereta hari ini juga", "Mungkin lambat", "Hubungi penjual terus"], ["Tak mahu ramai orang dapat nombor anda", "Sesuai", "Kurang sesuai"]]} />
      </Section>

      <Section id="faq" title="Soalan Lazim (FAQ)">
        <Faq items={FAQS} />
      </Section>

      <Section id="seterusnya" title="Baca Seterusnya">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 14 }}>
          {READ_MORE.map(({ to, cat, title }) => (
            <Link key={to} to={to} className="ak-card ak-lift" style={{ padding: 20, textDecoration: 'none', display: 'block' }}>
              <p className="ak-eyebrow" style={{ color: '#dc2626', margin: '0 0 8px' }}>{cat}</p>
              <p style={{ fontWeight: 700, color: '#111827', fontSize: 16, lineHeight: 1.4, margin: 0 }}>{title}</p>
            </Link>
          ))}
        </div>
      </Section>

      <div className="ak-card" style={{ padding: 28, textAlign: 'center' }}>
        <p style={{ fontWeight: 700, fontSize: 20, color: '#111827', margin: '0 0 8px' }}>Cuba Find Me</p>
        <p style={{ color: '#4b5563', fontSize: 15, lineHeight: 1.6, margin: '0 0 20px' }}>Namakan kereta yang anda mahu. Penjual yang ada kereta itu akan menjawab. Percuma untuk pembeli, tiada kewajipan membeli.</p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to="/find-me" className="ak-key" style={{ display: 'inline-flex' }}>Namakan kereta anda</Link>
          <Link to="/showroom?condition=used" style={{ color: '#111827', fontWeight: 600, fontSize: 14 }}>Atau tengok showroom</Link>
        </div>
      </div>
    </ArticlePage>
  );
}
