import React from 'react';
import { Link } from 'react-router-dom';
import { ArticlePage, Section, Terms, CompareTable, Checklist, Faq } from '../../components/articles/ArticleKit';
import ArticleCarsCalc from '../../components/articles/ArticleCarsCalc';
import { SITE_URL } from '../../config/site';
import ArticleSources from '../../components/articles/ArticleSources';

const ARTICLE = {
  slug: 'beza-kereta-recon-dan-terpakai',
  title: 'Beza Kereta Recon & Terpakai — Mana Lebih Berbaloi? (2026)',
  description:
    'Apa beza kereta recon dan kereta terpakai di Malaysia? Panduan lengkap tentang kelebihan, kelemahan, kos tersembunyi, dan mana yang lebih berbaloi untuk pembeli Malaysia 2026.',
  datePublished: '2026-06-13',
  dateModified: '2026-12-22',
  readMins: 8,
  eyebrow: 'Panduan Beli Kereta',
  crumb: 'Recon vs terpakai',
  h1: ['Beza kereta recon', '& terpakai 2026'],
};

const SUMMARY = [
  { lead: 'Recon', text: 'ialah kereta import terpakai, kebanyakannya dari Jepun. Biasanya 3 hingga 7 tahun dengan jarak 10,000 hingga 50,000 km.' },
  { lead: 'Terpakai tempatan', text: 'ialah kereta yang sudah didaftar di Malaysia. Sejarah pendaftaran dan pindah milik boleh disemak melalui JPJ.' },
  { lead: 'Waranti:', text: 'recon tiada waranti pengeluar. Sesetengah dealer beri waranti sendiri, biasanya 3 hingga 12 bulan.' },
];

const STATS = [
  { value: '10-50k', label: 'km, jarak biasa recon' },
  { value: '3-12', label: 'bulan, waranti dealer (jika ada)' },
];

const TOC = [
  { id: 'recon', label: 'Apa itu recon' },
  { id: 'terpakai', label: 'Apa itu terpakai' },
  { id: 'kira', label: 'Kira bulanan', needsCalc: true },
  { id: 'banding', label: 'Perbandingan' },
  { id: 'untung-rugi', label: 'Kelebihan & kelemahan' },
  { id: 'kos', label: 'Kos tersembunyi' },
  { id: 'berbaloi', label: 'Mana lebih berbaloi' },
  { id: 'semak', label: '7 perkara semak' },
  { id: 'faq', label: 'Soalan lazim' },
];

const TERMS = [
  { label: 'CBU', text: 'Completely Built-Up. Kereta siap dibina di luar negara dan diimport.' },
  { label: 'CKD', text: 'Completely Knocked Down. Dipasang di Malaysia daripada alat yang diimport.' },
  { label: 'Puspakom B5', text: 'Pemeriksaan kenderaan terpakai sebelum pindah milik.' },
  { label: 'Puspakom B7', text: 'Pemeriksaan tambahan yang diperlukan apabila kereta dibeli dengan pinjaman.' },
  { label: 'Auction report', text: 'Laporan lelong Jepun yang menilai keadaan kereta dan rekod kerosakan.' },
];

const COMPARE = [
  ['Asal usul', 'Import (Jepun, UK, dll)', 'Pasaran Malaysia'],
  ['Jarak biasa', '10,000–50,000 km', '20,000–150,000 km'],
  ['Umur kenderaan', 'Biasanya 3–7 tahun', 'Pelbagai (1–20 tahun)'],
  ['Waranti', 'Tiada (atau waranti dealer)', 'Mungkin ada baki waranti'],
  ['Rekod servis', 'Rekod Jepun (Bahasa Jepun)', 'Rekod tempatan, mudah semak'],
  ['Alat ganti', 'Mungkin susah cari / mahal', 'Mudah cari di pasaran tempatan'],
  ['Semak sejarah', 'Sukar (rekod luar negara)', 'Mudah (JPJ, CarAdvisor)'],
];

