import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Clock, Calendar, ChevronRight, CheckCircle } from 'lucide-react';
import MarketplaceHeader from '../../components/MarketplaceHeader';
import MarketplaceFooter from '../../components/MarketplaceFooter';
import { SITE_URL } from '../../config/site';

// SEO-6 (seller-side keywords), photo angle, 2026-12-09. Target searches:
// "cara ambil gambar kereta untuk jual", "gambar kereta untuk iklan",
// "buang background gambar kereta". Facts quoted about Drevo are the ones in the
// code: a new listing needs 5 photos (src/utils/listingRules.js), Remove BG runs
// on the phone (src/lib/cutout), Drevo Studio is for paid accounts and Backdrops
// are Premium only. No invented conversion or views statistics.

const ARTICLE = {
  slug: 'cara-ambil-gambar-kereta-untuk-jual',
  title: 'Cara Ambil Gambar Kereta untuk Iklan Jualan: Senarai Shot, Cahaya dan Edit',
  description:
    'Senarai 12 gambar yang pembeli nak tengok, cara guna cahaya dan tempat yang betul dengan telefon sahaja, apa yang boleh dan tak boleh diedit, dan cara buang background gambar kereta.',
  datePublished: '2026-12-09',
  dateModified: '2026-12-09',
  readMins: 7,
};

const PAGE_URL = `${SITE_URL}/articles/${ARTICLE.slug}`;

