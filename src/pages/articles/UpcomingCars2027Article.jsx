import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Clock, Calendar, ChevronRight } from 'lucide-react';
import MarketplaceHeader from '../../components/MarketplaceHeader';
import MarketplaceFooter from '../../components/MarketplaceFooter';
import BuyerNextStep from '../../components/articles/BuyerNextStep';
import NewsSignup from '../../components/articles/NewsSignup';
import { SITE_URL } from '../../config/site';

// A NEWS article that is updated as Proton and Perodua announce things.
//
// HOW TO UPDATE (daily news from the Drevo News channel):
//   1. Check the claim at its source (manufacturer newsroom first, then a
//      reputable Malaysian outlet). Add the source to SOURCES with its date.
//   2. Add or change a fact in MODELS. Every fact carries a status:
//        official = said by the carmaker or its executives,
//        reported = a reputable outlet reports it, the carmaker has not said it,
//        rumour   = unnamed sources, renderings, guesses.
//      Never write a rumoured date, price or spec as plain fact.
//   3. Update the TABLE row if the launch, type, price or status changed.
//   4. Add a line at the TOP of CHANGELOG and set ARTICLE.dateModified, ONLY for
//      a substantive change (new fact, status change, new model). A typo fix is
//      not an update. Never change datePublished.
//   5. Run `node tools/generate-article-pages.mjs` (crawler copy) and commit.
// Language: Malay, the owner's voice (docs/VOICE.md), professional but casual:
// standard Malay, no short forms (kat, dah, tak, ni, nak, je), no pronoun for the
// reader (never anda), English only where Malaysians use it as is (SUV, MPV,
// hybrid, loan). Source titles stay as the publisher wrote them.
// No photos: nothing official has been released, and a photo found on Google
// or a publisher's site is not ours to reuse. An artist impression must say so.

const ARTICLE = {
  slug: 'kereta-baru-malaysia-2027',
  title: 'Kereta Baru Malaysia 2027: Model Proton dan Perodua yang Akan Datang',
  description:
    'Senarai model baru Proton dan Perodua yang dijangka tiba pada 2027. Setiap tarikh, harga dan spesifikasi ditanda rasmi, dilaporkan atau khabar angin, berserta sumbernya.',
  datePublished: '2026-12-19',
  dateModified: '2026-12-19',
  readMins: 7,
  // No lang field: Malay is the default for the crawler page (api/og.js).
};

const PAGE_URL = `${SITE_URL}/articles/${ARTICLE.slug}`;

// Newest first. One line per substantive update.
const CHANGELOG = [
  { date: '2026-12-19', text: 'Diterbitkan: Proton AMA02, AMA05 dan AMA06; Perodua Myvi generasi baru, Ativa Hybrid dan Bezza.' },
];

