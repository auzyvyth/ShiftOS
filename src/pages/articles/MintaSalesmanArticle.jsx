import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "cara-minta-salesman-cari-kereta",
  "title": "Cara Minta Salesman Cari Kereta Untuk Anda (Dengan Contoh Mesej)",
  "description": "Maklumat yang salesman perlukan, contoh mesej yang boleh disalin, soalan yang patut ditanya, dan tanda amaran sebelum bayar deposit.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 4,
  "eyebrow": "Cari Kereta",
  "crumb": "Minta salesman cari",
  "h1": [
    "Minta salesman",
    "cari kereta"
  ]
};

const SUMMARY = [
  {
    "lead": "Beri lima perkara:",
    "text": "model, julat tahun, bajet atau ansuran, keadaan (terpakai, recon atau baharu) dan bila anda perlukan."
  },
  {
    "lead": "Lebih jelas permintaan,",
    "text": "lebih tepat jawapan yang anda dapat."
  },
  {
    "lead": "Jangan bayar",
    "text": "sebelum nampak kereta dan dokumennya."
  }
];

const STATS = [];

const TOC = [
  {
    "id": "maklumat",
    "label": "Apa nak beritahu"
  },
  {
    "id": "contoh",
    "label": "Contoh mesej"
  },
  {
    "id": "soalan",
    "label": "Soalan balik"
  },
  {
    "id": "amaran",
    "label": "Tanda amaran"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Salesman boleh cari kereta yang tiada dalam stok mereka?",
    "a": "Ramai salesman boleh dapatkan unit melalui rangkaian mereka. Tanya terus, dan minta butiran unit sebenar sebelum bayar apa-apa."
  },
  {
    "q": "Perlu bayar salesman untuk cari kereta?",
    "a": "Tanya dahulu dan dapatkan jawapan bertulis. Di Drevo Find Me, menghantar permintaan adalah percuma untuk pembeli."
  },
  {
    "q": "Bagaimana minta ramai salesman sekali gus?",
    "a": "Guna Find Me di Drevo. Anda tulis sekali, dan penjual yang ada kereta itu akan menjawab, sehingga 5 penjual."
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
    "to": "/articles/cari-kereta-tanpa-tengok-listing",
    "cat": "Panduan Beli",
    "title": "Nak Cari Kereta Tapi Malas Tengok Listing"
  },
  {
    "to": "/articles/risiko-beli-kereta-bawah-rm30000",
    "cat": "Panduan Beli",
    "title": "Risiko Beli Kereta Bawah RM30,000"
  },
  {
    "to": "/articles/cara-kira-ansuran-kereta-dan-dsr",
    "cat": "Kewangan",
    "title": "Cara Kira Ansuran Kereta & DSR"
  }
];

export default function MintaSalesmanArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="used">
      <Section id="maklumat" title="Maklumat Yang Perlu Diberi">
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Jenama dan model, serta model kedua jika anda terbuka</li>
          <li style={{ marginBottom: 8 }}>Julat tahun dan had jarak perjalanan</li>
          <li style={{ marginBottom: 8 }}>Bajet tunai, atau ansuran bulanan yang anda selesa</li>
          <li style={{ marginBottom: 8 }}>Terpakai, recon atau baharu</li>
          <li style={{ marginBottom: 8 }}>Warna dan transmisi, jika penting</li>
          <li style={{ marginBottom: 8 }}>Ada kereta untuk trade-in atau tidak</li>
          <li style={{ marginBottom: 8 }}>Lokasi anda dan bila anda mahu ambil kereta</li>
        </ul>
      </Section>

      <Section id="contoh" title="Contoh Mesej (Salin Dan Ubah)">
        <div className="ak-card" style={{ padding: 20 }}><p className="ak-p" style={{ margin: 0 }}>Salam, saya cari Perodua Myvi 1.5, tahun 2019 hingga 2021, auto. Bajet ansuran sekitar RM600 sebulan, loan bank. Saya di Pulau Pinang dan mahu ambil dalam sebulan. Ada unit yang sesuai? Boleh kongsi tahun, jarak, harga dan gambar.</p></div>
        <p className="ak-p">Ini contoh sahaja. Tukar model, bajet dan lokasi ikut keperluan anda.</p>
      </Section>

      <Section id="soalan" title="Soalan Yang Patut Anda Tanya">
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Unit ini milik siapa, dan di mana saya boleh tengok?</li>
          <li style={{ marginBottom: 8 }}>Harga itu termasuk apa: pindah milik, waranti, servis?</li>
          <li style={{ marginBottom: 8 }}>Ada rekod servis, atau auction sheet untuk recon?</li>
          <li style={{ marginBottom: 8 }}>Deposit berapa, dan bila ia dipulangkan?</li>
        </ul>
      </Section>

      <Section id="amaran" title="Tanda Amaran">
        <Checklist eyebrow="Berhenti dan semak" title="Jika ada salah satu" items={["Diminta bayar sebelum boleh tengok kereta", "Akaun bank atas nama orang lain", "Tidak mahu tunjuk geran atau nombor casis", "Desakan bahawa ada pembeli lain menunggu"]} />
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
        <p style={{ fontWeight: 700, fontSize: 20, color: '#111827', margin: '0 0 8px' }}>Tulis sekali, bukan sepuluh kali</p>
        <p style={{ color: '#4b5563', fontSize: 15, lineHeight: 1.6, margin: '0 0 20px' }}>Namakan kereta yang anda mahu. Penjual yang ada kereta itu akan menjawab. Percuma untuk pembeli, tiada kewajipan membeli.</p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to="/find-me" className="ak-key" style={{ display: 'inline-flex' }}>Namakan kereta anda</Link>
          <Link to="/showroom?condition=used" style={{ color: '#111827', fontWeight: 600, fontSize: 14 }}>Atau tengok showroom</Link>
        </div>
      </div>
    </ArticlePage>
  );
}
