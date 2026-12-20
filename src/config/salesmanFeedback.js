// Real feedback screenshots for /for-salesmen (owner, 2026-12-16), shown by
// FeedbackShots (src/components/salesmanLanding/Scenarios.jsx). The section is
// hidden while this list is empty.
//
// Before a screenshot goes in:
//  - Blur or crop every BUYER's name, phone number, IC and plate. Never commit an
//    unredacted copy: this repo is public, so its history is too.
//  - A seller's own name or face shows only if the owner says that seller agreed.
//  - It must be a real message from a real seller. Written examples belong in
//    copy.short.scenarios, which is labelled as a scenario on the page.
// Files go in public/for-salesmen/feedback/ as .webp or .jpg, about 720px wide.
//
// Shape: { src: "/for-salesmen/feedback/<file>.webp", width: 720, height: 1280,
//          alt: { ms: "...", en: "..." }, page: "<seller slug>" }
// page (optional) = the seller's own Drevo page, linked under the shot. Only when
// the owner says so for that seller.
export const FEEDBACK_SHOTS = [
  // A Proton SA on Live presentation, 1 Dec 2026 (owner sent it 2026-12-16). Cropped to
  // the reply; the name in the quoted question is pixelated and the chat header left out.
  // The owner asked (2026-12-16) for the SA's own page to be linked under it.
  {
    src: "/for-salesmen/feedback/sa-live-feedback-1.webp",
    width: 720,
    height: 399,
    alt: {
      ms: "Mesej WhatsApp daripada seorang SA: Live jadi lebih senang, presentation lebih proper dan customer senang faham.",
      en: "WhatsApp message from an SA: Live is easier, the presentation is more proper and customers understand easily.",
    },
    page: "drivenbyyazeed",
  },
];