// Titles stay as the publisher wrote them (mostly English).
const SOURCES = {
  bernamaDec: { outlet: 'Bernama, melalui The Sun', date: '9 Dis 2026', title: 'Proton targets sales of 270,000 vehicles in 2027', url: 'https://thesun.my/business/proton-targets-sales-of-270000-vehicles-in-2027-including-30000-export-units/' },
  protonIhev: { outlet: 'Proton (rasmi)', date: '10 Nov 2026', title: 'Proton confirms official name of new hybrid technology drivetrain', url: 'https://www.proton.com/happenings/2026/november/proton-confirms-official-name-of-new-hybrid-technology-drivetrain' },
  ptTeaser: { outlet: 'paultan.org', date: '17 Dis 2026', title: 'Proton X30 AMA02 teased: base petrol and i-HEV hybrid, January launch', url: 'https://paultan.org/2026/12/17/proton-x30-ama02-teased-base-petrol-i-hev-hybrid-saga-mc3-screens-auto-ac-blue-seats-jan-launch/' },
  carzDec: { outlet: 'Carz Automedia', date: '10 Dis 2026', title: "Proton's 2027 new model roadmap", url: 'https://newswav.com/article/proton-s-2027-new-model-roadmap-ama02-suv-launching-in-january-ama05-and-am-A2612_ApVrf5' },
  ptJan: { outlet: 'paultan.org', date: '29 Jan 2026', title: 'Proton new product offensive: AMA02, 05, 06 planned', url: 'https://paultan.org/2026/01/29/proton-new-product-offensive-ama-02-05-06-next-gma-ev-planned-s70-mc-and-x90-mc-coming-soon/' },
  ptDec10: { outlet: 'paultan.org', date: '10 Dis 2026', title: 'Proton AMA02 to be launched in January, AMA05 and AMA06 by end-2027', url: 'https://paultan.org/2026/12/10/proton-ama02-saga-cross-x30-to-be-launched-in-january-ama05-mpv-and-ama06-by-end-2027/' },
  ptMyvi: { outlet: 'paultan.org', date: '3 Feb 2026', title: 'New Perodua Myvi will be a unique Malaysian design', url: 'https://paultan.org/2026/02/03/new-perodua-myvi-will-be-a-unique-malaysian-design-but-daihatsu-will-rebadge-it-for-exports-hybrid-likely/' },
  ptBezza: { outlet: 'paultan.org', date: '3 Feb 2026', title: 'Perodua Bezza to stay in current form until 2030', url: 'https://paultan.org/2026/02/03/perodua-bezza-to-soldier-on-in-current-form-until-2030-as-no-new-model-is-planned-in-the-near-future-pceo/' },
  ptMce: { outlet: 'paultan.org', date: '26 Ogo 2026', title: 'Perodua ICE model to enter production in Q2 2027, says supplier', url: 'https://paultan.org/2026/08/26/perodua-ice-model-to-enter-production-in-q2-2027-says-supplier-new-myvi-d10d-or-bezza-fl-only-next-year/' },
  automachiMyvi: { outlet: 'automachi.com', date: '18 Nov 2026', title: 'Next-generation Perodua Myvi (D01D) in trial production?', url: 'https://www.automachi.com/2026/11/next-gen-perodua-myvi-d01d-trial-production-2027/' },
  ptAtiva: { outlet: 'paultan.org', date: '15 Mei 2026', title: 'Perodua Ativa Hybrid confirmed for Malaysia: local production and sales', url: 'https://paultan.org/2026/05/15/perodua-ativa-hybrid-finally-confirmed-for-malaysia-4-years-after-cbu-subs-trial-full-local-production-sales/' },
};

