// The concierge's ready WhatsApp messages, in Malay (owner, 2027-01-01: "drafts should be in Malay").
// Pure: no React, no network. Tested by `npm run test:assistant`.
//
// Professional Malay: no short forms (nak, tak, dah, kat), no English beyond words Malaysians use
// as they are, no "anda" / "awak" (docs/VOICE.md). NOTHING here invents a price, rate, discount or
// approval. A draft only opens WhatsApp; the seller reads it and presses send.
//
// Where it connects: Concierge.jsx shows the text and opens wa.me with it. The row kinds come from
// buildThisWeek (src/utils/thisWeek.js) plus 'viewing' and 'docs' (assistantRules.js).
// buildThisWeek itself takes its messages from here too, so the dashboard's "This week" card and
// Seller Pro's week list say the same thing: followDraft for a buyer, careDraft for a past buyer.

const TZ = 'Asia/Kuala_Lumpur';

const firstName = (full) => String(full || '').trim().split(/\s+/)[0] || '';
export const hi = (name) => (firstName(name) ? `Hi ${firstName(name)}` : 'Hi');
export const plainCar = (car) => [car?.brand, car?.model].filter(Boolean).join(' ');
const theCar = (car) => plainCar(car) || 'kereta tersebut';

// "pukul 3:00 petang"
export function malayTime(ts) {
  const parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TZ }).formatToParts(new Date(ts));
  const h = Number(parts.find((p) => p.type === 'hour')?.value);
  const m = parts.find((p) => p.type === 'minute')?.value || '00';
  const part = h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam';
  return `pukul ${h % 12 || 12}:${m} ${part}`;
}

const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
export function malayWhen(ts, now = new Date()) {
  if (dayKey(ts) === dayKey(now)) return `${malayTime(ts)} hari ini`;
  const d = new Date(ts).toLocaleDateString('ms-MY', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
  return `${d}, ${malayTime(ts)}`;
}

// "a, b dan c"
export const joinMalay = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} dan ${list[list.length - 1]}`);

// A booking still waiting for the seller's yes: never says it is confirmed.
export const bookingAsk = ({ name, car, when }, now = new Date()) =>
  `${hi(name)}, tempahan untuk melihat ${theCar(car)} pada ${malayWhen(when, now)} sudah saya terima. Adakah masa itu masih sesuai?`;

export const bookingConfirmed = ({ name, car, when }, now = new Date()) =>
  `${hi(name)}, tempahan untuk melihat ${theCar(car)} pada ${malayWhen(when, now)} sudah disahkan. Jumpa nanti.`;

// kind: a buildThisWeek kind, 'viewing' or 'docs'. docs = Malay document names still missing.
export function followDraft(kind, { name, car, when, docs = [], seller, own } = {}, now = new Date()) {
  const h = hi(name);
  const me = firstName(seller);
  const c = theCar(car);
  const has = !!plainCar(car); // a lead with no car on it never gets "kereta tersebut"
  const about = has ? ` tentang ${c}` : '';
  // Documents still missing beat the general wording for a loan follow-up.
  const askDocs = docs.length
    ? `${h}, untuk meneruskan permohonan pinjaman ${c}, boleh hantar ${joinMalay(docs)}?`
    : null;
  switch (kind) {
    case 'viewing': return bookingConfirmed({ name, car, when }, now);
    case 'docs': return askDocs || `${h}, saya ingin bertanya tentang permohonan pinjaman ${c}.`;
    case 'never_replied': return `${h},${me ? ` saya ${me}.` : ''} Terima kasih kerana bertanya${about}. Maaf lambat dibalas. Masih berminat?`;
    case 'follow_up': return `${h}, seperti yang dijanjikan, saya hubungi semula${has ? ` tentang ${c}` : ''}. Masih berminat?`;
    case 'car_sold': return `${h}, maaf, ${c} sudah terjual. Jika masih mencari, ada kereta lain yang mungkin sesuai. Mahu saya hantar beberapa pilihan?`;
    case 'loan_done': return `${h}, terima kasih kerana melengkapkan semakan pinjaman. Keputusannya sudah saya terima. Bila masa yang sesuai untuk saya telefon dan terangkan langkah seterusnya?`;
    case 'loan_stopped': return `${h}, sekadar peringatan untuk melengkapkan semakan pinjaman yang saya hantar. Lebih kurang seminit sahaja. Jika ada soalan yang kurang jelas, boleh beritahu saya.`;
    case 'loan_ready_idle': return `${h}, semakan pinjaman sudah sedia. Mahu kita mulakan permohonan ke bank? Saya akan hantar senarai dokumen.`;
    // The seller's own reminder text wins; they wrote or approved it.
    case 'reminder': return own || `${h}, saya ingin bertanya tentang ${c}. Masih berminat?`;
    default: return `${h}, saya ingin bertanya khabar${about}. Masih dalam pertimbangan, atau ada apa-apa yang berubah?`;
  }
}

const malayDate = (d) => new Date(d).toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });

// Past buyers (the Sold tab). kind: 'road_tax' | 'insurance' | 'service_due' | 'package_unused' | 'trade_up'.
// `pack` is the seller's own package name; `gone` means the date has passed.
export function careDraft(kind, { name, car, plate, seller, pack, count, date, gone } = {}) {
  const me = firstName(seller);
  const open = `${hi(name)},${me ? ` saya ${me}.` : ''}`;
  const c = plainCar(car) ? `${plainCar(car)}${plate ? ` (${plate})` : ''}` : 'kereta';
  switch (kind) {
    case 'road_tax':
    case 'insurance': {
      const what = kind === 'road_tax' ? 'Cukai jalan' : 'Insurans';
      return `${open} ${what} ${c} ${gone ? 'sudah tamat' : 'akan tamat'} pada ${malayDate(date)}. Mahu saya bantu uruskan pembaharuan?`;
    }
    case 'service_due':
      return `${open} ${c} sudah tiba masa untuk lawatan ${pack}${date ? ` sekitar ${malayDate(date)}` : ''}. Mahu saya tempahkan slot?`;
    case 'package_unused':
      return `${open} Masih ada ${count} lawatan dalam pakej ${pack}, ${gone ? 'yang sudah tamat pada' : 'sah sehingga'} ${malayDate(date)}. Mahu tempah slot untuk ${c}?`;
    default:
      return `${open} Sudah agak lama menggunakan ${c}. Jika ada rancangan untuk tukar kereta, saya boleh lihat kereta itu dan terangkan pilihan yang ada. Tiada sebarang komitmen.`;
  }
}
