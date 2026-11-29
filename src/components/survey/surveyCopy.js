// Every word the seller sees in the survey pop-up, in both languages (a new line goes in BOTH).
// The QUESTIONS are the owner's own words (console), this file is only the frame around them.
const COPY = {
  en: {
    lead: 'A few quick questions from the Drevo team. Skip any you like.',
    sendAs: 'Send as',
    named: 'My name', anon: 'Anonymous',
    namedNote: 'Drevo will see your name and your plan with your answers.',
    anonNote: 'Drevo will see your plan (Lite or Premium) but not who you are.',
    yes: 'Yes', no: 'No',
    placeholder: 'Type here',
    send: 'Send', sending: 'Sending...',
    later: 'Not now', never: 'Do not ask me about this again',
    needOne: 'Answer at least one question to send.',
    error: 'Could not send. Please try again.',
    thanksBold: 'Thank you.', thanks: 'We read every answer.',
    star: (n) => `${n} star${n === 1 ? '' : 's'}`,
  },
  ms: {
    lead: 'Beberapa soalan ringkas daripada pasukan Drevo. Langkau yang anda mahu.',
    sendAs: 'Hantar sebagai',
    named: 'Nama saya', anon: 'Tanpa nama',
    namedNote: 'Drevo akan nampak nama dan pelan anda bersama jawapan.',
    anonNote: 'Drevo akan nampak pelan anda (Lite atau Premium) tetapi tidak siapa anda.',
    yes: 'Ya', no: 'Tidak',
    placeholder: 'Taip di sini',
    send: 'Hantar', sending: 'Menghantar...',
    later: 'Bukan sekarang', never: 'Jangan tanya saya tentang ini lagi',
    needOne: 'Jawab sekurang-kurangnya satu soalan untuk hantar.',
    error: 'Tidak dapat hantar. Sila cuba lagi.',
    thanksBold: 'Terima kasih.', thanks: 'Kami baca setiap jawapan.',
    star: (n) => `${n} bintang`,
  },
};
export const surveyCopy = (lang) => COPY[lang] || COPY.en;
