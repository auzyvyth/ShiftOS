import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "checklist-puspakom-b2-pembeli",
  "title": "Checklist Puspakom B2 Untuk Pembeli Kereta Terpakai (2026)",
  "description": "B2 ialah pemeriksaan khas yang menilai casis dan struktur kereta. Bila pembeli perlu buat, beza dengan B5 (MV15) dan B7, dan checklist sebelum bayar.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 5,
  "eyebrow": "Panduan Pemeriksaan",
  "crumb": "Puspakom B2",
  "h1": [
    "Checklist B2",
    "untuk pembeli"
  ]
};

const SUMMARY = [
  {
    "lead": "B2",
    "text": "ialah pemeriksaan khas: casis, struktur dan pengenalan kenderaan diperiksa dengan lebih menyeluruh."
  },
  {
    "lead": "B5 (kini MV15) dan B7",
    "text": "ialah pengesahan untuk tukar nama dan pinjaman. Ia tidak menggantikan B2."
  },
  {
    "lead": "B2 tidak wajib",
    "text": "untuk jual beli biasa. Buat jika anda ragu tentang sejarah kemalangan atau pengubahsuaian."
  }
];

const STATS = [
  {
    "value": "3",
    "label": "pemeriksaan, tiga tujuan: MV15, B7 dan B2"
  }
];

const TOC = [
  {
    "id": "apa",
    "label": "Apa itu B2"
  },
  {
    "id": "beza",
    "label": "B2 vs MV15 vs B7"
  },
  {
    "id": "checklist",
    "label": "Checklist"
  },
  {
    "id": "tak",
    "label": "Apa B2 tak cover"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Adakah B2 wajib untuk beli kereta terpakai?",
    "a": "Tidak. Untuk pindah milik anda perlu MV15 (dahulu B5), dan B7 jika ambil pinjaman. B2 ialah pemeriksaan tambahan jika anda mahu menilai struktur kereta."
  },
  {
    "q": "Siapa patut bayar pemeriksaan B2?",
    "a": "Tiada peraturan tetap untuk jual beli biasa. Bincang dan tulis dalam perjanjian sebelum pemeriksaan dibuat."
  },
  {
    "q": "Adakah B7 sama dengan B2?",
    "a": "Tidak. B7 diminta oleh bank untuk sewa beli. Ia pengesahan, bukan penilaian struktur yang mendalam seperti B2."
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
    "to": "/articles/apa-itu-puspakom-b5-b7",
    "cat": "Pindah Milik",
    "title": "Puspakom B5 & B7 Untuk Apa?"
  },
  {
    "to": "/articles/risiko-beli-kereta-bawah-rm30000",
    "cat": "Panduan Beli",
    "title": "Risiko Beli Kereta Bawah RM30,000"
  },
  {
    "to": "/articles/cara-baca-auction-sheet-jepun",
    "cat": "Panduan Beli",
    "title": "Cara Baca Auction Sheet Jepun, Dengan Contoh"
  }
];

export default function PuspakomB2Article() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="used">
      <Section id="apa" title="Apa Itu Pemeriksaan B2?">
        <p className="ak-p">Puspakom menggelarnya pemeriksaan khas. Ia boleh mendedahkan kesan kemalangan lalu, pengubahsuaian struktur atau pembaikan besar yang pemeriksaan tukar nama mungkin tidak kesan.</p>
        <p className="ak-p">Dalam satu kes Tribunal Tuntutan Pengguna yang dilaporkan pada 2026, pembeli menang selepas membawa kereta itu untuk pemeriksaan B2 dan mengemukakan hasilnya.</p>
      </Section>

      <Section id="beza" title="Beza B2, MV15 (B5) dan B7">
        <CompareTable heads={["Pemeriksaan", "Untuk apa", "Bila perlu"]} labels={["Semua", "Untuk apa", "Bila perlu"]} rows={[["MV15 (dahulu B5)", "Sahkan pengenalan kereta untuk tukar nama", "Setiap pindah milik kereta terpakai"], ["B7", "Pengesahan untuk sewa beli", "Jika anda ambil pinjaman"], ["B2", "Penilaian casis dan struktur yang lebih mendalam", "Pilihan, jika anda mahu kepastian"]]} />
      </Section>

      <Section id="checklist" title="Checklist B2 Untuk Pembeli">
        <Checklist eyebrow="Sebelum pemeriksaan" title="Sebelum anda tempah" items={["Bersetuju dengan penjual secara bertulis siapa bayar pemeriksaan", "Tulis apa jadi pada deposit jika kereta gagal", "Padankan nombor casis dan enjin dengan geran", "Tempah di laman rasmi Puspakom dan semak yuran semasa (yuran pemprosesan tempahan RM5 sejak Januari 2026)"]} />
        <Checklist eyebrow="Selepas pemeriksaan" title="Sebelum anda bayar penuh" items={["Baca sendiri laporan asal, bukan gambar yang dipotong", "Tanya maksud setiap item yang gagal atau ditanda", "Minta pemeriksaan bengkel untuk enjin, gearbox dan elektrik", "Jangan bayar baki selagi perkara yang gagal belum diselesaikan"]} />
      </Section>

      <Section id="tak" title="Apa Yang B2 Tidak Jawab">
        <p className="ak-p">Pemeriksaan struktur bukan jaminan enjin atau gearbox sihat, dan bukan bukti jarak meter adalah betul. Untuk itu, minta rekod servis dan imbasan OBD daripada bengkel yang anda percaya.</p>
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
