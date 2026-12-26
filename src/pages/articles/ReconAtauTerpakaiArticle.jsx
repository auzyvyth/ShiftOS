import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "bila-patut-beli-recon-atau-terpakai",
  "title": "Bila Patut Beli Recon, Bila Patut Beli Terpakai Tempatan? (2026)",
  "description": "Panduan pilih ikut situasi: kereta harian, keluarga, model premium, bajet pinjaman dan alat ganti. Jawapan terus, bukan sekadar definisi.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 4,
  "eyebrow": "Panduan Memilih",
  "crumb": "Recon atau terpakai",
  "h1": [
    "Recon atau",
    "terpakai?"
  ]
};

const SUMMARY = [
  {
    "lead": "Pilih terpakai tempatan",
    "text": "untuk kereta harian yang senang dibaiki dan sejarahnya boleh disemak."
  },
  {
    "lead": "Pilih recon",
    "text": "untuk model atau spesifikasi yang sukar didapati di sini, seperti MPV atau SUV premium Jepun."
  },
  {
    "lead": "Untuk dua-dua",
    "text": "unit itu sendiri lebih penting daripada labelnya."
  }
];

const STATS = [];

const TOC = [
  {
    "id": "situasi",
    "label": "Ikut situasi"
  },
  {
    "id": "kos",
    "label": "Kos sebenar"
  },
  {
    "id": "putus",
    "label": "Tiga soalan"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Recon atau terpakai lebih berbaloi?",
    "a": "Bergantung kepada model dan unit. Terpakai tempatan biasanya lebih mudah diurus untuk kereta harian, manakala recon berbaloi apabila anda mahu model atau spesifikasi yang sukar didapati di sini."
  },
  {
    "q": "Kereta recon susah nak dapat loan?",
    "a": "Tidak semestinya. Banyak bank membiayai recon, tetapi kadar, margin dan had umur berbeza. Semak dengan bank sebelum bayar deposit."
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
    "to": "/articles/beza-kereta-recon-dan-terpakai",
    "cat": "Panduan Beli",
    "title": "Beza Kereta Recon & Terpakai: Mana Lebih Berbaloi?"
  },
  {
    "to": "/articles/cara-baca-auction-sheet-jepun",
    "cat": "Panduan Beli",
    "title": "Cara Baca Auction Sheet Jepun, Dengan Contoh"
  },
  {
    "to": "/articles/cara-kira-ansuran-kereta-dan-dsr",
    "cat": "Kewangan",
    "title": "Cara Kira Ansuran Kereta & DSR"
  }
];

export default function ReconAtauTerpakaiArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="recon" liveStat={{"label": "recon dijual sekarang", "noun": "recon"}}>
      <Section id="situasi" title="Pilih Ikut Situasi Anda">
        <CompareTable heads={["Situasi", "Recon", "Terpakai tempatan"]} labels={["Semua", "Recon", "Terpakai tempatan"]} rows={[["Kereta pertama, bajet ketat", "Kurang sesuai jika alat ganti mahal", "Biasanya pilihan lebih mudah"], ["Kereta harian jauh", "Sesuai jika model ada sokongan bengkel", "Sesuai, alat ganti mudah"], ["Mahu Alphard, Vellfire atau spesifikasi Jepun", "Pilihan utama", "Pilihan lebih terhad"], ["Mahu sejarah yang boleh disahkan", "Bergantung pada auction sheet", "Rekod servis dan JPJ tempatan"], ["Mahu baki waranti pengeluar", "Tiada", "Mungkin ada untuk unit baharu"], ["Sanggup tunggu unit yang betul", "Sesuai", "Sesuai"]]} />
      </Section>

      <Section id="kos" title="Kira Kos, Bukan Harga Sahaja">
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}><strong>Cukai jalan:</strong> enjin lebih besar bermakna bayaran lebih tinggi setiap tahun.</li>
          <li style={{ marginBottom: 8 }}><strong>Alat ganti:</strong> tanya harga dua atau tiga bahagian yang biasa rosak sebelum beli.</li>
          <li style={{ marginBottom: 8 }}><strong>Insurans:</strong> minta sebut harga untuk unit itu, bukan model secara umum.</li>
          <li style={{ marginBottom: 8 }}><strong>Pinjaman:</strong> kadar dan margin berbeza ikut umur kereta.</li>
        </ul>
      </Section>

      <Section id="putus" title="Tiga Soalan Sebelum Putuskan">
        <ol className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Siapa akan servis kereta ini, dan berapa jauh bengkelnya?</li>
          <li style={{ marginBottom: 8 }}>Kalau rosak bulan depan, adakah saya mampu baiki?</li>
          <li style={{ marginBottom: 8 }}>Apa bukti sejarah unit ini yang saya pegang?</li>
        </ol>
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
        <p style={{ fontWeight: 700, fontSize: 20, color: '#111827', margin: '0 0 8px' }}>Tak jumpa kereta yang sesuai?</p>
        <p style={{ color: '#4b5563', fontSize: 15, lineHeight: 1.6, margin: '0 0 20px' }}>Namakan kereta yang anda mahu di Find Me. Penjual yang ada kereta itu akan menjawab. Percuma untuk pembeli.</p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to="/find-me" className="ak-key" style={{ display: 'inline-flex' }}>Namakan kereta anda</Link>
          <Link to="/showroom?condition=used" style={{ color: '#111827', fontWeight: 600, fontSize: 14 }}>Lihat kereta terpakai</Link>
        </div>
      </div>
    </ArticlePage>
  );
}
