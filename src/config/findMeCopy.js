// "Find me" board copy, shared by src/pages/FindMePage.jsx and the crawler
// render in api/og.js so the two cannot drift.
export const FIND_ME_COPY = {
  title: 'Find me a car | Drevo',
  description: 'Post the new or used car you want on Drevo. Dealers and advisors who have it message you, and your name stays hidden until you reply.',
  eyebrow: 'Find me a car',
  h1: 'Tell sellers what you want',
  intro: (max) => `Post the car you are looking for. Dealers and agents who have it message you here, up to ${max} per post. Your name stays hidden until you reply.`,
};

// SEO (26 Dec): the /find-me words both the page and the crawler render use, Malay first.
// `steps` repeat fm.how* in the locale files (tests/findMeCopy.test.mjs keeps them equal).
// Every answer states a rule the database enforces: change the rule, change the line.
export const FIND_ME_SEO = {
  ms: {
    title: 'Carikan kereta untuk saya: baharu & terpakai | Drevo',
    description: 'Namakan kereta baharu atau terpakai yang anda mahu. Penjual yang ada kereta itu akan menghubungi anda. Percuma untuk pembeli.',
    h1: 'Namakan kereta, penjual datang.',
    intro: 'Namakan kereta yang anda mahu, dan penjual yang ada kereta itu akan menghubungi anda.',
    howTitle: 'Cara Drevo berfungsi',
    steps: [
      ['Namakan kereta anda', 'Beritahu jenama, model dan bajet anda dalam beberapa soalan ringkas.'],
      ['Penjual menjawab', 'Kami maklumkan penjual aktif di Drevo. Hanya penjual yang ada kereta itu akan menjawab.'],
      ['Anda pilih penjual', 'Sehingga 5 penjual menjawab. Anda tentukan siapa yang boleh menghubungi anda.'],
    ],
    faqTitle: 'Soalan lazim',
    faq: [
      ['Adakah ia percuma?', 'Ya. Percuma untuk pembeli, dan tiada kewajipan membeli.'],
      ['Berapa penjual akan menjawab?', 'Sehingga 5 penjual bagi setiap permintaan. Tidak semua permintaan mendapat jawapan, kerana hanya penjual yang ada kereta itu akan membalas.'],
      ['Apa yang penjual nampak?', 'Penjual hanya nampak kereta yang dicari. Selepas anda membalas seorang penjual, penjual itu menerima nama, nombor telefon dan email anda. Jika anda memberi nombor WhatsApp untuk makluman, penjual yang menjawab boleh melihat nombor itu.'],
      ['Perlukah saya membuka akaun?', 'Ya, akaun pembeli percuma, supaya jawapan penjual sampai kepada anda selepas anda tutup halaman ini.'],
      ['Berapa lama permintaan dibuka?', 'Selama 30 hari, dan anda boleh menutupnya lebih awal. Satu permintaan aktif pada satu masa.'],
      ['Adakah Drevo menjual kereta itu?', 'Tidak. Jual beli adalah antara anda dan penjual. Semak kereta dan dokumennya sebelum membayar.'],
    ],
  },
  en: {
    title: 'Find me a car: new and used | Drevo',
    description: 'Name the new or used car you want. Sellers who have it contact you. Free for buyers.',
    h1: 'Name the car, sellers come to you.',
    intro: 'Name the car you want, and sellers who have it will contact you.',
    howTitle: 'How Drevo works',
    steps: [
      ['Name your car', 'Tell us the brand, model and budget in a few short questions.'],
      ['Sellers answer', 'We tell active sellers on Drevo. Only sellers who have the car will answer.'],
      ['You choose the seller', 'Up to 5 sellers answer. You decide who can contact you.'],
    ],
    faqTitle: 'Common questions',
    faq: [
      ['Is it free?', 'Yes. It is free for buyers, with no obligation to buy.'],
      ['How many sellers will answer?', 'Up to 5 sellers for each request. Not every request gets an answer, because only sellers who have the car reply.'],
      ['What do sellers see?', 'Sellers only see the car you want. After you reply to a seller, that seller gets your name, phone number and email. If you give a WhatsApp number for alerts, sellers who answer can see it.'],
      ['Do I need an account?', "Yes, a free buyer account, so sellers' replies can reach you after you close this page."],
      ['How long does a request stay open?', 'For 30 days, and you can close it sooner. One open request at a time.'],
      ['Does Drevo sell the car?', 'No. The sale is between you and the seller. Check the car and its papers before you pay.'],
    ],
  },
};

// The guides Find Me links back to (SEO brief item 6). The articles are in Malay.
export const FIND_ME_GUIDES = {
  ms: "Baca sebelum beli",
  en: "Read before you buy",
  links: [
    ["/articles/harga-axia-myvi-saga-bezza-terpakai", "Harga Axia, Myvi, Saga & Bezza terpakai"],
    ["/articles/risiko-beli-kereta-bawah-rm30000", "Risiko dan penipuan bila beli kereta murah"],
    ["/articles/checklist-puspakom-b2-pembeli", "Checklist Puspakom B2 untuk pembeli"],
    ["/articles/cara-kira-ansuran-kereta-dan-dsr", "Cara kira ansuran kereta dan DSR"],
    ["/articles/cara-minta-salesman-cari-kereta", "Cara minta salesman cari kereta untuk anda"],
  ],
};
