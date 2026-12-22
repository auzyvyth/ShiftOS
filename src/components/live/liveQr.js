// liveQr.js: the plain rules of the Live QR (LIVE-QR, owner 2026-12-22). No React, so the
// node tests read it (tests/liveQr.test.mjs).
//
// What it is: a QR code on the Live presenter's Cars card (LivePresenter.jsx, drawn by
// LiveQr.jsx) that opens the seller's own mini page, /s/<slug>?src=live.
//
// How the visit is counted (no new table, no new event):
//   ?src=live -> captureRef() (src/utils/refTracking.js) keeps it for 24h -> trackEvent stamps
//   metadata.channel = 'live' on every event of that visit -> the seller's dashboard
//   "Traffic by platform" (DB get_salesman_minipage_stats, groups by metadata->>'channel')
//   shows it as "Live QR" (CHANNEL_META.live, src/utils/detectChannel.js). Lite and Premium.
//   The console's per-seller report (DB platform_traffic_by_seller) puts 'live' in the
//   "shared" group once migration 20261227c_live_qr_channel.sql has run; before that it
//   shows under "unknown".
//
// TikTok risk: TikTok's LIVE rules discourage QR codes on screen (CLAUDE.md LIVE-1), so the
// QR is OFF when a Live starts and the seller switches it on per Live, like the contact box.
// The owner may make it on by default: that is this one line.
import { SITE_URL } from '../../config/site.js';

export const LIVE_QR_DEFAULT_ON = false;

// The channel key the QR's link carries. Changing it splits the seller's counts in two.
export const LIVE_QR_CHANNEL = 'live';

// How long the "scan me" scanner pop-up moves before it settles still (ms). LiveQr.jsx
// uses the same number in its CSS animation lengths.
export const LIVE_QR_SETTLE_MS = 4000;

// The link inside the QR: the seller's own page, tagged so the visit counts as "Live QR".
export function liveQrUrl(slug) {
  const s = String(slug || '').trim();
  if (!s) return null;
  return `${SITE_URL}/s/${encodeURIComponent(s)}?src=${LIVE_QR_CHANNEL}`;
}
