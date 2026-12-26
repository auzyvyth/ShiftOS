import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import { SITE_URL } from '../../config/site';

const ARTICLE = {
  "slug": "harga-axia-myvi-saga-bezza-terpakai",
  "title": "Harga Axia, Myvi, Saga & Bezza Terpakai Ikut Tahun (2026)",
  "description": "Julat harga diminta Perodua Axia, Myvi, Bezza dan Proton Saga terpakai ikut tahun (sampel iklan 26 Disember 2026), serta harga baharu untuk banding.",
  "datePublished": "2026-12-26",
  "dateModified": "2026-12-26",
  "readMins": 5,
  "eyebrow": "Harga Pasaran",
  "crumb": "Harga kereta kecil",
  "h1": [
    "Harga Axia, Myvi,",
    "Saga & Bezza"
  ]
};

const SUMMARY = [
  {
    "lead": "Ini harga diminta",
    "text": "daripada iklan, bukan harga jualan sebenar dan bukan nilaian bank."
  },
  {
    "lead": "Sumber:",
    "text": "18 iklan pertama bagi setiap model di Carsome, dilihat pada 26 Disember 2026. Sampel kecil, jadi guna sebagai panduan kasar."
  },
  {
    "lead": "Varian dan jarak",
    "text": "boleh mengubah harga beribu ringgit untuk tahun yang sama."
  }
];

const STATS = [
  {
    "value": "72",
    "label": "iklan dalam sampel ini"
  },
  {
    "value": "26/12/26",
    "label": "tarikh harga dilihat"
  }
];

const TOC = [
  {
    "id": "axia-bezza",
    "label": "Axia & Bezza"
  },
  {
    "id": "myvi-saga",
    "label": "Myvi & Saga"
  },
  {
    "id": "baharu",
    "label": "Banding harga baharu"
  },
  {
    "id": "nilai",
    "label": "Nilai satu iklan"
  },
  {
    "id": "faq",
    "label": "Soalan lazim"
  }
];

const FAQS = [
  {
    "q": "Berapa harga Myvi terpakai sekarang?",
    "a": "Dalam sampel iklan pada 26 Disember 2026, Myvi 2018 diminta RM34,700 hingga RM39,900, dan Myvi 2022 RM43,100 hingga RM49,500. Varian dan jarak mengubah harga."
  },
  {
    "q": "Saga atau Axia lebih murah terpakai?",
    "a": "Dalam sampel ini, Saga 2015 diminta RM12,900 hingga RM13,900, dan Saga 2020 RM25,300 hingga RM26,700. Axia 2020 diminta RM26,800 hingga RM30,200. Bandingkan unit sebenar, bukan model sahaja."
  },
  {
    "q": "Kenapa harga iklan berbeza dengan nilaian bank?",
    "a": "Iklan ialah harga yang diminta penjual. Bank menilai ikut rekod mereka sendiri, jadi anda mungkin perlu tambah duit muka."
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
    "to": "/articles/risiko-beli-kereta-bawah-rm30000",
    "cat": "Panduan Beli",
    "title": "Risiko Beli Kereta Bawah RM30,000"
  },
  {
    "to": "/articles/cara-kira-ansuran-kereta-dan-dsr",
    "cat": "Kewangan",
    "title": "Cara Kira Ansuran Kereta & DSR"
  },
  {
    "to": "/articles/checklist-puspakom-b2-pembeli",
    "cat": "Panduan Beli",
    "title": "Checklist Puspakom B2 Untuk Pembeli"
  }
];

