// Copy for the buyer guide pages (/guides, /guides/faq, /guides/buying), shared
// by the SPA (src/pages/GuidesPage.jsx) and the crawler prerender (api/og.js).
// Crawlers never run the SPA, so this file is what Google and AI answers read.

export const GUIDE_META = {
  how: {
    path: "/guides",
    title: "How It Works — Drevo Malaysia",
    description: "Learn how to buy a car on Drevo Malaysia. Browse listings from approved sellers, use the finance calculator, contact sellers directly, and drive away with confidence.",
    h1: "How to Buy a Car on Drevo",
    intro: "Six steps from browsing to driving — with approved sellers, transparent pricing, and no fees for buyers.",
  },
  faq: {
    path: "/guides/faq",
    title: "FAQ — Drevo Malaysia",
    description: "Frequently asked questions about buying a car on Drevo Malaysia. Answers on pricing, dealers, financing, and more.",
    h1: "Frequently Asked Questions",
  },
  buying: {
    path: "/guides/buying",
    title: "Buyer's Guide — Drevo Malaysia",
    description: "Expert tips for buying a car in Malaysia. Budget planning, new vs recon comparison, financing advice, and what to check before signing.",
    h1: "Buyer's Guide",
  },
};

export const GUIDE_STEPS = [
  {
    step: '01',
    title: 'Browse Verified Listings',
    body: "Search by brand, budget, location, or body type. Cars on Drevo are listed by approved sellers — registered dealerships and individual car agents — and every listing shows which one you're dealing with.",
    tips: ['Use the brand filter to narrow by make', 'Filter by state to find cars near you', 'Toggle "Recon" to see imported units'],
  },
  {
    step: '02',
    title: 'Check the Full Details',
    body: 'Each listing shows the full spec sheet: year, mileage, engine size, transmission, colour, and condition. Scroll down to see the "What\'s Included" section — warranty, tinting, insurance, and any dealer add-ons are all listed upfront.',
    tips: ['Look for the Verified badge on listings', 'Check "What\'s Included" for value-add items', 'View all photos in the gallery before deciding'],
  },
  {
    step: '03',
    title: 'Run the Finance Calculator',
    body: 'Before you call anyone, use our Finance Calculator to estimate your monthly installment, road tax, and insurance cost. Adjust the down payment, tenure, and interest rate until it fits your budget. You can even download a PDF quotation.',
    tips: ['Aim for monthly repayment ≤ 15% of take-home', 'Since June 2026 banks quote an EIR: compare that, not a flat rate', 'Budget for road tax + insurance on top of installment'],
    cta: { label: 'Open Calculator', to: '/calculator' },
  },
  {
    step: '04',
    title: 'Contact the Dealer Directly',
    body: 'Tap Contact on any listing to reach the seller directly — WhatsApp, chat on Drevo, or a call. No middlemen, no lead-selling — your number goes to one person. Discuss availability, negotiate, and book a test drive.',
    tips: ['Ask for the latest OTR price', 'Confirm the unit is still available before visiting', 'Request a physical inspection report if buying recon'],
  },
  {
    step: '05',
    title: 'Test Drive & Inspect',
    body: 'Visit the dealership for a test drive. For used and recon cars, request an independent inspection and ask the seller for service records. Check the ownership details against JPJ (MySikap) and ask about Puspakom inspection results and any accident history.',
    tips: ['Bring a friend or mechanic if buying used', 'Test all electrical features (A/C, windows, infotainment)', 'Verify the chassis and engine numbers match the grant'],
  },
  {
    step: '06',
    title: 'Sign & Drive',
    body: "Once you've agreed on a price, the dealer handles the loan application, JPJ transfer, insurance, and road tax. Drevo dealers use a digital document system — no lost paperwork. You'll receive all documents in one package.",
    tips: ['Keep a copy of the sale & purchase agreement', 'Confirm the loan approval letter before paying deposit', 'Ensure road tax and insurance are valid before driving off'],
  },
];

