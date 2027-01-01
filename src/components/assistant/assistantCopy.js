// Every word the Assistant's screen says (ASSIST-1, CONCIERGE-1), in both languages. A new line goes
// here in BOTH, never inline in the screen. Plain and short; only counts we hold, no invented numbers.
// The WhatsApp drafts are always Malay and live in assistantDrafts.js.
const carName = (c) => [c?.year, c?.brand, c?.model].filter(Boolean).join(' ') || 'the car';
const modelName = (c) => c?.model || carName(c);

export const COPY = {
  en: {
    title: 'Assistant', open: 'Assistant', close: 'Close', today: 'Today', yesterday: 'Yesterday', locale: 'en-MY',
    brand: 'DREVO CONCIERGE', countToday: (n) => `${n} TODAY`,
    greet: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' },
    line: (follow, waiting) => {
      const f = follow ? `You have ${follow} lead${follow === 1 ? '' : 's'} to follow up` : '';
      const w = waiting ? `${waiting} buyer${waiting === 1 ? ' is' : 's are'} waiting` : '';
      if (f && w) return `${f}, and ${w}.`;
      return `${f || w}.`;
    },
    lineQuiet: 'No leads to follow up today. Let\u2019s get you one.',
    lineFindMe: 'A buyer is looking for a car.',
    sec: { looking: 'A buyer is looking', waiting: 'Waiting for you', follow: 'Follow up', worth: 'Worth a look', done: 'Done' },
    looking: { tag: 'VIEW', answered: 'ANSWERED', note: 'From Find me. Open it if there is a car that fits.', go: 'See request', more: (n) => `See ${n} more` },
    wait: {
      booking: (c) => `${c.name || 'A buyer'} wants to view`,
      enquiry: 'New enquiry', chat: 'New message', question: 'New question',
      more: (n) => `${n} more in your notifications`,
    },
    booking: {
      confirm: 'Confirm booking', reschedule: 'Change time', whatsapp: 'WhatsApp',
      send: 'Send confirmation on WhatsApp', tag: 'CONFIRM', tagDone: 'CONFIRMED',
    },
    act: { enquiry: 'Open enquiry', chat: 'Open chat', question: 'Answer', reply: 'REPLY' },
    follow: {
      viewing: (t) => `viewing at ${t}`, docs: (n) => `${n} document${n === 1 ? '' : 's'} missing`,
      send: 'SEND', opened: 'OPENED', wa: 'Open in WhatsApp', askDocs: 'Ask for documents',
      noPhone: 'No phone number on this lead.', openLead: 'Open lead', more: (n) => `See ${n} more`,
    },
    loan: { docs: 'Documents', of: (a, b) => `${a} of ${b} in`, needed: 'Still needed', status: { Submitted: 'Waiting', Pending: 'Waiting', Approved: 'Approved', Declined: 'Declined' } },
    live: {
      today: 'Today\u2019s Live', yesterday: 'Yesterday\u2019s Live', older: 'Last Live', sub: 'Shown the longest',
      stats: (m, v, c) => [`${m} min`, v ? `${v} variant tap${v === 1 ? '' : 's'}` : '', c ? `${c} colour tap${c === 1 ? '' : 's'}` : ''].filter(Boolean).join(' \u00b7 '),
      ask: 'Did anyone ask on your Live?', askSub: 'Save them as a lead before you forget', add: 'ADD',
    },
    poster: { title: 'Post one today?', use: 'Use this poster', pause: 'Pause posters', play: 'Play posters' },
    // No car yet: nothing can be 'caught up' (first-login audit, 2026-12-18).
    noCars: { title: 'Start with your first car', body: 'Buyers, bookings and quiet cars show up here once a car is listed. One photo is enough to save a draft.', cta: 'Add a car' },
    silent: {
      name: (c) => `${modelName(c)} is quiet`,
      why: (s) => (s?.capped ? 'No views in over 7 days' : `No views in ${s?.days || 2} day${s?.days === 1 ? '' : 's'}`),
      note: 'Share it to your status, or make a new poster for it.',
      tag: 'SHARE', share: 'Share it again', poster: 'Make a poster', keep: 'Keep it', snooze: 'Snooze 3 days',
      plus: (n) => (n > 1 ? `${n - 1} more car${n - 1 === 1 ? ' is' : 's are'} quiet too.` : ''),
    },
    done: {
      keep: (l) => `Kept. ${l}, quiet for 14 days`, snooze: (l) => `Snoozed. ${l}, back in 3 days`,
      confirmed: (l) => `Confirmed. ${l}`, undo: 'Undo',
    },
    peek: {
      booking: (c) => `${c.name || 'A buyer'} wants to view ${c.car ? `your ${modelName(c.car)}` : 'a car'}. Confirm it?`,
      enquiry: 'A buyer is waiting for your reply.',
      chat: 'A buyer messaged you and is waiting.',
      question: 'A buyer asked a question about your car.',
      silent: (c) => `Your ${modelName(c.car)} has had no views ${c.step?.capped ? 'in over 7 days' : `in ${c.step?.days || 2} days`}. Share it again?`,
      leads: (n) => `${n} buyer${n === 1 ? ' is' : 's are'} waiting for you to get back.`,
      extra: (n) => `+${n} more`, open: 'Open', dismiss: 'Hide',
    },
    toast: { confirmed: 'Booking confirmed' },
  },
  ms: {
    title: 'Pembantu', open: 'Pembantu', close: 'Tutup', today: 'Hari ini', yesterday: 'Semalam', locale: 'ms-MY',
    brand: 'DREVO CONCIERGE', countToday: (n) => `${n} HARI INI`,
    greet: { morning: 'Selamat pagi', afternoon: 'Selamat petang', evening: 'Selamat malam' },
    line: (follow, waiting) => {
      const f = follow ? `${follow} pembeli untuk dihubungi semula` : '';
      const w = waiting ? `${waiting} pembeli sedang menunggu` : '';
      return `Ada ${[f, w].filter(Boolean).join(', dan ')}.`;
    },
    lineQuiet: 'Tiada pembeli untuk dihubungi hari ini. Jom cari seorang.',
    lineFindMe: 'Ada pembeli sedang mencari kereta.',
    sec: { looking: 'Pembeli sedang mencari', waiting: 'Sedang menunggu', follow: 'Hubungi semula', worth: 'Patut tengok', done: 'Siap' },
    looking: { tag: 'LIHAT', answered: 'DIJAWAB', note: 'Daripada Find me. Buka jika ada kereta yang sesuai.', go: 'Lihat permintaan', more: (n) => `Lihat ${n} lagi` },
    wait: {
      booking: (c) => `${c.name || 'Pembeli'} mahu melihat kereta`,
      enquiry: 'Pertanyaan baru', chat: 'Mesej baru', question: 'Soalan baru',
      more: (n) => `${n} lagi di notifikasi`,
    },
    booking: {
      confirm: 'Sahkan tempahan', reschedule: 'Tukar masa', whatsapp: 'WhatsApp',
      send: 'Hantar pengesahan di WhatsApp', tag: 'SAHKAN', tagDone: 'DISAHKAN',
    },
    act: { enquiry: 'Buka pertanyaan', chat: 'Buka chat', question: 'Jawab', reply: 'BALAS' },
    follow: {
      viewing: (t) => `lawatan pada ${t}`, docs: (n) => `${n} dokumen belum diterima`,
      send: 'HANTAR', opened: 'DIBUKA', wa: 'Buka di WhatsApp', askDocs: 'Minta dokumen',
      noPhone: 'Tiada nombor telefon untuk lead ini.', openLead: 'Buka lead', more: (n) => `Lihat ${n} lagi`,
    },
    loan: { docs: 'Dokumen', of: (a, b) => `${a} daripada ${b} diterima`, needed: 'Belum diterima', status: { Submitted: 'Menunggu', Pending: 'Menunggu', Approved: 'Lulus', Declined: 'Ditolak' } },
    live: {
      today: 'Live hari ini', yesterday: 'Live semalam', older: 'Live lepas', sub: 'Paling lama di skrin',
      stats: (m, v, c) => [`${m} minit`, v ? `${v} tekan varian` : '', c ? `${c} tekan warna` : ''].filter(Boolean).join(' \u00b7 '),
      ask: 'Ada sesiapa bertanya semasa Live?', askSub: 'Simpan sebagai lead sebelum terlupa', add: 'TAMBAH',
    },
    poster: { title: 'Siarkan satu hari ini?', use: 'Guna poster ini', pause: 'Jeda poster', play: 'Mainkan poster' },
    noCars: { title: 'Mula dengan kereta pertama', body: 'Pembeli, tempahan dan kereta yang senyap akan muncul di sini selepas kereta pertama disenaraikan. Satu gambar sudah cukup untuk simpan draf.', cta: 'Tambah kereta' },
    silent: {
      name: (c) => `${modelName(c)} senyap`,
      why: (s) => (s?.capped ? 'Tiada view lebih 7 hari' : `Tiada view dalam ${s?.days || 2} hari`),
      note: 'Kongsi di status, atau buat poster baru.',
      tag: 'KONGSI', share: 'Kongsi semula', poster: 'Buat poster', keep: 'Biarkan', snooze: 'Tunda 3 hari',
      plus: (n) => (n > 1 ? `${n - 1} kereta lagi pun senyap.` : ''),
    },
    done: {
      keep: (l) => `Dibiarkan. ${l}, senyap 14 hari`, snooze: (l) => `Ditunda. ${l}, kembali 3 hari`,
      confirmed: (l) => `Disahkan. ${l}`, undo: 'Batal',
    },
    peek: {
      booking: (c) => `${c.name || 'Seorang pembeli'} nak tengok ${c.car ? modelName(c.car) : 'kereta'}. Sahkan?`,
      enquiry: 'Ada pembeli tunggu balasan.',
      chat: 'Pembeli dah mesej, tengah tunggu.',
      question: 'Ada pembeli tanya soalan pasal kereta.',
      silent: (c) => `${modelName(c.car)} takde view ${c.step?.capped ? 'lebih 7 hari' : `${c.step?.days || 2} hari`}. Kongsi semula?`,
      leads: (n) => `${n} pembeli tunggu dihubungi semula.`,
      extra: (n) => `+${n} lagi`, open: 'Buka', dismiss: 'Tutup',
    },
    toast: { confirmed: 'Booking disahkan' },
  },
};

export const copyFor = (lang) => (String(lang || '').startsWith('ms') ? COPY.ms : COPY.en);
export { carName };
