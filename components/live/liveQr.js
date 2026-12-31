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
// TikTok risk: TikTok's LIVE rules discourage QR codes on screen (CLAUDE.md LIVE-1). The owner
// chose it ON when a Live starts anyway (2026-12-22: "Keep it on"); the seller can still switch it
// off for one Live with the top-bar QR button. Back to off by default = this one line.
import { SITE_URL } from '../../config/site.js';
export const LIVE_QR_DEFAULT_ON = true;
// The channel key the QR's link carries. Changing it splits the seller's counts in two.
export const LIVE_QR_CHANNEL = 'live';
// How long the "scan me" scanner pop-up moves before it settles still (ms). LiveQr.jsx
// uses the same number in its CSS animation lengths.
export const LIVE_QR_SETTLE_MS = 4000;
// The pop-up plays again every 2 minutes while the QR is on (owner, 2026-12-22: "make the
// animation start every 2 minutes"), and also when the seller moves to another car.
export const LIVE_QR_REPLAY_MS = 2 * 60 * 1000;
// The words under the QR ask for a scan "for offer and rebate details" (owner, 2026-12-24: "scan me"
// was a weak call to action) only when there is one; otherwise they stay "scan me", so the QR never
// promises an offer the seller does not have.
//   pageOffers: the seller's page, where the QR lands, is showing a running offer (page_site.promos).
//   rebates:    the rebates typed into Live on this phone ("<listing>" or "<listing>:<variant>" -> RM).
//   offer:      the seller's typed free extras ('' on a Lite presenter).
export function liveQrHasOffer({ pageOffers = false, rebates = {}, offer = '', gifts = [] } = {}) {
    return !!pageOffers || !!gifts?.length || !!String(offer || '').trim() || Object.values(rebates || {}).some((v) => Number(v) > 0);
}
// The link inside the QR: the seller's own page, tagged so the visit counts as "Live QR".
export function liveQrUrl(slug) {
    const s = String(slug || '').trim();
    if (!s)
        return null;
    return `${SITE_URL}/s/${encodeURIComponent(s)}?src=${LIVE_QR_CHANNEL}`;
}