const MODELS = [
  {
    id: 'proton-ama02',
    brand: 'Proton',
    name: 'Proton AMA02 (mungkin dinamakan X30)',
    summary: 'SUV kompak dan Proton pertama dengan sistem hybrid i-HEV sendiri. Ini model pertama daripada tiga model baru Proton pada 2027.',
    facts: [
      { s: 'official', text: 'CEO Proton, Dr Li Chunrong, berkata AMA02 akan dilancarkan pada Januari 2027.', src: ['bernamaDec'] },
      { s: 'official', text: 'Ini Proton pertama dengan sistem hybrid i-HEV: enjin petrol 1.5 liter yang dibina khas untuk hybrid (111 PS, 136 Nm), motor elektrik sehingga 163 PS dan 220 Nm, serta bateri 1.38 kWh. Tidak perlu dicas pada soket.', src: ['protonIhev'] },
      { s: 'reported', text: 'Versi petrol biasa juga dijangka, menggunakan enjin 1.5 liter Saga (120 PS, 150 Nm). Ini berdasarkan video teaser Proton sendiri yang menunjukkan kereta ujian.', src: ['ptTeaser'] },
      { s: 'reported', text: 'Dibina atas platform AMA Proton, asas yang sama untuk ketiga-tiga model baru.', src: ['carzDec', 'ptJan'] },
      { s: 'rumour', text: 'Nama model. Satu permohonan cap dagangan menunjukkan "X30", dan "Saga Cross" juga pernah disebut. Proton belum mengesahkan mana-mana nama.', src: ['ptTeaser', 'carzDec'] },
    ],
    price: 'Belum diumumkan. Sebarang harga yang tersebar dalam talian hanya tekaan sehingga Proton mengumumkan harga rasmi.',
  },
  {
    id: 'proton-ama05-ama06',
    brand: 'Proton',
    name: 'Proton AMA05 dan AMA06',
    summary: 'Dua lagi model atas platform AMA yang sama, dijangka lewat 2027. Satu SUV dan satu MPV.',
    facts: [
      { s: 'official', text: 'CEO Proton berkata AMA05 dan AMA06 akan menyusul selepas AMA02, sebelum hujung 2027.', src: ['bernamaDec'] },
      { s: 'reported', text: 'Satu SUV dan satu lagi MPV, tetapi laporan media berbeza tentang kod yang mana satu. Pada Januari, paultan.org melaporkan AMA05 sebagai SUV, manakala laporannya pada Disember menyebut AMA05 sebagai MPV.', src: ['ptJan', 'ptDec10'] },
      { s: 'reported', text: 'Bersama AMA02, kedua-dua model ini dijangka menggantikan Persona, Iriz, Exora dan Saga lama.', src: ['ptJan'] },
      { s: 'reported', text: 'Proton belum mendedahkan nama, spesifikasi atau harga.', src: ['carzDec'] },
    ],
    price: 'Belum diumumkan.',
  },
  {
    id: 'perodua-myvi-next-gen',
    brand: 'Perodua',
    name: 'Perodua Myvi generasi baru',
    summary: 'Myvi baru sedang dibangunkan. Tarikhnya paling tidak pasti dalam senarai ini, kerana tarikh 2027 hanya datang daripada sumber yang tidak dinamakan.',
    facts: [
      { s: 'official', text: 'CEO Perodua, Datuk Seri Zainal Abidin Ahmad, berkata Myvi baru sedang dibangunkan dan akan kekal dengan reka bentuk tersendiri Malaysia. Apabila ditanya tentang versi hybrid, jawapannya hanya "Insyaallah".', src: ['ptMyvi'] },
      { s: 'reported', text: 'Pembekal MCE Holdings menandatangani kontrak bernilai RM54.28 juta untuk membekalkan komponen elektronik bagi satu model petrol Perodua yang tidak dinamakan, dengan pengeluaran bermula sekitar suku kedua 2027. paultan.org menjangkakan model itu ialah Myvi.', src: ['ptMce'] },
      { s: 'rumour', text: 'Sumber yang tidak dinamakan mendakwa Myvi baru (kod D01D) sudah memasuki pengeluaran percubaan, dengan versi petrol seawal Mac 2027 dan versi hybrid kira-kira dua bulan kemudian.', src: ['automachiMyvi'] },
      { s: 'reported', text: 'Pada Februari, CEO yang sama berkata model baru tidak dapat dikeluarkan sebelum 2030. Kenyataan itu dilaporkan tentang Bezza, dan tidak jelas sama ada ia juga meliputi Myvi.', src: ['ptBezza'] },
    ],
    price: 'Belum diumumkan.',
  },
  {
    id: 'perodua-ativa-hybrid',
    brand: 'Perodua',
    name: 'Perodua Ativa Hybrid',
    summary: 'Disahkan untuk dipasang dan dijual di Malaysia. Perodua belum mengumumkan tarikh dan harganya.',
    facts: [
      { s: 'official', text: 'Pada Mei 2026, CEO Perodua berkata Ativa Hybrid akan dikeluarkan di Malaysia dan dijual kepada orang ramai, dan tarikh pelancaran serta harga akan diumumkan kemudian.', src: ['ptAtiva'] },
      { s: 'official', text: 'Perodua menerima kira-kira RM37 juta daripada dana kerajaan Jepun (Global South Fund oleh METI) untuk projek ini.', src: ['ptAtiva'] },
      { s: 'reported', text: 'Pada 2022, versi import (Daihatsu Rocky e-Smart Hybrid) hanya ditawarkan melalui program langganan secara percubaan. Enjin 1.2 liternya hanya mengecas bateri, manakala motor 106 PS dan 170 Nm yang menggerakkan roda. Perodua belum menerbitkan spesifikasi untuk versi yang dipasang di Malaysia.', src: ['ptAtiva'] },
    ],
    price: 'Belum diumumkan. Sebagai rujukan, Ativa petrol berharga RM62,500 hingga RM73,400.',
  },
  {
    id: 'perodua-bezza',
    brand: 'Perodua',
    name: 'Perodua Bezza',
    summary: 'Tidak dijangka pada 2027.',
    facts: [
      { s: 'reported', text: 'CEO Perodua dilaporkan berkata Bezza akan kekal dalam bentuk sekarang sehingga 2030, tanpa model baru sebelum itu.', src: ['ptBezza'] },
    ],
    price: null,
  },
];

