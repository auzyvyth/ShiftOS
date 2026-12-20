// Every word the Assistant feed says (ASSIST-1), in both languages. A new line goes here in
// BOTH, never inline in the screen. Plain and short; only counts we hold, no invented numbers.
const carName = (c) => [c?.year, c?.brand, c?.model].filter(Boolean).join(' ') || 'the car';
const modelName = (c) => c?.model || carName(c);

export const COPY = {
  en: {
    title: 'Assistant', sub: 'Only you see this', open: 'Assistant', close: 'Close', today: 'Today', yesterday: 'Yesterday', locale: 'en-MY',
    sec: { needs: 'Needs you', worth: 'Worth a look', done: 'Done', doneSub: 'This week' },
    more: (n) => `${n} more in your notifications`,
    empty: { title: 'You are all caught up', body: 'When a buyer writes, a booking needs you, or a car goes quiet, it shows up here.' },
    // No car yet: nothing can be 'caught up' (first-login audit, 2026-12-18).
    noCars: { title: 'Start with your first car', body: 'Buyers, bookings and quiet cars show up here once a car is listed. One photo is enough to save a draft.', cta: 'Add a car' },
    kind: { booking: 'New booking', enquiry: 'New enquiry', chat: 'New message', question: 'New question', silent: 'Silent car', brief: 'Morning brief' },
    booking: {
      line: (c) => `${c.name || 'A buyer'} wants to view ${c.car ? `the ${carName(c.car)}` : 'a car'}.`,
      sub: (when) => `${when}. Waiting for you to confirm.`,
      confirm: 'Confirm', reschedule: 'Reschedule', whatsapp: 'WhatsApp',
      wa: (c, when) => `Hi ${c.name || ''}, thanks for booking to view ${c.car ? `the ${carName(c.car)}` : 'the car'} on ${when}. See you then.`.replace('Hi ,', 'Hi,'),
    },
    enquiry: { open: 'Open enquiry', sub: 'No reply yet.' },
    chat: { open: 'Open chat', sub: 'Waiting for your reply.' },
    question: { open: 'Answer', sub: 'Buyers see your answer on the car page.' },
    silent: {
      line: (c, s) => `Your ${modelName(c)} has had no views ${s.capped ? 'in over 7 days' : `in ${s.days} day${s.days === 1 ? '' : 's'}`}.`,
      meta: (c) => (c.created_at ? `Listed ${Math.max(0, Math.floor((Date.now() - new Date(c.created_at)) / 86400000))} days ago` : ''),
      share: 'Share it again', poster: 'Make a poster', keep: 'Keep it', snooze: 'Snooze 3 days', more: 'More',
      plus: (n) => (n > 1 ? `${n - 1} more car${n - 1 === 1 ? ' is' : 's are'} quiet too.` : ''),
    },
    brief: {
      line: 'Your day.',
      rows: { viewings: 'Viewings today', leads: 'Leads to chase', silent: 'Cars with no views' },
      open: 'Open This week',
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
    title: 'Pembantu', sub: 'Hanya untuk mata sendiri', open: 'Pembantu', close: 'Tutup', today: 'Hari ini', yesterday: 'Semalam', locale: 'ms-MY',
    sec: { needs: 'Perlu tindakan', worth: 'Patut tengok', done: 'Siap', doneSub: 'Minggu ini' },
    more: (n) => `${n} lagi di notifikasi`,
    empty: { title: 'Semua sudah selesai', body: 'Bila pembeli mesej, ada booking nak disahkan, atau kereta jadi senyap, ia muncul di sini.' },
    noCars: { title: 'Mula dengan kereta pertama', body: 'Pembeli, tempahan dan kereta yang senyap akan muncul di sini selepas kereta pertama disenaraikan. Satu gambar sudah cukup untuk simpan draf.', cta: 'Tambah kereta' },
    kind: { booking: 'Booking baru', enquiry: 'Pertanyaan baru', chat: 'Mesej baru', question: 'Soalan baru', silent: 'Kereta senyap', brief: 'Ringkasan pagi' },
    booking: {
      line: (c) => `${c.name || 'Seorang pembeli'} nak tengok ${c.car ? carName(c.car) : 'sebuah kereta'}.`,
      sub: (when) => `${when}. Tunggu disahkan.`,
      confirm: 'Sahkan', reschedule: 'Tukar masa', whatsapp: 'WhatsApp',
      wa: (c, when) => `Hi ${c.name || ''}, terima kasih sebab booking untuk tengok ${c.car ? carName(c.car) : 'kereta'} pada ${when}. Jumpa nanti.`.replace('Hi ,', 'Hi,'),
    },
    enquiry: { open: 'Buka pertanyaan', sub: 'Belum dibalas.' },
    chat: { open: 'Buka chat', sub: 'Tunggu balasan.' },
    question: { open: 'Jawab', sub: 'Pembeli nampak jawapan di page kereta.' },
    silent: {
      line: (c, s) => `${modelName(c)} tiada view ${s.capped ? 'lebih 7 hari' : `dalam ${s.days} hari`}.`,
      meta: (c) => (c.created_at ? `Disenaraikan ${Math.max(0, Math.floor((Date.now() - new Date(c.created_at)) / 86400000))} hari lepas` : ''),
      share: 'Kongsi semula', poster: 'Buat poster', keep: 'Biarkan', snooze: 'Tunda 3 hari', more: 'Lagi',
      plus: (n) => (n > 1 ? `${n - 1} kereta lagi pun senyap.` : ''),
    },
    brief: {
      line: 'Hari ni.',
      rows: { viewings: 'Viewing hari ini', leads: 'Lead nak di-follow up', silent: 'Kereta tiada view' },
      open: 'Buka Minggu ini',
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