const PROS_CONS = [
  {
    label: 'Kereta Recon',
    pros: ['Jarak rendah — seperti kereta hampir baharu', 'Model premium (Lexus, Alphard) lebih mampu milik', 'Spesifikasi Jepun biasanya lebih tinggi', 'Kenderaan Jepun terkenal tahan lama'],
    cons: ['Tiada waranti pengeluar', 'Alat ganti mungkin sukar & mahal', 'Rekod sejarah sukar disahkan', 'Spesifikasi mungkin tidak sesuai iklim Malaysia'],
  },
  {
    label: 'Kereta Terpakai Tempatan',
    pros: ['Sejarah penggunaan boleh disahkan', 'Alat ganti mudah didapati & murah', 'Mekanik tempatan lebih biasa', 'Boleh ada baki waranti pengeluar'],
    cons: ['Jarak biasanya lebih tinggi', 'Mungkin ada sejarah accident/banjir', 'Harga pasaran lebih stabil (kurang ruang tawar)'],
  },
];

const HIDDEN = [
  { label: 'Alat ganti import', desc: 'Kereta recon Jepun yang tidak dijual di Malaysia secara rasmi mungkin memerlukan alat ganti import yang 2–5x lebih mahal.' },
  { label: 'Servis spesialis', desc: 'Bukan semua bengkel biasa boleh servis kereta recon premium. Bengkel pakar mungkin cas lebih tinggi.' },
  { label: 'Cukai jalan lebih tinggi', desc: 'Sesetengah model recon mempunyai spesifikasi enjin berbeza yang dikenakan cukai jalan lebih tinggi berbanding versi tempatan.' },
  { label: 'Kos pembaikan awal', desc: 'Kereta recon dari iklim sejuk (Jepun) mungkin memerlukan penggantian komponen getah/seal yang rosak akibat perbezaan iklim.' },
];

const CHOOSE = [
  { type: 'Pilih Recon jika', points: ['Anda mahukan model premium yang tidak dijual baharu di Malaysia', 'Bajet terhad untuk model Jepun berkualiti tinggi', 'Anda tidak kisah dengan kekurangan waranti', 'Anda ada mekanik dipercayai yang biasa dengan model berkenaan'] },
  { type: 'Pilih Terpakai Tempatan jika', points: ['Anda mahu sejarah kenderaan yang jelas dan boleh disahkan', 'Anda utamakan kemudahan servis & alat ganti', 'Anda mahukan kenderaan dengan baki waranti pengeluar', 'Ini kenderaan pertama atau untuk ahli keluarga baru belajar memandu'] },
];

const CHECKS = [
  'Lakukan semakan CCRIS/CTOS kereta (CarAdvisor, MyCarInfo) untuk semak sejarah pindah milik',
  'Minta rekod servis — jika tiada, berhati-hati terutama untuk recon',
  'Periksa fizikal dengan mekanik bebas yang anda percaya',
  'Untuk recon: periksa kerosakan akibat iklim (getah rosak, pendawaian)',
  'Pastikan nombor enjin dan casis sepadan dengan dokumen JPJ',
  'Semak jika kenderaan pernah direkodkan dalam kemalangan',
  'Dapatkan Puspakom B5 (dan B7 jika anda ambil loan) sebelum bayar deposit penuh',
];

