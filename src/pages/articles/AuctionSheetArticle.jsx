import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "cara-baca-auction-sheet-jepun",
  "title": "Cara Baca Auction Sheet Jepun: Gred, Kod Kerosakan & Contoh (2026)",
  "description": "Maksud gred 4.5, 4, 3.5, R dan RA, gred dalaman A hingga E, serta kod A1, U2, W1 dan XX pada auction sheet kereta recon, dengan contoh bacaan.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 6,
  "eyebrow": "Panduan Kereta Recon",
  "crumb": "Auction sheet",
  "h1": [
    "Cara baca",
    "auction sheet Jepun"
  ]
};

const SUMMARY = [
  {
    "lead": "Gred keseluruhan",
    "text": "memberi gambaran cepat. Ramai pembeli menyasarkan gred 4 ke atas."
  },
  {
    "lead": "Peta kerosakan",
    "text": "guna huruf untuk jenis kerosakan dan nombor untuk saiz. Semakin besar nombor, semakin teruk."
  },
  {
    "lead": "Setiap rumah lelong",
    "text": "ada cara gred sendiri. Gred 4 dari satu lelong tidak semestinya sama dengan yang lain."
  }
];

const STATS = [
  {
    "value": "R / RA",
    "label": "tanda pernah dibaiki akibat kerosakan struktur"
  }
];

const TOC = [
  {
    "id": "gred",
    "label": "Gred keseluruhan"
  },
  {
    "id": "dalaman",
    "label": "Gred dalaman"
  },
  {
    "id": "kod",
    "label": "Kod kerosakan"
  },
  {
    "id": "contoh",
    "label": "Contoh bacaan"
  },
  {
    "id": "semak",
    "label": "Sebelum percaya"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Apakah gred auction sheet yang baik?",
    "a": "Ramai pembeli menyasarkan gred 4 ke atas. Gred 4.5 dan 5 lebih selamat. Gred 3.5 ke bawah perlu diperiksa dengan teliti dan dikira kos baikinya."
  },
  {
    "q": "Apa maksud gred R pada kereta recon?",
    "a": "R bermaksud kereta itu pernah dibaiki pada struktur badan akibat kemalangan atau bencana. Sesetengah rumah lelong guna RA untuk pembaikan yang lebih ringan. Minta butiran sebelum membuat keputusan."
  },
  {
    "q": "Apa maksud XX pada peta kerosakan?",
    "a": "XX bermaksud panel itu sudah ditukar. X bermaksud panel itu perlu ditukar."
  },
  {
    "q": "Boleh percaya auction sheet sepenuhnya?",
    "a": "Tidak. Ia rekod keadaan semasa lelong di Jepun. Pastikan nombor casis sepadan dan periksa kereta sendiri."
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
    "to": "/articles/bila-patut-beli-recon-atau-terpakai",
    "cat": "Panduan Beli",
    "title": "Bila Patut Beli Recon, Bila Patut Beli Terpakai"
  },
  {
    "to": "/articles/checklist-puspakom-b2-pembeli",
    "cat": "Panduan Beli",
    "title": "Checklist Puspakom B2 Untuk Pembeli"
  }
];

