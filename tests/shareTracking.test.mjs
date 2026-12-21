// MKT-OVERVIEW (2026-12-21): the share tag (?c=) rule and the Threads-first channel rule.
// cleanShareTag decides what a post's tag looks like in the database; detectChannel decides
// which platform a visit is credited to. Both feed Console > Marketplace > Overview.
import { cleanShareTag } from '../src/utils/shareTag.js';
import { detectChannel } from '../src/utils/detectChannel.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : `- got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};

is('tag: plain', cleanShareTag('staria-threads'), 'staria-threads');
is('tag: lower-cased', cleanShareTag('Staria-Threads'), 'staria-threads');
is('tag: spaces and symbols become one dash', cleanShareTag('  Staria  7s / promo! '), 'staria-7s-promo');
is('tag: no leading or trailing dash', cleanShareTag('--x--'), 'x');
is('tag: capped at 40', cleanShareTag('a'.repeat(60)).length, 40);
is('tag: empty is null', cleanShareTag(''), null);
is('tag: symbols only is null', cleanShareTag('!!!'), null);
is('tag: null is null', cleanShareTag(null), null);

const threadsAndroid = 'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Barcelona 361.0.0.30.106 Android (34/14; 450dpi; 1080x2340; samsung; SM-S918B; dm3q; qcom; en_GB; 671345882)';
is('channel: Threads Android', detectChannel(threadsAndroid, ''), 'threads');
is('channel: Threads even with Facebook tokens', detectChannel(`${threadsAndroid} [FBAN/FB4A;FBAV/450.0]`, ''), 'threads');
is('channel: Threads even with Instagram tokens', detectChannel(`${threadsAndroid} Instagram 361.0`, ''), 'threads');
is('channel: Facebook app', detectChannel('Mozilla/5.0 (Linux; Android 14) [FB_IAB/FB4A;FBAV/450.0.0.42.109;]', ''), 'facebook');
is('channel: Instagram app', detectChannel('Mozilla/5.0 (iPhone) Instagram 361.0.0.0', ''), 'instagram');
is('channel: Threads referrer', detectChannel('Mozilla/5.0 (iPhone) Safari', 'https://l.threads.com/'), 'threads');

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
