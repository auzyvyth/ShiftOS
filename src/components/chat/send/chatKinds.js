// CHAT-SEND (Build 3 of the chat sales tools, owner 2026-12-20): the cards each side can send from the + sheet.
//
// How the pieces connect
//   ChatThread.jsx  the + button in the composer opens ChatSendSheet; a message with a `kind` other than 'text'
//                   is drawn by ChatCard instead of a text bubble.
//   ChatSendSheet   the list of what this side can send (SELLER_ITEMS / BUYER_ITEMS below) and the small form for
//                   each one (sellerForms.jsx, buyerForms.jsx). A form ends by calling onSend({ kind, payload, body }).
//   useChat.js      send(body, { kind, payload }) inserts the row; chatKindsReady() says whether the database has the
//                   kind / payload columns yet (migration 20261222c_chat_send_kinds.sql).
//   ChatCards.jsx   one card per kind, the same on both sides, with the side's own buttons.
//   database        chat_message_kind_ok() decides who may send which kind and checks the payload's shape again, so
//                   these rules are a convenience here, not the guard.
//
// `body` is always a short plain Malay line (cardSummary below): the inbox preview, the push, the unread email and the
// lead note read `body`, so they need no change for cards.
//
// Words: i18n key `chatSend.*` (ms and en). Formal Malay, no short forms (docs/VOICE.md).
// Look (owner, 2026-12-20): white fills, colour only on borders, no tints, no pill shapes (radius 12 or less).

export const KINDS = ['loan_check', 'quote', 'brand_deal', 'trade_in', 'quote_request', 'request_update', 'viewing', 'viewing_reply', 'card_reply'];
export const SELLER_KINDS = ['loan_check', 'quote', 'brand_deal'];
export const BUYER_KINDS = ['trade_in', 'quote_request', 'request_update'];
export const BOTH_KINDS = ['viewing', 'viewing_reply', 'card_reply'];

export const isCard = (m) => !!m && !!m.kind && m.kind !== 'text' && KINDS.includes(m.kind) && !!m.payload;

// The + sheet's rows, in order. `id` is the form to open (or 'car' for the existing car picker).
// PHOTOS (Build 2): Kamera and Galeri sit ABOVE these rows as two buttons, passed to ChatSendSheet as `photoSlot`.
// Nothing here needs to change for them.
export const SELLER_ITEMS = ['loan_check', 'quote', 'car', 'brand_deal'];
export const BUYER_ITEMS = ['trade_in', 'viewing', 'quote_request', 'request_update'];

// Colours (owner's rules): white fills, colour on borders and words only.
export const C = {
  ink: 'var(--sp-card,#111318)', sub: '#5b6270', muted: 'var(--sp-muted,#6b7280)', line: '#e4e4e7', white: '#ffffff',
  red: 'var(--sp-accent,#dc2626)', redDark: '#b91c1c', green: '#047857', amber: '#b45309', poster: '#7f1d1d',
  radius: 12, font: 'Inter, system-ui, sans-serif',
};

export const rm = (n) => (Number(n) > 0 ? `RM${Math.round(Number(n)).toLocaleString('en-MY')}` : 'RM0');

