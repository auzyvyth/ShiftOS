import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "cara-kira-ansuran-kereta-dan-dsr",
  "title": "Cara Kira Ansuran Kereta & DSR Sebelum Mohon Loan (2026)",
  "description": "Kira ansuran bulanan atas baki berkurangan (EIR), kira DSR anda, dan tengok contoh ansuran RM30,000 untuk 5, 7 dan 9 tahun sebelum mohon pinjaman kereta.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 5,
  "eyebrow": "Panduan Kewangan",
  "crumb": "Ansuran & DSR",
  "h1": [
    "Ansuran &",
    "DSR anda"
  ]
};

const SUMMARY = [
  {
    "lead": "DSR",
    "text": "ialah jumlah semua bayaran hutang bulanan dibahagi pendapatan bersih, darab 100."
  },
  {
    "lead": "Ansuran",
    "text": "untuk perjanjian baharu dikira atas baki berkurangan dengan kadar EIR. Bank diberi masa hingga 31 Mac 2027 untuk tukar sistem."
  },
  {
    "lead": "Tempoh panjang",
    "text": "menurunkan ansuran tetapi menambah jumlah faedah."
  }
];

const STATS = [
  {
    "value": "RM438",
    "label": "sebulan: RM30,000, 7 tahun, contoh 6% EIR"
  }
];

const TOC = [
  {
    "id": "dsr",
    "label": "Kira DSR"
  },
  {
    "id": "had",
    "label": "Had bank"
  },
  {
    "id": "ansuran",
    "label": "Kira ansuran"
  },
  {
    "id": "sebelum",
    "label": "Sebelum mohon"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Apa itu DSR?",
    "a": "DSR atau nisbah khidmat hutang ialah peratus pendapatan bersih bulanan yang digunakan untuk membayar hutang, termasuk pinjaman baharu yang dimohon."
  },
  {
    "q": "Berapa DSR maksimum untuk loan kereta?",
    "a": "Tiada satu had untuk semua bank. Ramai bank lebih selesa di bawah 60%, dan ada yang terima lebih tinggi bergantung kepada penilaian mereka."
  },
  {
    "q": "Berapa ansuran untuk loan RM30,000?",
    "a": "Sebagai contoh pada 6% EIR: kira-kira RM580 sebulan untuk 5 tahun, RM438 untuk 7 tahun, dan RM360 untuk 9 tahun."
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
    "to": "/articles/akta-sewa-beli-2026-eir-pinjaman-kereta",
    "cat": "Kewangan",
    "title": "Akta Sewa Beli 2026: Apa Berubah"
  },
  {
    "to": "/articles/harga-axia-myvi-saga-bezza-terpakai",
    "cat": "Panduan Beli",
    "title": "Harga Axia, Myvi, Saga & Bezza Terpakai"
  },
  {
    "to": "/articles/risiko-beli-kereta-bawah-rm30000",
    "cat": "Panduan Beli",
    "title": "Risiko Beli Kereta Bawah RM30,000"
  }
];

export default function AnsuranDsrArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="used">
      <Section id="dsr" title="Cara Kira DSR">
        <p className="ak-p"><strong>DSR = (jumlah bayaran hutang sebulan ÷ pendapatan bersih sebulan) × 100.</strong> Pendapatan bersih ialah gaji selepas potongan seperti KWSP, PERKESO dan cukai. Masukkan PTPTN, kad kredit, pinjaman peribadi, rumah dan ansuran kereta baharu yang anda mahu.</p>
        <CompareTable heads={["Contoh", "Orang A", "Orang B"]} labels={["Semua", "Orang A", "Orang B"]} rows={[["Pendapatan bersih", "RM3,000", "RM2,200"], ["Hutang sedia ada", "RM500", "RM700"], ["Ansuran kereta baharu", "RM438", "RM438"], ["DSR", "31%", "52%"]]} />
      </Section>

      <Section id="had" title="Berapa DSR Yang Selamat?">
        <p className="ak-p">Setiap bank ada had sendiri. Sebagai panduan umum daripada CIMB:</p>
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Bawah 40%: sangat selesa</li>
          <li style={{ marginBottom: 8 }}>40% hingga 60%: biasanya masih boleh</li>
          <li style={{ marginBottom: 8 }}>60% hingga 70%: bank mungkin minta bukti pendapatan tambahan</li>
          <li style={{ marginBottom: 8 }}>Atas 70%: peluang lulus rendah</li>
        </ul>
        <p className="ak-p">Lulus di bank tidak bermakna selesa di poket. Tambah minyak, insurans, cukai jalan, servis dan parkir sebelum anda putuskan.</p>
      </Section>

      <Section id="ansuran" title="Contoh Ansuran RM30,000">
        <p className="ak-p">Jadual ini guna kadar <strong>6% EIR sebagai contoh sahaja</strong>. Kadar anda bergantung kepada bank, umur kereta dan rekod kredit.</p>
        <CompareTable heads={["Tempoh", "Ansuran sebulan", "Jumlah faedah"]} labels={["Semua", "Ansuran", "Faedah"]} rows={[["5 tahun", "RM580", "RM4,799"], ["7 tahun", "RM438", "RM6,814"], ["9 tahun", "RM360", "RM8,899"]]} />
        <p className="ak-p">Untuk angka anda sendiri, guna <Link to="/calculator">kalkulator pinjaman Drevo</Link>.</p>
      </Section>

      <Section id="sebelum" title="Sebelum Anda Mohon">
        <Checklist eyebrow="Senarai semak" title="Tingkatkan peluang lulus" items={["Semak rekod CCRIS dan CTOS anda", "Sediakan slip gaji dan penyata bank terkini", "Kurangkan baki kad kredit jika boleh", "Sediakan duit muka lebih daripada minimum jika nilaian rendah", "Jangan mohon di banyak tempat serentak tanpa sebab"]} />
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
        <p style={{ fontWeight: 700, fontSize: 20, color: '#111827', margin: '0 0 8px' }}>Sudah tahu bajet anda?</p>
        <p style={{ color: '#4b5563', fontSize: 15, lineHeight: 1.6, margin: '0 0 20px' }}>Namakan kereta dan bajet di Find Me. Penjual yang ada kereta itu akan menjawab.</p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to="/find-me" className="ak-key" style={{ display: 'inline-flex' }}>Namakan kereta anda</Link>
          <Link to="/showroom?condition=used" style={{ color: '#111827', fontWeight: 600, fontSize: 14 }}>Lihat kereta terpakai</Link>
        </div>
      </div>
    </ArticlePage>
  );
}
