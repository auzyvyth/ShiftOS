// WA-APP (2027-01-02): in the installed app on a phone, a WhatsApp link goes straight
// into WhatsApp. A web link (wa.me) opens there as Chrome's in-app browser, lands on
// api.whatsapp.com, and its "Open app" button can end on whatsapp.com/download.
// Everywhere else (a browser tab, a computer) links behave as before.
//
// Plain links and window.open are handled for the whole app by components/StayInApp.jsx.
// Only code that would set window.location to a WhatsApp link, or that reserves a blank
// tab before an await, has to call these.
//
// Reads: /api/wa?...&format=json (api/wa.js) for a seller whose number is not in the page.

import { isStandalone } from './installPrompt';
import { appWaUrl, isSellerWaRoute } from './whatsappLink';

export function opensWhatsAppDirectly() {
  return typeof navigator !== 'undefined'
    && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    && isStandalone();
}

export const isWhatsAppLink = (raw) =>
  !!appWaUrl(raw, window.location.href) || isSellerWaRoute(raw, window.location.href);

// A phone only lets a page open another app shortly after a tap. Past that, the
// web link still works, so use it instead of doing nothing.
const tapStillCounts = () => navigator.userActivation?.isActive !== false;

const go = (url) => { window.location.href = url; };

export async function openWhatsApp(raw) {
  if (!opensWhatsAppDirectly()) { go(raw); return; }
  let web = raw;
  if (isSellerWaRoute(raw, window.location.href)) {
    try {
      const res = await fetch(`${raw}&format=json`, { cache: 'no-store' });
      web = res.ok ? (await res.json()).url : null;
    } catch { web = null; }
    // No number, rate limit or no signal: the route's own page explains it.
    if (!web) { go(raw); return; }
  }
  const app = appWaUrl(web, window.location.href);
  go(app && tapStillCounts() ? app : web);
}