// Strips anything that looks like a phone or IC number from free text (the database refuses a card that holds one;
// this keeps the buyer from losing what they typed). Same rule as chat_message_kind_ok.
export const cleanText = (s, max = 120) => String(s || '').replace(/[0-9][0-9 -]{8,}[0-9]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

// Malay date and time for a viewing card: "Sabtu, 27 Dis · 11:00 pagi". Always Malaysia time.
const DAYS_MS = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_MS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function viewingLabel(iso, lang = 'ms') {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  // Malaysia is UTC+8 all year.
  const my = new Date(d.getTime() + 8 * 3600 * 1000);
  const ms = !String(lang).startsWith('en');
  const h = my.getUTCHours();
  const min = String(my.getUTCMinutes()).padStart(2, '0');
  const h12 = ((h + 11) % 12) + 1;
  const part = ms ? (h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam') : (h < 12 ? 'am' : 'pm');
  const day = (ms ? DAYS_MS : DAYS_EN)[my.getUTCDay()];
  const mon = (ms ? MONTHS_MS : MONTHS_EN)[my.getUTCMonth()];
  return `${day}, ${my.getUTCDate()} ${mon} · ${h12}:${min} ${part}`;
}

// "27 Dis" from "2026-12-27".
export function shortDate(ymd, lang = 'ms') {
  const d = new Date(`${String(ymd).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCDate()} ${(String(lang).startsWith('en') ? MONTHS_EN : MONTHS_MS)[d.getUTCMonth()]}`;
}

// A date + time typed in Malaysia time ("2026-12-27", "11:00") as an ISO string.
export const myTimeToIso = (date, time) => (date && time ? new Date(`${date}T${time}:00+08:00`).toISOString() : null);

// The one line saved in `body` for each card. Malay, because buyers and sellers here read Malay first.
export function cardSummary(kind, p = {}) {
  switch (kind) {
    case 'loan_check': return 'Semakan loan';
    case 'quote': return `Sebut harga${p.car ? `: ${p.car}` : ''}`;
    case 'brand_deal': return `Tawaran jenama: ${[p.brand, p.model].filter(Boolean).join(' ')}`;
    case 'trade_in': return `Kereta trade-in: ${[p.year, p.model].filter(Boolean).join(' ')}`;
    case 'quote_request': return 'Minta sebut harga';
    case 'request_update': return 'Kemas kini permintaan';
    case 'viewing': return `${p.purpose === 'inspection' ? 'Cadangan masa pemeriksaan trade-in' : 'Cadangan masa melihat kereta'}: ${viewingLabel(p.at, 'ms')}`;
    case 'viewing_reply': return p.answer === 'accept' ? 'Masa melihat kereta diterima' : 'Meminta masa lain untuk melihat kereta';
    case 'card_reply': return replySummary(p);
    default: return '';
  }
}

// The buyer's payment choice: the buyer's latest "Kemas kini permintaan" card, else the Find me answer from Build 1's
// pinned request (useChatPin's pay_method, passed in by ChatThread). Decides whether "Semakan loan" is marked Disyorkan.
export function buyerPayMethod(messages, fromPost = null) {
  for (let i = (messages || []).length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m.sender_role === 'buyer' && m.kind === 'request_update' && m.payload?.pay) return m.payload.pay;
  }
  return fromPost || null;
}

// LOAN-OTR: the buyer's OTR budget, newest first: their latest "Kemas kini permintaan" card, else the Find me answer
// (useChatPin's max_budget, passed in). Prefills the price on the seller's loan check.
export function buyerBudget(messages, fromPost = null) {
  for (let i = (messages || []).length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m.sender_role === 'buyer' && m.kind === 'request_update' && Number(m.payload?.budget) > 0) return Number(m.payload.budget);
  }
  return Number(fromPost) > 0 ? Number(fromPost) : null;
}

// Which viewing cards have been answered, so their buttons go away: { [viewingMessageId]: 'accept' | 'other' }.
export function viewingAnswers(messages) {
  const out = {};
  for (const m of messages || []) if (m.kind === 'viewing_reply' && m.payload?.to) out[m.payload.to] = m.payload.answer;
  return out;
}

// ---- CHAT-FLOWS (owner 2026-12-21, "make each widget ... like a flow") -------------------------------------------
// A 'card_reply' answers one card (or car) that the other side sent: payload { to: <message id>, act, ...figures }.
// Which side may use which act, and on what, is checked again by chat_message_kind_ok (migration 20261223c):
//   buyer:  quote_accept, quote_counter {price}, book (after quote_accept), deal_interest {model}, want_loan {car}, trade_ok
//   seller: deposit_ok (on book), trade_range {min, max} (on trade_in), docs {items} (on loan_check)
// Each act also lands on the CRM lead (chat_card_to_crm): accept / counter -> negotiating, deposit_ok -> deposit_taken.
export const REPLY_ACTS = ['quote_accept', 'quote_counter', 'book', 'deposit_ok', 'deal_interest', 'want_loan', 'trade_range', 'trade_ok', 'docs'];
export const DOC_ITEMS = ['ic', 'licence', 'payslip', 'bank_statement', 'epf', 'business'];

export function replySummary(p = {}) {
  switch (p.act) {
    case 'quote_accept': return 'Sebut harga diterima';
    case 'quote_counter': return `Tawaran pembeli: ${rm(p.price)}`;
    case 'book': return 'Pembeli mahu menempah kereta';
    case 'deposit_ok': return 'Deposit disahkan oleh penjual';
    case 'deal_interest': return `Berminat dengan tawaran${p.model ? `: ${p.model}` : ''}`;
    case 'want_loan': return `Minta semakan loan${p.car ? `: ${p.car}` : ''}`;
    case 'trade_range': return `Anggaran trade-in: ${rm(p.min)} hingga ${rm(p.max)}`;
    case 'trade_ok': return 'Setuju dengan anggaran trade-in';
    case 'docs': return 'Dokumen untuk loan';
    default: return '';
  }
}

// The answers in a thread, by "<card id>:<act>", so a card can show what happened to it and drop its buttons.
export function replyIndex(messages) {
  const out = new Map();
  for (const m of messages || []) if (m.kind === 'card_reply' && m.payload?.to) out.set(`${m.payload.to}:${m.payload.act}`, m);
  return out;
}

// Did `role` send a message of `kind` after `msg`? (A quote request is answered once a quote follows it, and so on.)
export function sentAfter(messages, msg, kind, role) {
  const at = Date.parse(msg?.created_at || 0) || 0;
  return (messages || []).some((m) => m.kind === kind && m.sender_role === role && (Date.parse(m.created_at || 0) || 0) > at);
}

// The newest loan check and quote in the thread: { loan_check: id, quote: id }. Older ones are drawn as replaced.
export function latestCards(messages) {
  const out = {};
  for (const m of messages || []) if (m.kind === 'loan_check' || m.kind === 'quote') out[m.kind] = m.id;
  return out;
}
