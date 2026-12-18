import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Clock, Calendar, ChevronRight } from 'lucide-react';
import MarketplaceHeader from '../../components/MarketplaceHeader';
import MarketplaceFooter from '../../components/MarketplaceFooter';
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
// No photos: nothing official has been released, and a photo found on Google
// or a publisher's site is not ours to reuse. An artist impression must say so.

const ARTICLE = {
  slug: 'upcoming-cars-malaysia-2027',
  title: 'Upcoming Cars in Malaysia 2027: New Proton and Perodua Models, Launch Dates and Prices',
  description:
    'Every new Proton and Perodua model expected in Malaysia in 2027, with each launch date, price and spec labelled as official, reported or rumour, and a source for every claim.',
  datePublished: '2026-12-19',
  dateModified: '2026-12-19',
  readMins: 7,
  lang: 'en', // crawler page language (api/og.js); articles without it are Malay
};

const PAGE_URL = `${SITE_URL}/articles/${ARTICLE.slug}`;

// Newest first. One line per substantive update.
const CHANGELOG = [
  { date: '2026-12-19', text: 'First published: Proton AMA02, AMA05 and AMA06; Perodua next-generation Myvi, Ativa Hybrid and Bezza.' },
];

const SOURCES = {
  bernamaDec: { outlet: 'Bernama, via The Sun', date: '9 Dec 2026', title: 'Proton targets sales of 270,000 vehicles in 2027', url: 'https://thesun.my/business/proton-targets-sales-of-270000-vehicles-in-2027-including-30000-export-units/' },
  protonIhev: { outlet: 'Proton (official)', date: '10 Nov 2026', title: 'Proton confirms official name of new hybrid technology drivetrain', url: 'https://www.proton.com/happenings/2026/november/proton-confirms-official-name-of-new-hybrid-technology-drivetrain' },
  ptTeaser: { outlet: 'paultan.org', date: '17 Dec 2026', title: 'Proton X30 AMA02 teased: base petrol and i-HEV hybrid, January launch', url: 'https://paultan.org/2026/12/17/proton-x30-ama02-teased-base-petrol-i-hev-hybrid-saga-mc3-screens-auto-ac-blue-seats-jan-launch/' },
  carzDec: { outlet: 'Carz Automedia', date: '10 Dec 2026', title: "Proton's 2027 new model roadmap", url: 'https://newswav.com/article/proton-s-2027-new-model-roadmap-ama02-suv-launching-in-january-ama05-and-am-A2612_ApVrf5' },
  ptJan: { outlet: 'paultan.org', date: '29 Jan 2026', title: 'Proton new product offensive: AMA02, 05, 06 planned', url: 'https://paultan.org/2026/01/29/proton-new-product-offensive-ama-02-05-06-next-gma-ev-planned-s70-mc-and-x90-mc-coming-soon/' },
  ptDec10: { outlet: 'paultan.org', date: '10 Dec 2026', title: 'Proton AMA02 to be launched in January, AMA05 and AMA06 by end-2027', url: 'https://paultan.org/2026/12/10/proton-ama02-saga-cross-x30-to-be-launched-in-january-ama05-mpv-and-ama06-by-end-2027/' },
  ptMyvi: { outlet: 'paultan.org', date: '3 Feb 2026', title: 'New Perodua Myvi will be a unique Malaysian design', url: 'https://paultan.org/2026/02/03/new-perodua-myvi-will-be-a-unique-malaysian-design-but-daihatsu-will-rebadge-it-for-exports-hybrid-likely/' },
  ptBezza: { outlet: 'paultan.org', date: '3 Feb 2026', title: 'Perodua Bezza to stay in current form until 2030', url: 'https://paultan.org/2026/02/03/perodua-bezza-to-soldier-on-in-current-form-until-2030-as-no-new-model-is-planned-in-the-near-future-pceo/' },
  ptMce: { outlet: 'paultan.org', date: '26 Aug 2026', title: 'Perodua ICE model to enter production in Q2 2027, says supplier', url: 'https://paultan.org/2026/08/26/perodua-ice-model-to-enter-production-in-q2-2027-says-supplier-new-myvi-d10d-or-bezza-fl-only-next-year/' },
  automachiMyvi: { outlet: 'automachi.com', date: '18 Nov 2026', title: 'Next-generation Perodua Myvi (D01D) in trial production?', url: 'https://www.automachi.com/2026/11/next-gen-perodua-myvi-d01d-trial-production-2027/' },
  ptAtiva: { outlet: 'paultan.org', date: '15 May 2026', title: 'Perodua Ativa Hybrid confirmed for Malaysia: local production and sales', url: 'https://paultan.org/2026/05/15/perodua-ativa-hybrid-finally-confirmed-for-malaysia-4-years-after-cbu-subs-trial-full-local-production-sales/' },
};