const FAQS = [
  {
    q: 'Adakah kereta recon lebih murah daripada kereta baharu?',
    a: 'Tidak semestinya. Kereta recon import mewah (BMW, Mercedes, Lexus) boleh lebih murah berbanding CBU baharu, tetapi dengan pendedahan cukai import dan kos pematuhan, harganya masih signifikan. Untuk model biasa seperti Toyota atau Honda, perbezaan harga antara recon dan baharu mungkin kecil sahaja.',
  },
  {
    q: 'Berapa lama biasanya kereta recon boleh digunakan?',
    a: 'Kereta recon dari Jepun biasanya berumur 3–5 tahun dengan jarak bawah 50,000 km. Jika diselenggara dengan baik, boleh digunakan 10–15 tahun lebih. Kunci utama adalah rekod servis yang lengkap dan pemeriksaan menyeluruh sebelum beli.',
  },
  {
    q: 'Apakah maksud "Recond" pada iklan kereta?',
    a: '"Recond" atau "Recon" merujuk kepada kenderaan yang diimport dari luar negara (biasanya Jepun) sebagai unit terpakai, kemudian melalui proses pemulihan (reconditioning) sebelum dijual di Malaysia. Kenderaan ini memerlukan proses kastam dan homologasi JPJ.',
  },
  {
    q: 'Bolehkah kereta recon dapat waranti?',
    a: 'Kereta recon tidak mendapat waranti pengeluar seperti kereta baharu. Walau bagaimanapun, sesetengah dealer menawarkan waranti dealer mereka sendiri (biasanya 3–12 bulan). Anda juga boleh beli extended warranty pihak ketiga untuk perlindungan tambahan.',
  },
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
      mainEntity: FAQS.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  ],
};

const READ_MORE = [
  { to: '/articles/apa-itu-puspakom-b5-b7', cat: 'Puspakom', title: 'Puspakom B5 & B7 Untuk Apa? Beza, Kos & Bila Perlu' },
  { to: '/articles/cara-pindah-milik-kereta-mysikap', cat: 'Pindah Milik', title: 'Cara Pindah Milik Kereta Online Guna MySikap 2026' },
];

// Official pages behind the facts above. Rendered by ArticleSources (see that file for the rules).
const SOURCES = [
  { org: 'PUSPAKOM', title: 'Jenis dan yuran pemeriksaan kenderaan', url: 'https://www.puspakom.com.my/inspection-types-fees/' },
  { org: 'Jabatan Pengangkutan Jalan (JPJ)', title: 'Panduan pindah milik kenderaan secara sukarela (dalam bahasa Inggeris)', url: 'https://www.jpj.gov.my/en/guide-to-voluntary-transfer-of-ownership/' },
];