export default function HargaKeretaKecilArticle() {
  return (
    <ArticlePage article={ARTICLE} jsonLd={jsonLd} summary={SUMMARY} stats={STATS} toc={TOC} condition="used">
      <Section id="axia-bezza" title="Perodua Axia vs Bezza Terpakai">
        <CompareTable heads={["Tahun", "Axia", "Bezza"]} labels={["Semua", "Axia", "Bezza"]} rows={[["2016", "RM23,900", "RM23,400 hingga RM24,600"], ["2017", "RM24,800", "RM24,400"], ["2018", "Tiada dalam sampel", "RM27,000 hingga RM29,700"], ["2019", "RM29,700 hingga RM30,900", "RM31,700"], ["2020", "RM26,800 hingga RM30,200", "RM32,700 hingga RM36,700"], ["2021", "RM28,300 hingga RM31,300", "RM28,400 hingga RM38,200"], ["2022", "RM29,700 hingga RM37,300", "RM37,300"], ["2023", "RM31,900", "Tiada dalam sampel"], ["2024", "Tiada dalam sampel", "RM35,000"]]} />
        <p className="ak-p">Satu angka bermaksud hanya satu harga dijumpai untuk tahun itu dalam sampel.</p>
      </Section>

      <Section id="myvi-saga" title="Perodua Myvi vs Proton Saga Terpakai">
        <CompareTable heads={["Tahun", "Myvi", "Saga"]} labels={["Semua", "Myvi", "Saga"]} rows={[["2010 hingga 2012", "RM16,000 hingga RM17,400", "Tiada dalam sampel"], ["2014", "Tiada dalam sampel", "RM14,300"], ["2015", "RM19,700 hingga RM26,000", "RM12,900 hingga RM13,900"], ["2016", "Tiada dalam sampel", "RM15,300"], ["2017", "RM30,200", "Tiada dalam sampel"], ["2018", "RM34,700 hingga RM39,900", "RM22,300"], ["2019", "RM42,800", "RM25,200"], ["2020", "RM36,300", "RM25,300 hingga RM26,700"], ["2021", "RM41,000 hingga RM44,500", "RM25,200 hingga RM29,200"], ["2022", "RM43,100 hingga RM49,500", "RM34,500"], ["2024 hingga 2025", "Tiada dalam sampel", "RM36,500 hingga RM48,000"]]} />
      </Section>

      <Section id="baharu" title="Banding Dengan Harga Baharu">
        <p className="ak-p">Sebelum beli unit terpakai yang agak baharu, bandingkan dengan harga runcit kereta baharu (Semenanjung, menurut paultan.org pada Disember 2026):</p>
        <ul className="ak-p" style={{ paddingLeft: 22 }}>
          <li style={{ marginBottom: 8 }}>Perodua Axia: RM33,900 hingga RM49,000 (varian E manual generasi lama: RM22,000)</li>
          <li style={{ marginBottom: 8 }}>Perodua Bezza: RM34,580 hingga RM49,980</li>
          <li style={{ marginBottom: 8 }}>Proton Saga: RM38,990 hingga RM49,990</li>
          <li style={{ marginBottom: 8 }}>Perodua Myvi: RM46,500 hingga RM59,900</li>
        </ul>
        <p className="ak-p">Panduan setiap model: <Link to="/used-cars/perodua/axia">Axia</Link>, <Link to="/used-cars/perodua/bezza">Bezza</Link>, <Link to="/used-cars/perodua/myvi">Myvi</Link>, <Link to="/used-cars/proton/saga">Saga</Link> dan <Link to="/used-cars/proton/iriz">Iriz</Link>.</p>
        <p className="ak-p">Jika beza harga kecil, kira juga kadar faedah dan waranti. Kereta baharu biasanya dapat kadar lebih rendah dan waranti penuh.</p>
      </Section>

      <Section id="nilai" title="Cara Nilai Satu Iklan">
        <Checklist eyebrow="Sebelum anda tanya harga akhir" title="Banding dengan adil" items={["Bandingkan tahun, varian dan transmisi yang sama", "Ambil kira jarak perjalanan dan rekod servis", "Tanya sama ada harga termasuk pindah milik", "Semak nilaian bank jika anda ambil pinjaman, kerana ia boleh lebih rendah daripada harga iklan"]} />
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
        <p style={{ fontWeight: 700, fontSize: 20, color: '#111827', margin: '0 0 8px' }}>Nak Myvi, Axia, Saga atau Bezza pada bajet tertentu?</p>
        <p style={{ color: '#4b5563', fontSize: 15, lineHeight: 1.6, margin: '0 0 20px' }}>Namakan model dan bajet anda di Find Me. Penjual yang ada unit itu akan menjawab.</p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to="/find-me" className="ak-key" style={{ display: 'inline-flex' }}>Namakan kereta anda</Link>
          <Link to="/showroom?condition=used" style={{ color: '#111827', fontWeight: 600, fontSize: 14 }}>Lihat kereta terpakai</Link>
        </div>
      </div>
    </ArticlePage>
  );
}