const MODELS = [
  {
    id: 'proton-ama02',
    brand: 'Proton',
    name: 'Proton AMA02 (possibly named X30)',
    summary: 'A compact SUV and the first Proton with its own i-HEV hybrid. It is the first of three new models coming in 2027.',
    facts: [
      { s: 'official', text: "Proton's CEO, Dr Li Chunrong, said the AMA02 launches in January 2027.", src: ['bernamaDec'] },
      { s: 'official', text: 'It is the first Proton with the i-HEV hybrid system: a 1.5-litre petrol engine built for hybrid use (111 PS, 136 Nm), an electric motor of up to 163 PS and 220 Nm, and a 1.38 kWh battery. It never needs plugging in.', src: ['protonIhev'] },
      { s: 'reported', text: "A plain petrol version is also expected, using the Saga's 1.5-litre engine (120 PS, 150 Nm), going by Proton's own teaser video of test cars.", src: ['ptTeaser'] },
      { s: 'reported', text: "It is built on Proton's AMA platform, the base for all three new models.", src: ['carzDec', 'ptJan'] },
      { s: 'rumour', text: 'The name. A trademark filing points to "X30", and "Saga Cross" has also been suggested. Proton has not confirmed either.', src: ['ptTeaser', 'carzDec'] },
    ],
    price: 'Not announced. Any price you see online is a guess until Proton publishes one.',
  },
  {
    id: 'proton-ama05-ama06',
    brand: 'Proton',
    name: 'Proton AMA05 and AMA06',
    summary: 'Two more models on the same AMA platform, due later in 2027. Expect one SUV and one MPV.',
    facts: [
      { s: 'official', text: "Proton's CEO said the AMA05 and AMA06 will follow the AMA02 before the end of 2027.", src: ['bernamaDec'] },
      { s: 'reported', text: 'One is an SUV and the other an MPV, but outlets disagree on which code is which. In January paultan.org reported the AMA05 as the SUV; its December report calls the AMA05 the MPV.', src: ['ptJan', 'ptDec10'] },
      { s: 'reported', text: 'With the AMA02, the two are expected to replace the Persona, Iriz, Exora and the older Saga.', src: ['ptJan'] },
      { s: 'reported', text: 'Proton has not revealed their names, specifications or prices.', src: ['carzDec'] },
    ],
    price: 'Not announced.',
  },
  {
    id: 'perodua-myvi-next-gen',
    brand: 'Perodua',
    name: 'Next-generation Perodua Myvi',
    summary: 'A new Myvi is being developed. Its timing is the least certain of any car here: the 2027 dates come only from unnamed sources.',
    facts: [
      { s: 'official', text: "Perodua's CEO, Datuk Seri Zainal Abidin Ahmad, said a new Myvi is in development and will keep its own Malaysian design. Asked about a hybrid, he answered only \"Insyaallah\".", src: ['ptMyvi'] },
      { s: 'reported', text: 'Supplier MCE Holdings signed RM54.28 million of contracts to supply electronics for an unnamed Perodua petrol model, with production from about the second quarter of 2027. paultan.org thinks the Myvi is the likeliest model.', src: ['ptMce'] },
      { s: 'rumour', text: 'Unnamed sources say the new Myvi (code D01D) is in trial production, with a petrol version as early as March 2027 and a hybrid about two months later.', src: ['automachiMyvi'] },
      { s: 'reported', text: 'In February the same CEO said new models could not come before 2030. That remark was reported about the Bezza, and it is not clear whether it also covers the Myvi.', src: ['ptBezza'] },
    ],
    price: 'Not announced.',
  },
  {
    id: 'perodua-ativa-hybrid',
    brand: 'Perodua',
    name: 'Perodua Ativa Hybrid',
    summary: 'Confirmed for sale and local assembly. Perodua has not said when, or for how much.',
    facts: [
      { s: 'official', text: "Perodua's CEO said in May 2026 that the Ativa Hybrid will be built in Malaysia and sold to the public, and that the launch and price will be announced later.", src: ['ptAtiva'] },
      { s: 'official', text: "Perodua received about RM37 million from a Japanese government fund (METI's Global South Fund) for the project.", src: ['ptAtiva'] },
      { s: 'reported', text: 'In 2022 an imported version (a Daihatsu Rocky e-Smart Hybrid) was offered only on a subscription trial. Its 1.2-litre engine only charges the battery and the 106 PS, 170 Nm motor drives the wheels. Perodua has not published specifications for the Malaysian-built car.', src: ['ptAtiva'] },
    ],
    price: 'Not announced. For reference, the petrol Ativa costs RM62,500 to RM73,400.',
  },
  {
    id: 'perodua-bezza',
    brand: 'Perodua',
    name: 'Perodua Bezza',
    summary: 'Not expected in 2027.',
    facts: [
      { s: 'reported', text: "Perodua's CEO is reported as saying the Bezza will stay in its current form until 2030, with no new model before then.", src: ['ptBezza'] },
    ],
    price: null,
  },
];