// Comparison table. Status = the firmest status behind the launch timing.
const TABLE = [
  { model: 'Proton AMA02', type: 'SUV kompak, petrol dan hybrid', launch: 'Januari 2027', status: 'official', anchor: 'proton-ama02' },
  { model: 'Proton AMA05', type: 'SUV atau MPV', launch: 'Sebelum hujung 2027', status: 'official', anchor: 'proton-ama05-ama06' },
  { model: 'Proton AMA06', type: 'SUV atau MPV', launch: 'Sebelum hujung 2027', status: 'official', anchor: 'proton-ama05-ama06' },
  { model: 'Perodua Myvi (generasi baru)', type: 'Hatchback, petrol dan mungkin hybrid', launch: 'Mungkin 2027', status: 'rumour', anchor: 'perodua-myvi-next-gen' },
  { model: 'Perodua Ativa Hybrid', type: 'SUV kompak, hybrid', launch: 'Disahkan, tarikh belum diumumkan', status: 'official', anchor: 'perodua-ativa-hybrid' },
  { model: 'Perodua Bezza (generasi baru)', type: 'Sedan', launch: 'Tidak sebelum 2030', status: 'reported', anchor: 'perodua-bezza' },
];

const FAQS = [
  {
    q: 'Apakah kereta baru Proton pada 2027?',
    a: 'Tiga model baru atas platform AMA Proton. AMA02, SUV kompak dengan versi petrol dan hybrid i-HEV, akan dilancarkan pada Januari 2027 menurut CEO Proton. AMA05 dan AMA06, yang dilaporkan sebagai SUV dan MPV, dijangka sebelum hujung 2027.',
  },
  {
    q: 'Bilakah Myvi baru akan keluar?',
    a: 'Perodua belum mengumumkan tarikh. CEO Perodua sudah mengesahkan Myvi baru sedang dibangunkan. Laporan daripada sumber yang tidak dinamakan menyebut versi petrol seawal Mac 2027 dan versi hybrid selepas itu, tetapi semua ini belum disahkan.',
  },
  {
    q: 'Bilakah Perodua Ativa Hybrid boleh dibeli?',
    a: 'Perodua mengesahkan pada Mei 2026 bahawa Ativa Hybrid akan dipasang di Malaysia dan dijual kepada orang ramai, tetapi tarikh pelancaran dan harga belum diumumkan.',
  },
  {
    q: 'Berapakah harga Proton AMA02 atau X30?',
    a: 'Proton belum mengumumkan harga atau nama rasmi. Sebarang harga yang tersebar sebelum pelancaran rasmi hanya tekaan.',
  },
];

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'NewsArticle',
      headline: ARTICLE.title,
      description: ARTICLE.description,
      datePublished: ARTICLE.datePublished,
      dateModified: ARTICLE.dateModified,
      author: { '@type': 'Organization', name: 'Drevo' },
      publisher: { '@type': 'Organization', name: 'Drevo', url: SITE_URL },
      url: PAGE_URL,
      mainEntityOfPage: PAGE_URL,
      inLanguage: 'ms',
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Laman Utama', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Panduan', item: `${SITE_URL}/articles` },
        { '@type': 'ListItem', position: 3, name: 'Kereta baru Malaysia 2027', item: PAGE_URL },
      ],
    },
  ],
};

