// Comment-to-DM for seller car posts (COMMENT-DM, 2026-12-23): the words and the rules.
// ONE pure file (only imports postCaption.js), so the edge function and `npm run test:commentdm`
// share it.
//
// What it does: a buyer comments HARGA, LOAN, MINAT or INFO on a seller's Facebook or Instagram
// car post made by Drevo; Zernio sends them a DM with the car's link, then replies under the
// comment. This file builds what Zernio is told to send.
//
// Connects to:
//   - zernio-seller/comments.ts builds each automation with automationPayload() (after a post),
//     and pauses / resumes it later (sweep).
//   - zernio-seller/index.ts uses connectScopes(), context.ts uses dmReady().
//   - carLink() in postCaption.js: the same link the post carries, plus c=dm (a share tag,
//     src/utils/refTracking.js), so visits from the DM can be told apart.
// Never a phone number (CDP-3).
import { carLink, carTitle, validateText } from './postCaption.js';

export const KEYWORDS = ['harga', 'loan', 'minat', 'info'];
export const DM_PLATFORMS = ['facebook', 'instagram'];
export const DM_MAX = 640; // Zernio's limit for a DM that carries a button

const COPY = {
  ms: {
    dm: (car) => `Salam, terima kasih atas minat terhadap ${car} ini. Gambar penuh, harga dan kalkulator loan ada di pautan ini.`,
    dmNoPrice: (car) => `Salam, terima kasih atas minat terhadap ${car} ini. Gambar penuh dan butiran kereta ada di pautan ini.`,
    button: 'Lihat kereta',
    reply: 'Sudah dihantar ke DM, sila semak peti mesej.',
  },
  en: {
    dm: (car) => `Hi, thanks for your interest in this ${car}. Full photos, the price and the loan calculator are at this link.`,
    dmNoPrice: (car) => `Hi, thanks for your interest in this ${car}. Full photos and the car's details are at this link.`,
    button: 'View car',
    reply: 'Sent to your DM, please check your inbox.',
  },
};

// How our own automatic DM and public reply begin, so Inbox to Leads (socialInbox.js) never
// mistakes them for the seller answering by hand.
export const AUTO_TEXT_STARTS = [
  'Salam, terima kasih atas minat terhadap', 'Hi, thanks for your interest in this',
  COPY.ms.reply, COPY.en.reply,
];

export function dmLink(siteUrl, car, sellerSlug, platform) {
  return `${carLink(siteUrl, car, sellerSlug, platform)}&c=dm`;
}

// The body of POST /v1/comment-automations, or null when the words would carry a phone number.
// `car` = { slug, year, brand, model, selling_price, hide_price }.
export function automationPayload({ siteUrl, car, sellerSlug, platform, profileId, accountId, postId, lang = 'ms' }) {
  const t = COPY[lang === 'en' ? 'en' : 'ms'];
  const name = carTitle(car, { variant: false }) || 'kereta';
  // A car with a hidden price must not promise the price.
  const priced = !car.hide_price && Number(car.selling_price) > 0;
  const dmMessage = (priced ? t.dm : t.dmNoPrice)(name).slice(0, DM_MAX);
  if (validateText('facebook', dmMessage).errors.includes('phone_number')) return null;
  return {
    profileId,
    accountId,
    name: `Drevo ${platform} ${car.slug}`.slice(0, 100),
    trigger: 'comment',
    postId,
    keywords: KEYWORDS,
    matchMode: 'word',
    typoTolerance: true,
    dmMessage,
    buttons: [{ type: 'url', title: t.button, url: dmLink(siteUrl, car, sellerSlug, platform) }],
    commentReply: t.reply,
    publicReplyPolicy: 'after_dm', // only say "sent" once the DM really went
    linkTracking: false,           // the buyer sees the drevo.my address, not a redirect
    isActive: true,
  };
}

// What a sign-in asks for. Posting alone cannot read a comment, send a message or read a post's
// views and likes (POST-STATS needs "analytics"). TikTok has no comment DM.
export function connectScopes(platform) {
  return DM_PLATFORMS.includes(platform) ? 'posting,analytics,comments,messaging' : 'posting,analytics';
}

// Did this connected account grant comments AND messages? true / false, or null when Zernio
// does not say. Accepts area names ("messaging") and Meta scope names ("pages_messaging").
export function dmReady(account) {
  const p = account?.permissions;
  if (!Array.isArray(p) || !p.length) return null;
  const all = p.map((x) => String(x).toLowerCase());
  return all.some((x) => x.includes('messag')) && all.some((x) => x.includes('comment') || x.includes('manage_engagement'));
}