export const GUIDE_FAQS = [
  {
    q: 'Who sells cars on Drevo?',
    a: 'Two kinds of seller: registered dealerships, and individual car agents (salesmen) selling under their own name. Every seller account is reviewed by the Drevo team before it can publish cars, and listings can be held for review or removed. Each listing is labelled Dealer or Agent so you know who you are dealing with.',
  },
  {
    q: 'What does "Recon" mean?',
    a: '"Recon" (reconditioned) refers to vehicles originally manufactured for export markets (Japan, UK, etc.) that have been imported, converted to Malaysian road specifications, and registered locally. They typically offer more features at lower prices but may have higher road tax. Always confirm the conversion spec with the dealer.',
  },
  {
    q: 'Is the listed price the final price?',
    a: 'Listed prices are the asking prices set by the dealer. In Malaysia, car prices are generally negotiable within 2–5%. Use our Finance Calculator to plan your budget, then negotiate the OTR (on-the-road) price directly with the dealer.',
  },
  {
    q: 'What is OTR price?',
    a: 'OTR (On-The-Road) price is the total cost including road tax, insurance, and registration fees — the amount you actually pay before driving off. Our Finance Calculator estimates OTR including road tax and insurance.',
  },
  {
    q: 'How do I contact a dealer?',
    a: 'Each listing has a Contact button that reaches the seller directly — by WhatsApp, chat on Drevo, or a phone call. No middlemen or lead brokers — your contact goes straight to the person who can close the deal.',
  },
  {
    q: 'Can I compare multiple cars?',
    a: 'Yes. Click the compare icon on any listing to add it to your compare bar, then head to the Compare page to view specs side by side.',
  },
  {
    q: 'How accurate is the Finance Calculator?',
    a: 'The calculator uses current JPJ road tax tables and standard insurance tariff formulas. Financing figures are estimates on the reducing balance at the EIR you enter, the method Malaysian hire purchase has used since 1 June 2026. Actual bank rates vary by lender and credit profile. Use it for budgeting, then get a formal letter of offer from your bank.',
  },
  {
    q: 'What documents do I need to buy a car?',
    a: 'For new loans: IC copy, 3 months payslips, 3 months bank statements, EPF statement (optional). For civil servants: EA form or letter of employment. Self-employed: 6 months bank statements + business registration. The dealer will guide you through the paperwork.',
  },
  {
    q: 'Does Drevo charge buyers any fees?',
    a: 'No. Drevo is completely free for buyers. Sellers pay for their plan (Salesman Lite is free) — you pay nothing to browse, contact, or compare cars.',
  },
];

export const GUIDE_TIPS = [
  {
    category: 'Budget',
    items: [
      'Cap your monthly repayment at 15% of take-home pay.',
      'Add RM 3,000–6,000 for road tax + insurance on a typical RM 80k–120k car.',
      'Keep RM 2,000–3,000 in reserve for minor repairs in the first year.',
      'Down payment of 10% is standard; 20%+ reduces total interest significantly.',
    ],
  },
  {
    category: 'New vs Used vs Recon',
    items: [
      'New: manufacturer warranty, zero mileage, but highest depreciation in year 1–2.',
      'Used (local): lower price, known maintenance history if buying from a dealer.',
      'Recon: imported, usually more features per ringgit — check JPJ compliance and conversion spec.',
      'Always ask for the grant (vehicle ownership card) and verify engine/chassis numbers match.',
    ],
  },
  {
    category: 'Financing',
    items: [
      'Get pre-approved from 2–3 banks before visiting a dealer — use the best offer.',
      'Since 1 June 2026, hire purchase charges interest only on what you still owe, and banks must quote the EIR (effective interest rate). An old-style flat 2.4–3.5% is roughly 4.5–6.5% EIR. Compare EIR, never flat.',
      'Avoid extending tenure beyond 7 years — total interest balloons.',
      'Islamic hire-purchase (HP) vs conventional: functionally similar, choose based on your bank\'s rate.',
    ],
  },
  {
    category: 'What to Check Before Signing',
    items: [
      'Confirm the car is not under a finance lien (check JPJ portal).',
      'Verify the accident history — ask for a PDRM report or inspection record.',
      'Read the sale & purchase agreement carefully before signing.',
      'Confirm all included accessories/services are written into the agreement.',
    ],
  },
];

