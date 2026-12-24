// LIVE-QR (owner 2026-12-22): the Live QR's link and its "Live QR" label.
// Run: npm run test:liveqr
import { liveQrUrl, liveQrHasOffer, LIVE_QR_DEFAULT_ON, LIVE_QR_CHANNEL, LIVE_QR_SETTLE_MS, LIVE_QR_REPLAY_MS } from '../src/components/live/liveQr.js';
import { channelMeta, ORGANIC_CHANNELS, SHARE_CHANNELS } from '../src/utils/detectChannel.js';
import { SITE_URL } from '../src/config/site.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};

// The link: the seller's own page, tagged ?src=live.
is('url', liveQrUrl('airy-motor'), `${SITE_URL}/s/airy-motor?src=live`);
is('url trims', liveQrUrl('  airy  '), `${SITE_URL}/s/airy?src=live`);
is('url escapes', liveQrUrl('a b/c'), `${SITE_URL}/s/a%20b%2Fc?src=live`);
is('no slug, no QR', liveQrUrl(''), null);
is('null slug, no QR', liveQrUrl(null), null);
is('channel key', LIVE_QR_CHANNEL, 'live');

// On when a Live starts (owner, 2026-12-22: "Keep it on"). Change this test with the default.
is('on by default', LIVE_QR_DEFAULT_ON, true);
// The pop-up plays again every 2 minutes (owner), and the replay never comes before it settles.
is('replay every 2 min', LIVE_QR_REPLAY_MS, 120000);
is('replay after settle', LIVE_QR_REPLAY_MS > LIVE_QR_SETTLE_MS, true);
is('settles after about 4 s', LIVE_QR_SETTLE_MS >= 3000 && LIVE_QR_SETTLE_MS <= 5000, true);

// The words promise "offer and rebate details" only when there is one.
is('nothing on', liveQrHasOffer(), false);
is('empty values are not an offer', liveQrHasOffer({ rebates: { a: '', b: 0, 'c:1': '0' }, offer: '   ' }), false);
is('page offer', liveQrHasOffer({ pageOffers: true }), true);
is('a typed rebate', liveQrHasOffer({ rebates: { 'a:2': '1500' } }), true);
is('typed free extras', liveQrHasOffer({ offer: 'Free tint' }), true);

// The dashboard label, and the channel is a seller's link: never organic, never a "share".
is('label', channelMeta('live').label, 'Live QR');
is('not organic', ORGANIC_CHANNELS.includes('live'), false);
is('not a share', SHARE_CHANNELS.includes('live'), false);

console.log(`liveQr: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