const STATUS = {
  official: { label: 'Rasmi', color: '#15803d', bg: 'rgba(22,163,74,0.10)' },
  reported: { label: 'Dilaporkan', color: '#b45309', bg: 'rgba(217,119,6,0.12)' },
  rumour: { label: 'Khabar angin', color: '#6b7280', bg: 'rgba(107,114,128,0.14)' },
};

const P = { color: '#4b5563', lineHeight: 1.75, marginBottom: 12, fontSize: 16 };
const H2 = { fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 12 };
const STRONG = { color: '#111827' };
const LINK = { color: '#dc2626' };
const CELL = { padding: '9px 10px 9px 0', borderBottom: '1px solid #f3f4f6', color: '#111827', fontSize: 14, verticalAlign: 'top' };
const TH = { textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#6b7280', padding: '8px 10px 8px 0', borderBottom: '1px solid #e5e7eb' };

const fmtDate = (d) => new Date(d).toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' });

function Badge({ s }) {
  const b = STATUS[s];
  return (
    <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: b.color, background: b.bg, padding: '3px 8px', borderRadius: 99, whiteSpace: 'nowrap' }}>
      {b.label}
    </span>
  );
}

function SourceRefs({ ids }) {
  return (
    <span style={{ fontSize: 12.5, color: '#9ca3af' }}>
      {' '}({ids.map((id, i) => (
        <React.Fragment key={id}>
          {i > 0 && '; '}
          <a href={SOURCES[id].url} target="_blank" rel="noopener noreferrer" style={{ color: '#9ca3af' }}>{SOURCES[id].outlet}, {SOURCES[id].date}</a>
        </React.Fragment>
      ))})
    </span>
  );
}

function ModelCard({ m }) {
  return (
    <div id={m.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 20, scrollMarginTop: 80 }}>
      <h3 style={{ fontSize: 18, fontWeight: 700, color: '#111827', margin: '0 0 6px' }}>{m.name}</h3>
      <p style={{ ...P, fontSize: 15, marginBottom: 14 }}>{m.summary}</p>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {m.facts.map((f, i) => (
          <li key={i} style={{ fontSize: 15, color: '#374151', lineHeight: 1.6 }}>
            <Badge s={f.s} />{' '}
            {f.text}
            <SourceRefs ids={f.src} />
          </li>
        ))}
      </ul>
      {m.price && (
        <p style={{ margin: '14px 0 0', fontSize: 14, color: '#374151' }}>
          <strong style={STRONG}>Harga:</strong> {m.price}
        </p>
      )}
    </div>
  );
}