// Comparison table. Status = the firmest status behind the launch timing.
const TABLE = [
  { model: 'Proton AMA02', type: 'Compact SUV, petrol and hybrid', launch: 'January 2027', status: 'official', anchor: 'proton-ama02' },
  { model: 'Proton AMA05', type: 'SUV or MPV', launch: 'By end of 2027', status: 'official', anchor: 'proton-ama05-ama06' },
  { model: 'Proton AMA06', type: 'SUV or MPV', launch: 'By end of 2027', status: 'official', anchor: 'proton-ama05-ama06' },
  { model: 'Perodua Myvi (next generation)', type: 'Hatchback, petrol and possibly hybrid', launch: 'Possibly 2027', status: 'rumour', anchor: 'perodua-myvi-next-gen' },
  { model: 'Perodua Ativa Hybrid', type: 'Compact SUV, hybrid', launch: 'Confirmed, date not announced', status: 'official', anchor: 'perodua-ativa-hybrid' },
  { model: 'Perodua Bezza (next generation)', type: 'Sedan', launch: 'Not before 2030', status: 'reported', anchor: 'perodua-bezza' },
];

const FAQS = [
  {
    q: 'What new Proton cars are coming in 2027?',
    a: "Three new models on Proton's AMA platform. The AMA02, a compact SUV with petrol and i-HEV hybrid versions, launches in January 2027 according to Proton's CEO. The AMA05 and AMA06, reported to be an SUV and an MPV, are due before the end of 2027.",
  },
  {
    q: 'When is the new Perodua Myvi coming out?',
    a: 'Perodua has not announced a date. Its CEO has confirmed a new Myvi is in development. Reports from unnamed sources say a petrol version could come as early as March 2027 and a hybrid later, but these are unconfirmed.',
  },
  {
    q: 'When can I buy the Perodua Ativa Hybrid?',
    a: 'Perodua confirmed in May 2026 that the Ativa Hybrid will be built locally and sold to the public, but it has not announced a launch date or price yet.',
  },
  {
    q: 'How much will the Proton AMA02 or X30 cost?',
    a: 'Proton has not announced a price or the final name. Treat any price you see before the official launch as a guess.',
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
      inLanguage: 'en',
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/articles` },
        { '@type': 'ListItem', position: 3, name: 'Upcoming cars in Malaysia 2027', item: PAGE_URL },
      ],
    },
  ],
};

const STATUS = {
  official: { label: 'Official', color: '#15803d', bg: 'rgba(22,163,74,0.10)' },
  reported: { label: 'Reported', color: '#b45309', bg: 'rgba(217,119,6,0.12)' },
  rumour: { label: 'Rumour', color: '#6b7280', bg: 'rgba(107,114,128,0.14)' },
};

const P = { color: '#4b5563', lineHeight: 1.75, marginBottom: 12, fontSize: 16 };
const H2 = { fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 12 };
const STRONG = { color: '#111827' };
const LINK = { color: '#dc2626' };
const CELL = { padding: '9px 10px 9px 0', borderBottom: '1px solid #f3f4f6', color: '#111827', fontSize: 14, verticalAlign: 'top' };
const TH = { textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#6b7280', padding: '8px 10px 8px 0', borderBottom: '1px solid #e5e7eb' };

const fmtDate = (d) => new Date(d).toLocaleDateString('en-MY', { day: 'numeric', month: 'long', year: 'numeric' });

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
          <strong style={STRONG}>Price:</strong> {m.price}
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
            <Link to="/" style={{ color: '#9ca3af', textDecoration: 'none' }}>Home</Link>
            <ChevronRight size={12} />
            <Link to="/articles" style={{ color: '#9ca3af', textDecoration: 'none' }}>Guides</Link>
            <ChevronRight size={12} />
            <span style={{ color: '#6b7280' }}>Upcoming cars 2027</span>
          </nav>

          <header style={{ marginBottom: 32 }}>
            <div style={{ marginBottom: 16 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#dc2626', background: 'rgba(220,38,38,0.08)', padding: '4px 10px', borderRadius: 99 }}>
                Drevo News
              </span>
            </div>
            <h1 style={{ fontSize: 'clamp(1.8rem,5vw,2.6rem)', fontWeight: 800, color: '#111827', lineHeight: 1.15, margin: '0 0 16px', fontFamily: "'Bebas Neue', sans-serif", letterSpacing: '0.02em' }}>
              Upcoming Cars in Malaysia 2027:<br />
              <span style={{ color: '#dc2626' }}>New Proton and Perodua Models</span>
            </h1>
            <p style={{ color: '#4b5563', fontSize: 16, lineHeight: 1.7, margin: '0 0 20px' }}>
              Thinking of buying a new car in 2027? Here is what Proton and Perodua have announced, what the motoring press reports, and what is still only rumour.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12, color: '#9ca3af', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={12} />
                Updated {fmtDate(ARTICLE.dateModified)}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={12} />
                {ARTICLE.readMins} min read
              </span>
              <span>Drevo</span>
            </div>
            <p style={{ margin: '14px 0 0', fontSize: 11, color: '#b8bcc4', fontStyle: 'italic' }}>
              This article was written by AI from the sources listed at the bottom, and is updated as news comes in.
            </p>
          </header>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>

            <NewsSignup source="upcoming-2027-top" />

            <section>
              <p style={P}>
                <strong style={STRONG}>Short answer:</strong> Proton has the busiest 2027, with its first i-HEV hybrid SUV, the AMA02, due in January and two more models before the year ends. Perodua has confirmed an Ativa Hybrid for Malaysia but not its date, and the new Myvi is still unconfirmed for 2027.
              </p>
              <h2 style={{ ...H2, fontSize: 16 }}>How to read the labels</h2>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <li style={{ fontSize: 15, color: '#374151', lineHeight: 1.6 }}><Badge s="official" /> The carmaker or one of its executives said it.</li>
                <li style={{ fontSize: 15, color: '#374151', lineHeight: 1.6 }}><Badge s="reported" /> A reputable outlet reports it, but the carmaker has not confirmed it.</li>
                <li style={{ fontSize: 15, color: '#374151', lineHeight: 1.6 }}><Badge s="rumour" /> Unnamed sources, renderings or guesses. It may not happen.</li>
              </ul>
            </section>

            <section>
              <h2 style={H2}>At a Glance</h2>
              <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 20, overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 520 }}>
                  <thead>
                    <tr><th style={TH}>Model</th><th style={TH}>Type</th><th style={TH}>Expected launch</th><th style={TH}>Price</th><th style={TH}>Status</th></tr>
                  </thead>
                  <tbody>
                    {TABLE.map((r) => (
                      <tr key={r.model}>
                        <td style={{ ...CELL, fontWeight: 600 }}><a href={`#${r.anchor}`} style={{ color: '#111827' }}>{r.model}</a></td>
                        <td style={CELL}>{r.type}</td>
                        <td style={CELL}>{r.launch}</td>
                        <td style={CELL}>Not announced</td>
                        <td style={CELL}><Badge s={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 style={H2}>Upcoming Proton Models</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {proton.map((m) => <ModelCard key={m.id} m={m} />)}
              </div>
              <p style={{ ...P, marginTop: 16 }}>
                See today's line-up and prices on the <Link to="/new-cars/proton" style={LINK}>Proton new cars page</Link>.
              </p>
            </section>

            <section>
              <h2 style={H2}>Upcoming Perodua Models</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {perodua.map((m) => <ModelCard key={m.id} m={m} />)}
              </div>
              <p style={{ ...P, marginTop: 16 }}>
                See today's line-up and prices on the <Link to="/new-cars/perodua" style={LINK}>Perodua new cars page</Link>.
              </p>
            </section>

            <section>
              <h2 style={H2}>Should You Wait or Buy Now?</h2>
              <p style={P}>
                Only the Proton AMA02 has a firm month so far. If you need a car before a launch is official, a current model or a <Link to="/showroom" style={LINK}>used car from the showroom</Link> avoids waiting on dates that can move. Whatever you choose, work out the monthly payment first with our <Link to="/calculator" style={LINK}>car loan calculator</Link>, and if you are financing, read how <Link to="/articles/car-loan-malaysia-flat-rate-vs-eir" style={LINK}>EIR car loans work from 2026</Link>.
              </p>
            </section>

            <section>
              <h2 style={{ ...H2, marginBottom: 20 }}>Frequently Asked Questions</h2>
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
              <h2 style={H2}>Update History</h2>
              <ul style={{ padding: '0 0 0 18px', margin: 0, color: '#4b5563', fontSize: 14, lineHeight: 1.7 }}>
                {CHANGELOG.map((c) => (
                  <li key={c.date + c.text}><strong style={STRONG}>{fmtDate(c.date)}:</strong> {c.text}</li>
                ))}
              </ul>
            </section>

            <section>
              <h2 style={H2}>Sources</h2>
              <p style={{ ...P, fontSize: 14 }}>
                Official images of these cars have not been released, so this page has no photos. We don't reuse photos from other publishers without permission.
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

        <MarketplaceFooter />
      </div>
    </>
  );
}