const FAQS = [
  {
    q: 'Berapa keping gambar patut ada untuk iklan kereta?',
    a: 'Sekurang-kurangnya 10 hingga 12 supaya pembeli nampak luar, dalam, enjin dan kecacatan tanpa perlu tanya. Di Drevo, listing baru perlu sekurang-kurangnya 5 keping sebelum boleh dihantar, tetapi 5 ialah had paling rendah, bukan sasaran.',
  },
  {
    q: 'Gambar apa yang patut jadi gambar pertama?',
    a: 'Sudut depan tiga suku (depan dan sisi pemandu kelihatan), kereta penuh dalam bingkai, bersih, dan di tempat yang tak sibuk. Gambar pertama ialah yang pembeli nampak dalam senarai, jadi ia kena jelas walaupun kecil.',
  },
  {
    q: 'Boleh edit gambar kereta sebelum jual?',
    a: 'Boleh untuk potong, cerahkan sedikit, luruskan dan tukar background. Jangan edit untuk sorok calar, kemek, karat atau kecacatan lain. Itu mengelirukan pembeli dan akan jadi masalah bila dia datang tengok. Tunjuk kecacatan dengan jelas, pembeli yang serius akan lebih percaya anda.',
  },
  {
    q: 'Macam mana nak buang background gambar kereta?',
    a: 'Guna alat yang potong kereta dan simpan pixel asal kereta, bukan yang lukis semula kereta dengan AI, sebab AI boleh ubah rupa kereta. Dalam Drevo Studio (Premium), butang Remove BG berjalan terus pada telefon anda: kali pertama ia muat turun model sekitar 47 MB, kemudian boleh guna tanpa internet. Lite tiada Studio.',
  },
  {
    q: 'Perlu kamera mahal ke?',
    a: 'Tak perlu. Telefon biasa cukup kalau cahaya betul, lensa dilap dan telefon dipegang lurus pada paras pinggang atau dada. Cahaya dan sudut lebih penting daripada kamera.',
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
      author: { '@type': 'Organization', name: 'Drevo' },
      publisher: { '@type': 'Organization', name: 'Drevo', url: SITE_URL },
      url: PAGE_URL,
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

const SHOTS = [
  ['1. Depan tiga suku (pemandu)', 'Gambar utama. Seluruh kereta dalam bingkai, depan dan sisi pemandu kelihatan.'],
  ['2. Belakang tiga suku', 'Sudut bertentangan. Tunjuk bumper belakang dan lampu.'],
  ['3. Sisi penuh', 'Garis kereta dan keadaan tayar serta rim dari tepi.'],
  ['4. Depan lurus', 'Grille, lampu dan bumper depan.'],
  ['5. Dashboard dan stereng', 'Dari tempat duduk pemandu. Tunjuk meter dan odometer yang boleh dibaca.'],
  ['6. Tempat duduk depan', 'Keadaan kusyen dan panel pintu.'],
  ['7. Tempat duduk belakang', 'Pembeli keluarga akan cari gambar ini.'],
  ['8. Bonet dibuka', 'Ruang enjin dari atas. Tak perlu cuci, cuma jangan basah.'],
  ['9. Boot', 'Ruang bagasi dan tayar spare kalau ada.'],
  ['10. Rim dan tayar', 'Satu gambar dekat. Ketebalan alur tayar kelihatan.'],
  ['11. Kecacatan', 'Setiap calar, kemek atau kesan yang ada, dari dekat. Satu gambar setiap satu.'],
  ['12. Dokumen', 'Geran dan kad road tax, dengan nombor IC dan alamat ditutup.'],
];

const P = { color: '#4b5563', lineHeight: 1.75, marginBottom: 12, fontSize: 16 };
const H2 = { fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 12 };
const STRONG = { color: '#111827' };
const LINK = { color: '#dc2626' };
const CELL = { padding: '9px 8px', borderBottom: '1px solid #f3f4f6', textAlign: 'left', color: '#4b5563', verticalAlign: 'top' };
const CELL_H = { ...CELL, color: '#111827', fontWeight: 600, whiteSpace: 'nowrap', paddingLeft: 0 };
const TABLE_BOX = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 20, overflowX: 'auto' };

function Checklist({ items }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16 }}>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {items.map((item, i) => (
          <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 14, color: '#374151', lineHeight: 1.6 }}>
            <CheckCircle size={13} style={{ color: '#16a34a', flexShrink: 0, marginTop: 4 }} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function GambarKeretaJualanArticle() {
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
            <Link to="/" style={{ color: '#9ca3af', textDecoration: 'none' }}>Utama</Link>
            <ChevronRight size={12} />
            <Link to="/articles" style={{ color: '#9ca3af', textDecoration: 'none' }}>Panduan</Link>
            <ChevronRight size={12} />
            <span style={{ color: '#6b7280' }}>Gambar kereta untuk jual</span>
          </nav>

          <header style={{ marginBottom: 40 }}>
            <div style={{ marginBottom: 16 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#dc2626', background: 'rgba(220,38,38,0.08)', padding: '4px 10px', borderRadius: 99 }}>
                Salesman
              </span>
            </div>
            <h1 style={{ fontSize: 'clamp(1.8rem,5vw,2.6rem)', fontWeight: 800, color: '#111827', lineHeight: 1.15, margin: '0 0 16px', fontFamily: "'Bebas Neue', sans-serif", letterSpacing: '0.02em' }}>
              Cara Ambil Gambar Kereta untuk Iklan Jualan:<br />
              <span style={{ color: '#dc2626' }}>12 Shot, Cahaya dan Edit</span>
            </h1>
            <p style={{ color: '#4b5563', fontSize: 16, lineHeight: 1.7, margin: '0 0 20px' }}>
              {ARTICLE.description}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12, color: '#9ca3af', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={12} />
                {new Date(ARTICLE.datePublished).toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={12} />
                {ARTICLE.readMins} minit bacaan
              </span>
              <span>Drevo</span>
            </div>
            <p style={{ margin: '14px 0 0', fontSize: 11, color: '#b8bcc4', fontStyle: 'italic' }}>
              Artikel ini ditulis oleh AI. Ia panduan umum.
            </p>
          </header>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>

            <section>
              <p style={P}>
                <strong style={STRONG}>Jawapan ringkas:</strong> ambil 10 hingga 12 gambar di tempat terang yang tak sibuk, bermula dengan depan tiga suku sebagai gambar utama. Tunjuk luar, dalam, enjin, boot, tayar, dokumen dan setiap kecacatan. Edit hanya untuk kemas gambar, bukan untuk sorok kereta.
              </p>
              <p style={P}>
                Pembeli tak boleh sentuh kereta anda dari rumah. Gambar ialah satu-satunya yang dia ada untuk memutuskan sama ada nak tanya atau skip ke iklan seterusnya.
              </p>
            </section>

            <section>
              <h2 style={H2}>Senarai 12 Gambar Yang Pembeli Cari</h2>
              <div style={TABLE_BOX}>
                <table style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse', minWidth: 420 }}>
                  <tbody>
                    {SHOTS.map(([s, why]) => (
                      <tr key={s}>
                        <td style={CELL_H}>{s}</td>
                        <td style={CELL}>{why}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ ...P, marginTop: 16 }}>
                Di Drevo, listing baru perlu sekurang-kurangnya <strong style={STRONG}>5 gambar</strong> sebelum boleh dihantar untuk semakan. Itu had paling rendah. Senarai di atas ialah apa yang sebenarnya menjawab soalan pembeli.
              </p>
            </section>

            <section>
              <h2 style={H2}>Cahaya dan Tempat</h2>
              <Checklist items={[
                'Ambil gambar pada waktu pagi atau lewat petang. Matahari tengah hari buat cat kereta silau dan bayang keras.',
                'Cari tempat lapang dengan background ringkas: dinding kosong, tempat letak kereta yang kosong. Elak kereta lain, tong sampah dan orang lalu-lalang.',
                'Cuci kereta dan lap lensa telefon dahulu. Lensa berminyak buat semua gambar nampak berkabus.',
                'Pegang telefon lurus pada paras pinggang atau dada, bukan dari atas. Sudut dari atas buat kereta nampak kecil.',
                'Satu sudut, satu gambar. Jangan zoom digital: melangkah ke belakang lebih tajam.',
                'Untuk gambar dalam kereta, buka semua pintu supaya cahaya masuk dan jangan guna flash pada cermin atau dashboard.',
              ]} />
            </section>

            <section>
              <h2 style={H2}>Apa Yang Boleh dan Tak Boleh Diedit</h2>
              <p style={P}>
                <strong style={STRONG}>Boleh:</strong> potong bingkai, luruskan, cerahkan sedikit, tambah kontras, dan tukar background supaya kereta nampak jelas.
              </p>
              <p style={P}>
                <strong style={STRONG}>Jangan:</strong> padam atau kaburkan calar, kemek, karat, kesan cat atau kerosakan dalaman. Pembeli akan nampak perbezaan bila datang, dan anda hilang kepercayaan serta masa. Mengelirukan pembeli tentang keadaan kereta juga boleh jadi masalah undang-undang. Cara paling selamat: tunjuk kecacatan dengan jelas dan beritahu harga yang sesuai.
              </p>
            </section>

            <section>
              <h2 style={H2}>Cara Buang Background Gambar Kereta</h2>
              <p style={P}>
                Background yang kemas buat kereta menonjol dalam senarai. Ada dua jenis alat, dan bezanya penting:
              </p>
              <Checklist items={[
                'Alat potong: ia kenal pasti kereta dan simpan pixel asal anda. Kereta kekal sama seperti dalam gambar.',
                'Alat AI lukis semula: ia jana gambar baru dan boleh ubah rim, bumper, warna atau kecacatan. Elak untuk iklan kereta sebenar.',
              ]} />
              <p style={{ ...P, marginTop: 16 }}>
                Dalam <strong style={STRONG}>Drevo Studio</strong>, butang Remove BG tergolong dalam jenis pertama dan berjalan terus pada telefon anda. Kali pertama, ia muat turun model sekitar 47 MB, selepas itu boleh digunakan tanpa internet. Masa yang diambil bergantung pada telefon. Premium juga ada Backdrop: latar studio yang dilukis di belakang kereta yang sudah dipotong. Studio dan Backdrop untuk akaun berbayar; Lite tiada Studio.
              </p>
            </section>

            <section>
              <h2 style={H2}>Selepas Gambar Siap</h2>
              <p style={P}>
                Gambar yang baik hanya berguna kalau ada orang nampak dan anda boleh jawab dengan pantas bila mereka tanya. Letak kereta di halaman anda sendiri di Drevo, kongsi pautannya, dan pastikan setiap pembeli yang hubungi masuk ke senarai lead anda. Untuk cara follow up, baca <Link to="/articles/template-excel-rekod-prospek-salesman-kereta" style={{ ...LINK, fontWeight: 600 }}>template rekod prospek dan contoh mesej WhatsApp</Link>. Baru nak mula jual? Baca <Link to="/articles/cara-jadi-salesman-kereta-freelance" style={LINK}>cara jadi salesman kereta freelance</Link>.
              </p>
            </section>

            <section>
              <h2 style={{ ...H2, marginBottom: 20 }}>Soalan Lazim</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {FAQS.map(({ q, a }, i) => (
                  <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 18 }}>
                    <p style={{ fontWeight: 600, color: '#111827', fontSize: 14, marginBottom: 8 }}>{q}</p>
                    <p style={{ color: '#6b7280', fontSize: 14, lineHeight: 1.65, margin: 0 }}>{a}</p>
                  </div>
                ))}
              </div>
            </section>

            <div style={{ background: 'rgba(220,38,38,0.05)', border: '1px solid rgba(220,38,38,0.15)', borderRadius: 14, padding: 28, textAlign: 'center' }}>
              <p style={{ fontWeight: 700, fontSize: 18, color: '#111827', marginBottom: 8 }}>Letak Kereta Anda di Drevo</p>
              <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 20 }}>
                Halaman sendiri untuk salesman, lead masuk terus ke telefon anda. Lite percuma.
              </p>
              <Link to="/for-salesmen" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: 14, padding: '10px 22px', borderRadius: 10, textDecoration: 'none' }}>
                Tengok app untuk salesman
              </Link>
            </div>

          </div>
        </main>

        <MarketplaceFooter />
      </div>
    </>
  );
}
