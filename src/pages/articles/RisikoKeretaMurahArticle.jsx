import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "risiko-beli-kereta-bawah-rm30000",
  "title": "Risiko Beli Kereta Bawah RM30,000: Scam, Banjir & Meter Diubah (2026)",
  "description": "Tanda penipuan iklan kereta murah, kereta bekas banjir, meter jarak diubah dan sejarah kemalangan yang disembunyikan, serta apa perlu buat sebelum bayar.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 6,
  "eyebrow": "Panduan Beli Selamat",
  "crumb": "Risiko kereta murah",
  "h1": [
    "Kereta bawah",
    "RM30,000"
  ]
};

const SUMMARY = [
  {
    "lead": "Harga terlalu murah",
    "text": "dan desakan bayar deposit segera ialah tanda bahaya paling biasa."
  },
  {
    "lead": "Jangan bayar",
    "text": "sebelum melihat kereta, geran dan orang yang menjualnya."
  },
  {
    "lead": "Semak akaun bank",
    "text": "di portal Semak Mule polis sebelum pindahkan wang."
  }
];

const STATS = [
  {
    "value": "997",
    "label": "Pusat Respons Scam Kebangsaan"
  },
  {
    "value": "1,622",
    "label": "kes kenderaan di Tribunal Pengguna, 2020 hingga pertengahan 2026"
  }
];

const TOC = [
  {
    "id": "scam",
    "label": "Iklan palsu"
  },
  {
    "id": "banjir",
    "label": "Kereta banjir"
  },
  {
    "id": "meter",
    "label": "Meter diubah"
  },
  {
    "id": "semak",
    "label": "Sebelum bayar"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Adakah semua kereta bawah RM30,000 berisiko?",
    "a": "Tidak semestinya. Banyak kereta dalam julat ini elok. Risikonya datang daripada kereta lama yang kurang dijaga dan iklan palsu yang guna harga murah sebagai umpan."
  },
  {
    "q": "Apa perlu buat jika sudah terpindahkan wang kepada scammer?",
    "a": "Hubungi Pusat Respons Scam Kebangsaan di 997 secepat mungkin dan buat laporan polis. Simpan semua mesej dan bukti bayaran."
  },
  {
    "q": "Deposit kereta boleh dipulangkan?",
    "a": "Bergantung kepada apa yang dipersetujui. Tulis syarat pemulangan sebelum bayar, contohnya jika pinjaman ditolak atau pemeriksaan gagal."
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
    "to": "/articles/checklist-puspakom-b2-pembeli",
    "cat": "Panduan Beli",
    "title": "Checklist Puspakom B2 Untuk Pembeli"
  },
  {
    "to": "/articles/harga-axia-myvi-saga-bezza-terpakai",
    "cat": "Panduan Beli",
    "title": "Harga Axia, Myvi, Saga & Bezza Terpakai"
  },
  {
    "to": "/articles/cara-kira-ansuran-kereta-dan-dsr",
    "cat": "Kewangan",
    "title": "Cara Kira Ansuran Kereta & DSR"
  }
];

export default function RisikoKeretaMurahArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="used">
      <Section id="scam" title="Penipuan Iklan Kereta Murah">
        <p className="ak-p">Pada November 2026, seorang lelaki di Tanjung Malim dilaporkan rugi RM23,580 selepas melihat iklan SUV murah di Facebook. Dia diminta membayar beberapa kali ke tiga akaun berbeza untuk deposit, insurans penghantaran dan cagaran. Alamat untuk ambil kereta itu rupanya palsu.</p>
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Penjual enggan berjumpa atau menunjukkan kereta</li>
          <li style={{ marginBottom: 8 }}>Diminta bayar ke beberapa akaun, atau akaun atas nama lain</li>
          <li style={{ marginBottom: 8 }}>Alasan kereta perlu dihantar dahulu selepas bayaran</li>
          <li style={{ marginBottom: 8 }}>Harga jauh di bawah iklan lain untuk model dan tahun yang sama</li>
        </ul>
      </Section>

      <Section id="banjir" title="Tanda Kereta Bekas Banjir">
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Bau hapak yang kembali walaupun sudah diwangikan</li>
          <li style={{ marginBottom: 8 }}>Karat pada rel tempat duduk, skru bawah karpet atau pedal</li>
          <li style={{ marginBottom: 8 }}>Kesan lumpur atau garis air di ruang but dan bawah tayar ganti</li>
          <li style={{ marginBottom: 8 }}>Lampu amaran atau fungsi elektrik yang sekejap hidup sekejap mati</li>
        </ul>
      </Section>

      <Section id="meter" title="Meter Jarak Diubah">
        <p className="ak-p">Bandingkan jarak pada meter dengan rekod servis, pelekat servis lama dan haus pada stereng, pedal dan tempat duduk. Meter rendah pada kereta yang nampak sangat haus patut dipersoalkan. Pemeriksaan tukar nama biasa tidak membuktikan jarak itu betul.</p>
      </Section>

      <Section id="semak" title="Sebelum Anda Bayar">
        <Checklist eyebrow="Senarai semak" title="Selesaikan ikut turutan" items={["Lihat kereta secara fizikal, pada waktu siang", "Padankan nombor casis dan enjin dengan geran", "Sahkan penjual ialah pemilik atau wakil yang ada surat kebenaran", "Semak baki pinjaman dan minta surat penyelesaian bank", "Buat pemeriksaan MV15, dan B2 jika ragu", "Semak nombor akaun di Semak Mule", "Ambil resit bertulis yang menyatakan bila deposit dipulangkan"]} />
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