export default function AuctionSheetArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="recon" liveStat={{"label": "recon dijual sekarang", "noun": "recon"}}>
      <Section id="gred" title="Maksud Gred Keseluruhan">
        <p className="ak-p">Jadual ini ringkasan peraturan gred USS, antara rumah lelong terbesar di Jepun. Had jarak dan umur boleh berbeza di rumah lelong lain.</p>
        <CompareTable heads={["Gred", "Maksud ringkas", "Nota untuk pembeli"]} labels={["Semua", "Maksud", "Nota"]} rows={[["S", "Hampir baharu: bawah 10,000 km, dalaman A, dalam 12 bulan daftar", "Jarang, harga tinggi"], ["6", "Bawah 30,000 km, dalaman A, hampir tiada cacat", "Sangat baik"], ["5", "Bawah 50,000 km, dalaman A, calar atau kemek halus sahaja", "Sangat baik"], ["4.5", "Bawah 100,000 km, dalaman B ke atas, pembaikan kecil", "Pilihan selamat"], ["4", "Bawah 150,000 km, dalaman C ke atas, ada beberapa cacat jelas", "Semak peta kerosakan"], ["3.5", "Dalaman D ke atas, beberapa bahagian perlu kerja badan", "Berhati-hati, kira kos baiki"], ["3 / 2 / 1", "Banyak pembaikan, karat teruk, atau kesan banjir (gred 1)", "Elakkan kecuali anda faham risikonya"], ["R / RA", "Sejarah pembaikan struktur akibat kemalangan atau bencana", "Minta butiran bahagian yang dibaiki"]]} />
      </Section>

      <Section id="dalaman" title="Gred Dalaman A Hingga E">
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}><strong>A:</strong> hampir tidak perlu dibaiki, hanya cacat halus.</li>
          <li style={{ marginBottom: 8 }}><strong>B:</strong> sedikit kerja, contohnya calar kecil atau kotoran yang mudah dibuang.</li>
          <li style={{ marginBottom: 8 }}><strong>C:</strong> ada kesan hangus, calar, koyak atau lubang skru yang nampak.</li>
          <li style={{ marginBottom: 8 }}><strong>D:</strong> perlu kerja besar, seperti banyak koyak atau dashboard herot.</li>
          <li style={{ marginBottom: 8 }}><strong>E:</strong> rosak teruk di merata tempat, atau bau kuat dalam kabin.</li>
        </ul>
      </Section>

      <Section id="kod" title="Kod Pada Peta Kerosakan">
        <CompareTable heads={["Kod", "Maksud", "Contoh saiz"]} labels={["Semua", "Maksud", "Saiz"]} rows={[["A1 A2 A3", "Calar", "A1 lebih kurang 10 cm, A3 paling panjang"], ["U1 U2 U3", "Kemek", "U1 sebesar bola golf, U3 jauh lebih besar"], ["B1 B2 B3", "Kemek bersama calar", "Ikut saiz seperti U"], ["W1 W2 W3", "Cat beralun kesan pembaikan", "W1 halus, W3 jelas dan perlu dibuat semula"], ["S1 S2 S3", "Karat", "Nombor tinggi bermaksud kawasan lebih luas"], ["X", "Panel perlu ditukar", "Kira kos penukaran"], ["XX", "Panel sudah ditukar", "Tanya sebabnya"]]} />
        <p className="ak-p">Tanda W atau XX pada tiang A, tiang B atau bumbung wajar disiasat, kerana bahagian itu sebahagian daripada struktur kereta.</p>
      </Section>

      <Section id="contoh" title="Contoh Bacaan (Contoh Rekaan)">
        <p className="ak-p">Katakan satu sheet menunjukkan <strong>gred 4, dalaman B</strong>, dengan A1 pada pintu depan kanan, U2 pada fender belakang kiri dan W1 pada bumper depan. Ini contoh rekaan, bukan kereta sebenar.</p>
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>A1: calar pendek pada pintu. Biasanya boleh digilap atau disembur setempat.</li>
          <li style={{ marginBottom: 8 }}>U2: kemek sederhana pada fender. Minta gambar dekat dan sebut harga baiki.</li>
          <li style={{ marginBottom: 8 }}>W1: bumper pernah dicat semula dengan kemas. Tidak semestinya kemalangan.</li>
        </ul>
      </Section>

      <Section id="semak" title="Semak Sheet Itu Sendiri">
        <Checklist eyebrow="Senarai semak" title="Sebelum anda bayar" items={["Nombor casis pada sheet sama dengan kereta di depan anda", "Anda dapat salinan sheet asal, bukan ringkasan yang ditaip semula", "Jarak pada sheet tidak lebih tinggi daripada jarak pada meter sekarang", "Komen pemeriksa dalam bahasa Jepun sudah diterjemah", "Kereta diperiksa sendiri atau oleh mekanik bebas, kerana keadaan boleh berubah selepas lelong"]} />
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
        <p style={{ fontWeight: 700, fontSize: 20, color: '#111827', margin: '0 0 8px' }}>Cari unit recon dengan sheet yang anda faham</p>
        <p style={{ color: '#4b5563', fontSize: 15, lineHeight: 1.6, margin: '0 0 20px' }}>Minta auction sheet daripada penjual sebelum bayar deposit.</p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to="/showroom?condition=recon" className="ak-key" style={{ display: 'inline-flex' }}>Lihat kereta recon</Link>
          <Link to="/find-me" style={{ color: '#111827', fontWeight: 600, fontSize: 14 }}>Atau namakan kereta yang anda cari</Link>
        </div>
      </div>
    </ArticlePage>
  );
}
