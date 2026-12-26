import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "request-kereta-terpakai-malaysia",
  "title": "Request Kereta Terpakai Di Malaysia: Biar Salesman Hubungi Anda",
  "description": "Cara hantar permintaan kereta terpakai di Drevo, apa yang penjual nampak, cara pilih antara jawapan, dan cara kekal selamat.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 3,
  "eyebrow": "Cari Kereta",
  "crumb": "Request kereta",
  "h1": [
    "Request kereta,",
    "biar mereka hubungi"
  ]
};

const SUMMARY = [
  {
    "lead": "Anda hantar satu permintaan.",
    "text": "Penjual yang ada kereta itu menjawab, sehingga 5."
  },
  {
    "lead": "Privasi:",
    "text": "penjual hanya nampak kereta yang dicari sehingga anda membalas."
  },
  {
    "lead": "Percuma",
    "text": "untuk pembeli, dengan akaun pembeli percuma."
  }
];

const STATS = [
  {
    "value": "5",
    "label": "penjual paling ramai untuk satu permintaan"
  },
  {
    "value": "30",
    "label": "hari permintaan dibuka"
  }
];

const TOC = [
  {
    "id": "cara",
    "label": "Cara hantar"
  },
  {
    "id": "privasi",
    "label": "Apa penjual nampak"
  },
  {
    "id": "pilih",
    "label": "Cara pilih"
  },
  {
    "id": "selamat",
    "label": "Kekal selamat"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Bagaimana request kereta terpakai di Malaysia?",
    "a": "Di Drevo, buka Find Me, namakan kereta dan bajet anda, kemudian tunggu penjual yang ada kereta itu menjawab."
  },
  {
    "q": "Adakah semua permintaan mendapat jawapan?",
    "a": "Tidak. Hanya penjual yang ada kereta itu akan membalas, jadi model yang jarang atau bajet yang terlalu rendah mungkin tidak dapat jawapan."
  },
  {
    "q": "Nombor telefon saya akan tersebar?",
    "a": "Penjual tidak menerima nama, telefon atau email anda sehingga anda membalas mereka. Nombor WhatsApp untuk makluman, jika diberi, boleh dilihat oleh penjual yang menjawab."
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
    "to": "/articles/facebook-group-vs-request-kereta",
    "cat": "Panduan Beli",
    "title": "Post Di Facebook Group vs Guna Platform Request"
  },
  {
    "to": "/articles/risiko-beli-kereta-bawah-rm30000",
    "cat": "Panduan Beli",
    "title": "Risiko Beli Kereta Bawah RM30,000"
  }
];

export default function RequestKeretaArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="used">
      <Section id="cara" title="Cara Hantar Permintaan">
        <ol className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Buka <Link to="/find-me">Find Me</Link> dan pilih baharu atau terpakai.</li>
          <li style={{ marginBottom: 8 }}>Namakan jenama, model dan bajet anda.</li>
          <li style={{ marginBottom: 8 }}>Daftar atau log masuk akaun pembeli percuma, supaya jawapan sampai kepada anda.</li>
          <li style={{ marginBottom: 8 }}>Tunggu jawapan penjual, kemudian pilih siapa yang anda mahu balas.</li>
        </ol>
      </Section>

      <Section id="privasi" title="Apa Yang Penjual Nampak">
        <CompareTable heads={["Maklumat", "Sebelum anda balas", "Selepas anda balas"]} labels={["Semua", "Sebelum anda balas", "Selepas anda balas"]} rows={[["Kereta yang dicari", "Nampak", "Nampak"], ["Nama, telefon, email", "Tidak", "Penjual yang anda balas sahaja"]]} />
        <p className="ak-p">Jika anda memberi nombor WhatsApp untuk makluman, penjual yang menjawab boleh melihat nombor itu.</p>
      </Section>

      <Section id="pilih" title="Cara Pilih Antara Jawapan">
        <Checklist eyebrow="Banding setiap jawapan" title="Sebelum balas atau bayar" items={["Unit sebenar dengan tahun, jarak dan gambar", "Harga penuh, bukan ansuran sahaja", "Lokasi untuk tengok kereta", "Syarat deposit bertulis", "Halaman penjual dan cara mereka menjawab soalan"]} />
      </Section>

      <Section id="selamat" title="Kekal Selamat">
        <p className="ak-p">Drevo tidak menjual kereta itu. Jual beli adalah antara anda dan penjual. Semak kereta, geran dan dokumen sebelum membayar, dan baca <Link to="/articles/risiko-beli-kereta-bawah-rm30000">tanda penipuan yang biasa</Link>.</p>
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