export const GUIDE_FAQ_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: GUIDE_FAQS.map((f) => ({
    "@type": "Question", name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

// ─── Bilingual set (I18N-5, 2026-12-03) ─────────────────────────────────────
// Malay first. The `en` side points at the exports above, so there is ONE English
// copy; `ms` is the Malay twin, same order, same number of items. The page picks
// with guidesCopy(lang). The crawler (api/og.js) still reads the English exports
// until the SEO step decides the URL scheme.
const MS_META = {
  how: {
    path: "/guides",
    title: "Cara Ia Berfungsi — Drevo Malaysia",
    description: "Ketahui cara beli kereta di Drevo Malaysia. Layari iklan penjual yang diluluskan, guna kalkulator pembiayaan, hubungi penjual terus, dan bawa pulang kereta dengan yakin.",
    h1: "Cara Beli Kereta di Drevo",
    intro: "Enam langkah dari melayari hingga memandu — dengan penjual yang diluluskan, harga telus dan tiada bayaran untuk pembeli.",
  },
  faq: {
    path: "/guides/faq",
    title: "Soalan Lazim — Drevo Malaysia",
    description: "Soalan lazim tentang beli kereta di Drevo Malaysia. Jawapan tentang harga, dealer, pembiayaan dan banyak lagi.",
    h1: "Soalan Lazim",
  },
  buying: {
    path: "/guides/buying",
    title: "Panduan Pembeli — Drevo Malaysia",
    description: "Tip beli kereta di Malaysia. Perancangan bajet, perbandingan kereta baharu vs recon, nasihat pembiayaan, dan apa nak semak sebelum tandatangan.",
    h1: "Panduan Pembeli",
  },
};

const MS_STEPS = [
  {
    step: "01", title: "Layari Iklan Disahkan",
    body: "Cari ikut jenama, bajet, lokasi atau jenis badan. Kereta di Drevo disenaraikan oleh penjual yang diluluskan — dealership berdaftar dan ejen kereta individu — dan setiap iklan menunjukkan siapa yang anda berurusan.",
    tips: ["Guna penapis jenama untuk menyempitkan carian", "Tapis ikut negeri untuk cari kereta berdekatan", "Hidupkan \"Recon\" untuk lihat unit import"],
  },
  {
    step: "02", title: "Semak Butiran Penuh",
    body: "Setiap iklan menunjukkan spesifikasi penuh: tahun, jarak perjalanan, saiz enjin, transmisi, warna dan keadaan. Skrol ke bahagian \"Apa Yang Termasuk\" — waranti, tinting, insurans dan add-on dealer semuanya disenaraikan di depan.",
    tips: ["Cari lencana Verified pada iklan", "Semak \"Apa Yang Termasuk\" untuk nilai tambah", "Tengok semua gambar dalam galeri sebelum memutuskan"],
  },
  {
    step: "03", title: "Guna Kalkulator Pembiayaan",
    body: "Sebelum hubungi sesiapa, guna Kalkulator Pembiayaan kami untuk anggar ansuran bulanan, cukai jalan dan kos insurans. Laras deposit, tempoh dan kadar faedah sehingga muat dengan bajet anda. Anda juga boleh muat turun sebut harga PDF.",
    tips: ["Sasarkan bayaran bulanan ≤ 15% daripada gaji bersih", "Sejak Jun 2026 bank sebut EIR: bandingkan EIR, bukan kadar flat", "Peruntukkan cukai jalan + insurans di atas ansuran"],
    cta: { label: "Buka Kalkulator", to: "/calculator" },
  },
  {
    step: "04", title: "Hubungi Penjual Terus",
    body: "Tekan Hubungi pada mana-mana iklan untuk berhubung terus dengan penjual — WhatsApp, chat di Drevo atau panggilan. Tiada orang tengah, tiada jual lead — nombor anda hanya sampai kepada satu orang. Bincang ketersediaan, runding dan tempah test drive.",
    tips: ["Minta harga OTR terkini", "Sahkan unit masih ada sebelum datang", "Minta laporan pemeriksaan fizikal jika beli recon"],
  },
  {
    step: "05", title: "Test Drive & Periksa",
    body: "Datang ke dealership untuk test drive. Untuk kereta terpakai dan recon, minta pemeriksaan bebas dan minta rekod servis daripada penjual. Semak butiran pemilikan di JPJ (MySikap) dan tanya keputusan pemeriksaan Puspakom serta sejarah kemalangan.",
    tips: ["Bawa kawan atau mekanik jika beli kereta terpakai", "Uji semua fungsi elektrik (A/C, tingkap, infotainment)", "Pastikan nombor casis dan enjin sepadan dengan geran"],
  },
  {
    step: "06", title: "Tandatangan & Pandu",
    body: "Setelah setuju harga, dealer uruskan permohonan pinjaman, pindah milik JPJ, insurans dan cukai jalan. Dealer Drevo guna sistem dokumen digital — tiada dokumen hilang. Anda akan terima semua dokumen dalam satu pakej.",
    tips: ["Simpan salinan perjanjian jual beli", "Sahkan surat kelulusan pinjaman sebelum bayar deposit", "Pastikan cukai jalan dan insurans sah sebelum memandu pulang"],
  },
];

const MS_FAQS = [
  { q: "Siapa jual kereta di Drevo?", a: "Dua jenis penjual: dealership berdaftar, dan ejen kereta (salesman) individu yang berjual atas nama sendiri. Setiap akaun penjual disemak oleh pasukan Drevo sebelum boleh menerbitkan kereta, dan iklan boleh ditahan untuk semakan atau dibuang. Setiap iklan berlabel Dealer atau Ejen supaya anda tahu siapa yang anda berurusan." },
  { q: "Apa maksud \"Recon\"?", a: "\"Recon\" (reconditioned) merujuk kenderaan yang asalnya dibuat untuk pasaran eksport (Jepun, UK dan lain-lain), diimport, ditukar kepada spesifikasi jalan raya Malaysia dan didaftarkan di sini. Biasanya lebih banyak ciri dengan harga lebih rendah tetapi cukai jalan mungkin lebih tinggi. Sentiasa sahkan spesifikasi penukaran dengan dealer." },
  { q: "Adakah harga yang tertera harga akhir?", a: "Harga yang tertera ialah harga permintaan yang ditetapkan dealer. Di Malaysia, harga kereta biasanya boleh dirunding dalam 2–5%. Guna Kalkulator Pembiayaan untuk rancang bajet, kemudian runding harga OTR (atas jalan) terus dengan dealer." },
  { q: "Apa itu harga OTR?", a: "Harga OTR (On-The-Road) ialah jumlah kos termasuk cukai jalan, insurans dan yuran pendaftaran — jumlah sebenar yang anda bayar sebelum memandu pulang. Kalkulator Pembiayaan kami menganggar OTR termasuk cukai jalan dan insurans." },
  { q: "Bagaimana nak hubungi dealer?", a: "Setiap iklan ada butang Hubungi yang sampai terus kepada penjual — melalui WhatsApp, chat di Drevo atau panggilan telefon. Tiada orang tengah atau broker lead — hubungan anda terus kepada orang yang boleh tutup jualan." },
  { q: "Boleh saya bandingkan beberapa kereta?", a: "Boleh. Klik ikon bandingkan pada mana-mana iklan untuk tambah ke bar bandingkan, kemudian pergi ke halaman Bandingkan untuk lihat spesifikasi bersebelahan." },
  { q: "Setepat mana Kalkulator Pembiayaan?", a: "Kalkulator menggunakan jadual cukai jalan JPJ semasa dan formula tarif insurans standard. Angka pembiayaan ialah anggaran atas baki berkurangan pada EIR yang anda masukkan, kaedah yang digunakan sewa beli Malaysia sejak 1 Jun 2026. Kadar bank sebenar berbeza ikut pemberi pinjaman dan profil kredit. Guna untuk bajet, kemudian dapatkan surat tawaran rasmi daripada bank anda." },
  { q: "Apa dokumen yang diperlukan untuk beli kereta?", a: "Untuk pinjaman baharu: salinan IC, slip gaji 3 bulan, penyata bank 3 bulan, penyata KWSP (pilihan). Untuk penjawat awam: borang EA atau surat pengesahan kerja. Bekerja sendiri: penyata bank 6 bulan + pendaftaran perniagaan. Dealer akan membimbing anda tentang dokumen." },
  { q: "Adakah Drevo caj bayaran kepada pembeli?", a: "Tidak. Drevo percuma sepenuhnya untuk pembeli. Penjual membayar untuk pelan mereka (Salesman Lite percuma) — anda tak bayar apa-apa untuk melayari, menghubungi atau membandingkan kereta." },
];

const MS_TIPS = [
  { category: "Bajet", items: [
    "Hadkan bayaran bulanan kepada 15% daripada gaji bersih.",
    "Tambah RM 3,000–6,000 untuk cukai jalan + insurans bagi kereta biasa RM 80k–120k.",
    "Simpan RM 2,000–3,000 sebagai rizab untuk pembaikan kecil pada tahun pertama.",
    "Deposit 10% adalah standard; 20%+ mengurangkan jumlah faedah dengan ketara.",
  ] },
  { category: "Baharu vs Terpakai vs Recon", items: [
    "Baharu: waranti pengilang, jarak sifar, tetapi susut nilai paling tinggi pada tahun 1–2.",
    "Terpakai (tempatan): harga lebih rendah, sejarah penyelenggaraan diketahui jika beli daripada dealer.",
    "Recon: import, biasanya lebih banyak ciri bagi setiap ringgit — semak pematuhan JPJ dan spesifikasi penukaran.",
    "Sentiasa minta geran (kad pemilikan kenderaan) dan sahkan nombor enjin/casis sepadan.",
  ] },
  { category: "Pembiayaan", items: [
    "Dapatkan kelulusan awal daripada 2–3 bank sebelum jumpa dealer — guna tawaran terbaik.",
    "Sejak 1 Jun 2026, sewa beli mengenakan faedah hanya atas baki yang masih anda hutang, dan bank mesti sebut EIR (kadar faedah efektif). Kadar flat gaya lama 2.4–3.5% kira-kira 4.5–6.5% EIR. Bandingkan EIR, jangan flat.",
    "Elakkan melanjutkan tempoh melebihi 7 tahun — jumlah faedah membengkak.",
    "Sewa beli (HP) Islamik vs konvensional: fungsinya hampir sama, pilih ikut kadar bank anda.",
  ] },
  { category: "Apa Nak Semak Sebelum Tandatangan", items: [
    "Pastikan kereta tiada pajakan kewangan (semak portal JPJ).",
    "Sahkan sejarah kemalangan — minta laporan PDRM atau rekod pemeriksaan.",
    "Baca perjanjian jual beli dengan teliti sebelum tandatangan.",
    "Pastikan semua aksesori/servis yang termasuk ditulis dalam perjanjian.",
  ] },
];

const UI = {
  en: {
    buyerEyebrow: "Buyer's Guide", startBrowsing: "Start Browsing Cars", aiNote: "This guide was written by AI.",
    trustTitle: "Only Certified Dealers on Drevo",
    trustBody: "Every dealer is manually verified. No private ads, no scam listings. If a car is listed, it exists — and a real human is ready to sell it.",
    findCars: "Find Cars", financeCalc: "Finance Calculator",
    faqSub: "Everything buyers ask us before making their purchase.",
    stillQ: "Still have questions?", whatsappUs: "WhatsApp us at", orEmail: "or email",
    resources: "Resources", buyingSub: "Everything you need to know to make a smart car purchase in Malaysia.",
    openCalc: "Open Finance Calculator", browseCars: "Browse Cars",
  },
  ms: {
    buyerEyebrow: "Panduan Pembeli", startBrowsing: "Mula Layari Kereta", aiNote: "Panduan ini ditulis oleh AI.",
    trustTitle: "Hanya Dealer Bertauliah di Drevo",
    trustBody: "Setiap dealer disahkan secara manual. Tiada iklan persendirian, tiada iklan penipuan. Jika sesebuah kereta disenaraikan, ia wujud — dan ada orang sebenar sedia menjualnya.",
    findCars: "Cari Kereta", financeCalc: "Kalkulator Pembiayaan",
    faqSub: "Semua yang pembeli tanya kami sebelum membeli.",
    stillQ: "Masih ada soalan?", whatsappUs: "WhatsApp kami di", orEmail: "atau emel",
    resources: "Sumber", buyingSub: "Semua yang anda perlu tahu untuk beli kereta dengan bijak di Malaysia.",
    openCalc: "Buka Kalkulator Pembiayaan", browseCars: "Layari Kereta",
  },
};

const faqLd = (faqs) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

export function guidesCopy(lang) {
  if (lang === "en") {
    return { meta: GUIDE_META, steps: GUIDE_STEPS, faqs: GUIDE_FAQS, tips: GUIDE_TIPS, faqLd: GUIDE_FAQ_LD, ui: UI.en };
  }
  return { meta: MS_META, steps: MS_STEPS, faqs: MS_FAQS, tips: MS_TIPS, faqLd: faqLd(MS_FAQS), ui: UI.ms };
}