export default function UpcomingCars2027Article() {
  const proton = MODELS.filter((m) => m.brand === 'Proton');
  const perodua = MODELS.filter((m) => m.brand === 'Perodua');
  return (
    <>
      <Helmet>
        <title>{ARTICLE.title} · Drevo</title>
        <meta name="description" content={ARTICLE.description} />
        <meta property="og:title" content={ARTICLE.title} />
        <meta property="og:description" content={ARTICLE.description} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={PAGE_URL} />
        <meta property="article:published_time" content={ARTICLE.datePublished} />
        <meta property="article:modified_time" content={ARTICLE.dateModified} />
        <link rel="canonical" href={PAGE_URL} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <div style={{ minHeight: '100vh', background: '#F7F6F2', fontFamily: 'var(--xd-font-body)' }}>
        <MarketplaceHeader />

        <main style={{ maxWidth: 760, margin: '0 auto', padding: '72px 20px 64px' }}>

          <nav style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9ca3af', marginBottom: 32 }}>
            <Link to="/" style={{ color: '#9ca3af', textDecoration: 'none' }}>Laman Utama</Link>
            <ChevronRight size={12} />
            <Link to="/articles" style={{ color: '#9ca3af', textDecoration: 'none' }}>Panduan</Link>
            <ChevronRight size={12} />
            <span style={{ color: '#6b7280' }}>Kereta baru 2027</span>
          </nav>

          <header style={{ marginBottom: 32 }}>
            <div style={{ marginBottom: 16 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#dc2626', background: 'rgba(220,38,38,0.08)', padding: '4px 10px', borderRadius: 99 }}>
                Drevo News
              </span>
            </div>
            <h1 style={{ fontSize: 'clamp(1.8rem,5vw,2.6rem)', fontWeight: 800, color: '#111827', lineHeight: 1.15, margin: '0 0 16px', fontFamily: "'Bebas Neue', sans-serif", letterSpacing: '0.02em' }}>
              Kereta Baru Malaysia 2027:<br />
              <span style={{ color: '#dc2626' }}>Model Proton dan Perodua</span>
            </h1>
            <p style={{ color: '#4b5563', fontSize: 16, lineHeight: 1.7, margin: '0 0 20px' }}>
              Merancang untuk membeli kereta baru pada 2027? Berikut apa yang sudah diumumkan oleh Proton dan Perodua, apa yang dilaporkan media automotif, dan apa yang masih khabar angin.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12, color: '#9ca3af', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={12} />
                Dikemas kini {fmtDate(ARTICLE.dateModified)}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={12} />
                {ARTICLE.readMins} minit bacaan
              </span>
              <span>Drevo</span>
            </div>
            <p style={{ margin: '14px 0 0', fontSize: 11, color: '#b8bcc4', fontStyle: 'italic' }}>
              Artikel ini ditulis oleh AI berdasarkan sumber yang disenaraikan di bawah, dan dikemas kini apabila ada berita baru.
            </p>
          </header>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>

            <NewsSignup source="upcoming-2027-top" />

            <section>
              <p style={P}>
                <strong style={STRONG}>Ringkasnya:</strong> Proton paling sibuk pada 2027. SUV hybrid i-HEV pertamanya, AMA02, dijangka dilancarkan pada Januari, diikuti dua lagi model sebelum hujung tahun. Perodua sudah mengesahkan Ativa Hybrid untuk Malaysia tetapi belum menetapkan tarikh, dan Myvi generasi baru masih belum disahkan untuk 2027.
              </p>
              <h2 style={{ ...H2, fontSize: 16 }}>Cara membaca label</h2>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <li style={{ fontSize: 15, color: '#374151', lineHeight: 1.6 }}><Badge s="official" /> Dinyatakan sendiri oleh pengeluar kereta atau eksekutifnya.</li>
                <li style={{ fontSize: 15, color: '#374151', lineHeight: 1.6 }}><Badge s="reported" /> Dilaporkan oleh media automotif yang dipercayai, tetapi belum disahkan oleh pengeluar.</li>
                <li style={{ fontSize: 15, color: '#374151', lineHeight: 1.6 }}><Badge s="rumour" /> Daripada sumber yang tidak dinamakan, lakaran atau ramalan. Mungkin tidak berlaku.</li>
              </ul>
            </section>

            <section>
              <h2 style={H2}>Ringkasan Model</h2>
              <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 20, overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 520 }}>
                  <thead>
                    <tr><th style={TH}>Model</th><th style={TH}>Jenis</th><th style={TH}>Jangkaan pelancaran</th><th style={TH}>Harga</th><th style={TH}>Status</th></tr>
                  </thead>
                  <tbody>
                    {TABLE.map((r) => (
                      <tr key={r.model}>
                        <td style={{ ...CELL, fontWeight: 600 }}><a href={`#${r.anchor}`} style={{ color: '#111827' }}>{r.model}</a></td>
                        <td style={CELL}>{r.type}</td>
                        <td style={CELL}>{r.launch}</td>
                        <td style={CELL}>Belum diumumkan</td>
                        <td style={CELL}><Badge s={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 style={H2}>Model Proton yang Akan Datang</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {proton.map((m) => <ModelCard key={m.id} m={m} />)}
              </div>
              <p style={{ ...P, marginTop: 16 }}>
                Model dan harga Proton semasa ada di <Link to="/new-cars/proton" style={LINK}>halaman kereta baru Proton</Link>.
              </p>
            </section>

            <section>
              <h2 style={H2}>Model Perodua yang Akan Datang</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {perodua.map((m) => <ModelCard key={m.id} m={m} />)}
              </div>
              <p style={{ ...P, marginTop: 16 }}>
                Model dan harga Perodua semasa ada di <Link to="/new-cars/perodua" style={LINK}>halaman kereta baru Perodua</Link>.
              </p>
            </section>

            <section>
              <h2 style={H2}>Tunggu atau Beli Sekarang?</h2>
              <p style={P}>
                Setakat ini, hanya Proton AMA02 yang ada bulan pelancaran yang jelas. Jika kereta diperlukan sebelum sesuatu pelancaran disahkan, model sedia ada atau <Link to="/showroom" style={LINK}>kereta terpakai di showroom Drevo</Link> mengelakkan risiko menunggu tarikh yang boleh berubah. Apa pun pilihannya, kira bayaran bulanan terlebih dahulu dengan <Link to="/calculator" style={LINK}>kalkulator loan kereta</Link>. Jika mengambil loan, baca juga cara <Link to="/articles/car-loan-malaysia-flat-rate-vs-eir" style={LINK}>loan kereta EIR berfungsi mulai 2026</Link>.
              </p>
            </section>

            <section>
              <h2 style={{ ...H2, marginBottom: 20 }}>Soalan Lazim (FAQ)</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {FAQS.map(({ q, a }, i) => (
                  <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 18 }}>
                    <h3 style={{ fontWeight: 600, color: '#111827', fontSize: 14, margin: '0 0 8px' }}>{q}</h3>
                    <p style={{ color: '#6b7280', fontSize: 14, lineHeight: 1.65, margin: 0 }}>{a}</p>
                  </div>
                ))}
              </div>
            </section>

            <NewsSignup source="upcoming-2027-bottom" />

            <section>
              <h2 style={H2}>Sejarah Kemas Kini</h2>
              <ul style={{ padding: '0 0 0 18px', margin: 0, color: '#4b5563', fontSize: 14, lineHeight: 1.7 }}>
                {CHANGELOG.map((c) => (
                  <li key={c.date + c.text}><strong style={STRONG}>{fmtDate(c.date)}:</strong> {c.text}</li>
                ))}
              </ul>
            </section>

            <section>
              <h2 style={H2}>Sumber</h2>
              <p style={{ ...P, fontSize: 14 }}>
                Gambar rasmi kereta-kereta ini belum dikeluarkan, jadi halaman ini tiada gambar. Kami tidak menggunakan gambar daripada penerbit lain tanpa kebenaran.
              </p>
              <ul style={{ padding: '0 0 0 18px', margin: 0, color: '#4b5563', fontSize: 14, lineHeight: 1.7 }}>
                {Object.entries(SOURCES).map(([id, s]) => (
                  <li key={id}>
                    {s.outlet}, {s.date}: <a href={s.url} target="_blank" rel="noopener noreferrer" style={LINK}>{s.title}</a>
                  </li>
                ))}
              </ul>
            </section>

          </div>
        </main>

        <BuyerNextStep />
        <MarketplaceFooter />
      </div>
    </>
  );
}
