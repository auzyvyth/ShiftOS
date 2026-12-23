// COMMENT-DM: the words Zernio is told to send. Run: npm run test:commentdm
import assert from 'node:assert';
import { automationPayload, connectScopes, dmReady, dmLink, KEYWORDS, DM_MAX } from '../supabase/functions/_shared/commentDm.js';
import { validateText } from '../supabase/functions/_shared/postCaption.js';

const site = 'https://drevo.my';
const car = { slug: '2022-honda-city-abc', year: 2022, brand: 'Honda', model: 'City', variant: 'V Sensing', selling_price: 72000, hide_price: false };
const base = { siteUrl: site, car, sellerSlug: 'ali', platform: 'facebook', profileId: 'p1', accountId: 'a1', postId: 'a'.repeat(24) };

let n = 0;
const test = (name, fn) => { fn(); n++; };

test('the DM button carries the car link with its source and c=dm', () => {
  for (const platform of ['facebook', 'instagram']) {
    const p = automationPayload({ ...base, platform });
    assert.equal(p.buttons.length, 1);
    assert.equal(p.buttons[0].url, `${site}/showroom/2022-honda-city-abc?src=${platform}&ref=ali&c=dm`);
    assert.equal(p.buttons[0].url, dmLink(site, car, 'ali', platform));
  }
});

test('short enough, no phone number, in Malay and English', () => {
  const long = { ...car, model: 'City '.repeat(200) };
  for (const lang of ['ms', 'en']) {
    for (const c of [car, long]) {
      const p = automationPayload({ ...base, car: c, lang });
      assert.ok(p.dmMessage.length <= DM_MAX);
      assert.ok(p.buttons[0].title.length <= 20);
      for (const text of [p.dmMessage, p.commentReply]) assert.ok(!validateText('facebook', text).errors.includes('phone_number'));
    }
  }
  assert.match(automationPayload(base).dmMessage, /^Salam, terima kasih atas minat terhadap 2022 Honda City ini\./);
  assert.equal(automationPayload(base).commentReply, 'Sudah dihantar ke DM, sila semak peti mesej.');
  assert.match(automationPayload({ ...base, lang: 'en' }).dmMessage, /^Hi, thanks for your interest/);
});

test('a phone number in the car words means no automation', () => {
  assert.equal(automationPayload({ ...base, car: { ...car, model: 'City 012-345 6789' } }), null);
});

test('a hidden price is never promised', () => {
  for (const lang of ['ms', 'en']) {
    const p = automationPayload({ ...base, lang, car: { ...car, hide_price: true } });
    assert.ok(!/harga|price/i.test(p.dmMessage));
  }
});

test('what Zernio is asked for', () => {
  const p = automationPayload(base);
  assert.deepEqual(p.keywords, KEYWORDS);
  assert.deepEqual(KEYWORDS, ['harga', 'loan', 'minat', 'info']);
  assert.equal(p.matchMode, 'word');
  assert.equal(p.publicReplyPolicy, 'after_dm');
  assert.equal(p.linkTracking, false);
  assert.equal(p.postId, base.postId);
});

test('Facebook and Instagram ask for comments and messages, TikTok for posting only', () => {
  assert.equal(connectScopes('facebook'), 'posting,analytics,comments,messaging');
  assert.equal(connectScopes('instagram'), 'posting,analytics,comments,messaging');
  assert.equal(connectScopes('tiktok'), 'posting,analytics');
});

test('dmReady reads what Zernio says, and says nothing when it says nothing', () => {
  assert.equal(dmReady({ permissions: ['posting'] }), false);
  assert.equal(dmReady({ permissions: ['posting', 'comments', 'messaging'] }), true);
  assert.equal(dmReady({ permissions: ['pages_manage_posts', 'pages_manage_engagement', 'pages_messaging'] }), true);
  assert.equal(dmReady({ permissions: ['instagram_business_manage_comments', 'instagram_business_manage_messages'] }), true);
  assert.equal(dmReady({}), null);
  assert.equal(dmReady({ permissions: { posting: [] } }), null);
});

console.log(`commentDm: ${n} tests passed`);
