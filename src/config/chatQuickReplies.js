// CHAT-QUICK: the seller's quick reply buttons, shown above the message box in every
// chat (src/components/chat/QuickReplies.jsx, mounted in ChatThread.jsx, seller side only).
//
// TO EDIT: change the text below, add a line, or delete one. Keep 3 or 4 so the row
// stays short. Each line needs `ms` (shown in Malay) and `en` (shown in English).
// Tapping a button only puts the text into the message box. The seller still
// presses Send, so they can change it first.
//
// Copy rule (owner, 16 Dec): professional Malay, no casual short forms (kat, dah,
// tak, nak), no English except words used as is in Malaysia (loan, DSR, trade-in).
//
// `findMeOnly: true` shows a line only in Find me chats; `listingOnly: true` only in
// car enquiry chats. Without either, the line shows in both.
export const CHAT_QUICK_REPLIES = [
  { id: 'available', listingOnly: true, ms: 'Kereta ini masih ada.', en: 'This car is still available.' },
  { id: 'haveCar', findMeOnly: true, ms: 'Saya ada kereta yang sesuai dengan permintaan anda.', en: 'I have a car that fits your request.' },
  { id: 'viewing', ms: 'Bila boleh datang melihat kereta?', en: 'When can you come to see the car?' },
  { id: 'quote', ms: 'Boleh saya hantar sebut harga?', en: 'May I send you a quote?' },
  { id: 'loanCheck', ms: 'Adakah anda mahu membuat semakan loan dahulu?', en: 'Would you like to do a loan check first?' },
];