export default function ReconArticle() {
  return (
    <ArticlePage
      article={ARTICLE}
      jsonLd={jsonLd}
      summary={SUMMARY}
      stats={STATS}
      liveStat={{ label: 'recon dijual sekarang', noun: 'recon' }}
      toc={TOC}
      condition="recon"
    >
      <Section id="recon" title="Apa Itu Kereta Recon?">
        <p className="ak-p">
          <strong>Kereta recon (reconditioned)</strong> adalah kenderaan yang diimport dari luar negara dalam keadaan terpakai, kemudian melalui proses pemulihan dan pemeriksaan sebelum dijual di pasaran tempatan. Majoriti kereta recon di Malaysia datang dari <strong>Jepun</strong>, yang terkenal dengan sistem penguatkuasaan keselamatan kenderaan yang ketat dan rekod servis yang teliti.
        </p>
        <p className="ak-p">
          Kereta recon Jepun biasanya mempunyai jarak rendah (bawah 50,000km) kerana peraturan Japan memerlukan pemilik bayar cukai tahunan yang tinggi setelah kenderaan berusia 3–5 tahun, mendorong ramai orang Jepun untuk menjual kereta lebih awal. Ini bermakna Malaysia mendapat kereta muda dengan jarak rendah pada harga yang lebih kompetitif.
        </p>
        <Terms items={TERMS} />
      </Section>

      <Section id="terpakai" title="Apa Itu Kereta Terpakai?">
        <p className="ak-p">
          <strong>Kereta terpakai</strong> adalah kenderaan yang sebelum ini dimiliki dan digunakan di Malaysia — sama ada model CBU (Completely Built-Up) yang diimport sebagai baharu, atau CKD (Completely Knocked Down) yang dipasang di Malaysia. Kenderaan ini mempunyai sejarah penggunaan tempatan dan boleh disemak rekod pendaftaran dan pindah milik melalui JPJ.
        </p>
      </Section>

      <ArticleCarsCalc condition="recon" />

      <Section id="banding" title="Perbandingan Terperinci">
        <CompareTable heads={['Aspek', 'Recon', 'Terpakai Tempatan']} labels={['Kedua-duanya', 'Recon', 'Terpakai']} rows={COMPARE} />
      </Section>

      <Section id="untung-rugi" title="Kelebihan & Kelemahan">
        {PROS_CONS.map(({ label, pros, cons }) => (
          <div key={label} style={{ marginBottom: 24 }}>
            <h3 className="ak-eyebrow" style={{ marginBottom: 12 }}>{label}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 12 }}>
              <div className="ak-card" style={{ padding: 18 }}>
                <p style={{ fontWeight: 700, margin: '0 0 10px' }}>Kelebihan</p>
                <ul className="ak-p" style={{ margin: 0, paddingLeft: 18, fontSize: 15, lineHeight: 1.6 }}>{pros.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
              <div className="ak-card" style={{ padding: 18 }}>
                <p style={{ fontWeight: 700, margin: '0 0 10px' }}>Kelemahan</p>
                <ul className="ak-p" style={{ margin: 0, paddingLeft: 18, fontSize: 15, lineHeight: 1.6 }}>{cons.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
            </div>
          </div>
        ))}
      </Section>

      <Section id="kos" title="Kos Tersembunyi Yang Ramai Tidak Sedar">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {HIDDEN.map(({ label, desc }) => (
            <div key={label} className="ak-card" style={{ padding: '16px 20px' }}>
              <h3 style={{ fontWeight: 700, fontSize: 16, margin: '0 0 6px' }}>{label}</h3>
              <p style={{ color: '#4b5563', fontSize: 15, lineHeight: 1.65, margin: 0 }}>{desc}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="berbaloi" title="Mana Lebih Berbaloi?">
        <p className="ak-p">Jawapannya bergantung kepada apa yang anda cari:</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 12 }}>
          {CHOOSE.map(({ type, points }) => (
            <div key={type} className="ak-card" style={{ padding: 20 }}>
              <h3 style={{ fontWeight: 700, fontSize: 16, margin: '0 0 10px' }}>{type}:</h3>
              <ul className="ak-p" style={{ margin: 0, paddingLeft: 18, fontSize: 15, lineHeight: 1.6 }}>{points.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          ))}
        </div>
      </Section>

      <Section id="semak" title="7 Perkara Wajib Semak Sebelum Beli">
        <Checklist eyebrow="Senarai semak" title="Tanda bila siap" items={CHECKS} />
      </Section>

      <Section id="faq" title="Soalan Lazim (FAQ)">
        <Faq items={FAQS} />
      </Section>

      <ArticleSources note='Fakta dalam artikel ini boleh disemak pada laman berikut.' items={SOURCES} />

      <Section id="seterusnya" title="Baca Seterusnya">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 14 }}>
          {READ_MORE.map(({ to, cat, title }) => (
            <Link key={to} to={to} className="ak-card ak-lift" style={{ padding: 20, textDecoration: 'none', display: 'block' }}>
              <p className="ak-eyebrow" style={{ color: '#dc2626', margin: '0 0 8px' }}>{cat}</p>
              <p style={{ fontWeight: 700, color: '#111827', fontSize: 16, lineHeight: 1.4, margin: '0 0 8px' }}>{title}</p>
              <p style={{ fontSize: 13, color: '#6b7280', margin: 0 }}>Baca panduan →</p>
            </Link>
          ))}
        </div>
      </Section>

      <div className="ak-card" style={{ padding: 28, textAlign: 'center' }}>
        <p style={{ fontWeight: 700, fontSize: 20, color: '#111827', margin: '0 0 8px' }}>Cari Recon & Terpakai Terpercaya</p>
        <p style={{ color: '#4b5563', fontSize: 15, lineHeight: 1.6, margin: '0 0 20px' }}>
          Filter ikut kondisi — recon atau terpakai — dan bandingkan harga dengan mudah. Minta laporan lelong (auction report) untuk kereta recon sebelum membeli.
        </p>
        <Link to="/showroom" className="ak-key" style={{ display: 'inline-flex' }}>Lihat Kereta Tersedia</Link>
      </div>
    </ArticlePage>
  );
}
