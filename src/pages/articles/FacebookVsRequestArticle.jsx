import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "facebook-group-vs-request-kereta",
  "title": "Post Di Facebook Group vs Platform Request: Mana Lebih Baik Cari Kereta?",
  "description": "Banding secara jujur: jangkauan, privasi, spam, risiko scam dan kualiti jawapan antara post di group Facebook dengan hantar permintaan kereta.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 3,
  "eyebrow": "Cari Kereta",
  "crumb": "Facebook vs request",
  "h1": [
    "Facebook group",
    "atau request?"
  ]
};

const SUMMARY = [
  {
    "lead": "Group Facebook",
    "text": "boleh capai lebih ramai orang dan mungkin dapat lebih banyak jawapan."
  },
  {
    "lead": "Platform request",
    "text": "menjaga butiran anda dan menghadkan siapa yang menjawab."
  },
  {
    "lead": "Anda boleh guna dua-dua.",
    "text": "Apa pun caranya, semak penjual sebelum bayar."
  }
];

const STATS = [];

const TOC = [
  {
    "id": "banding",
    "label": "Perbandingan"
  },
  {
    "id": "fb",
    "label": "Jika guna Facebook"
  },
  {
    "id": "pilih",
    "label": "Mana pilih"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Lebih baik post di Facebook group atau guna platform request?",
    "a": "Group Facebook memberi jangkauan lebih luas. Platform request seperti Drevo Find Me menjaga butiran anda dan hanya penjual yang ada kereta itu akan menjawab. Anda boleh guna kedua-duanya."
  },
  {
    "q": "Bagaimana elak scam bila cari kereta di Facebook?",
    "a": "Jangan bayar sebelum melihat kereta dan geran, semak nombor akaun di Semak Mule, dan hubungi 997 jika anda sudah terpindahkan wang kepada scammer."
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
    "to": "/articles/request-kereta-terpakai-malaysia",
    "cat": "Panduan Beli",
    "title": "Request Kereta Terpakai: Biar Salesman Hubungi Anda"
  },
  {
    "to": "/articles/risiko-beli-kereta-bawah-rm30000",
    "cat": "Panduan Beli",
    "title": "Risiko Beli Kereta Bawah RM30,000"
  },
  {
    "to": "/articles/cari-kereta-tanpa-tengok-listing",
    "cat": "Panduan Beli",
    "title": "Nak Cari Kereta Tapi Malas Tengok Listing"
  }
];

export default function FacebookVsRequestArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="used">
      <Section id="banding" title="Perbandingan Terus">
        <CompareTable heads={["Perkara", "Group Facebook", "Drevo Find Me"]} labels={["Semua", "Group Facebook", "Drevo Find Me"]} rows={[["Jangkauan", "Luas, ikut saiz group", "Penjual di Drevo sahaja, belum seramai group besar"], ["Siapa boleh jawab", "Sesiapa sahaja", "Penjual berdaftar, sehingga 5"], ["Butiran anda", "Profil anda terbuka kepada ahli group", "Disimpan sehingga anda balas penjual"], ["Mesej tak berkaitan", "Biasa berlaku", "Kurang, kerana hanya penjual yang ada kereta itu menjawab"], ["Kos", "Percuma", "Percuma untuk pembeli"]]} />
      </Section>

      <Section id="fb" title="Jika Anda Post Di Group">
        <Checklist eyebrow="Lindungi diri" title="Sebelum dan selepas post" items={["Jangan tulis nombor telefon dalam post", "Semak umur dan sejarah profil yang menghubungi anda", "Jangan bayar deposit melalui mesej sahaja", "Semak nombor akaun di Semak Mule", "Padam post selepas jumpa kereta"]} />
      </Section>

      <Section id="pilih" title="Mana Patut Anda Pilih?">
        <p className="ak-p">Kalau anda cari model yang jarang dan mahu jangkauan seluas mungkin, group Facebook yang khusus untuk model itu boleh membantu. Kalau anda mahu beberapa jawapan yang berkaitan tanpa berkongsi butiran dengan orang ramai, hantar permintaan.</p>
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
