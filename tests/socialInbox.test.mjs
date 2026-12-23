// SOCIAL-INBOX: what is saved from a seller's comments and DMs, and what is dropped.
// Run: npm run test:socialinbox
import assert from 'node:assert';
import { isBuyingText, cleanText, readInboxEvent, safeLink, TEXT_MAX } from '../supabase/functions/_shared/socialInbox.js';
import { automationPayload } from '../supabase/functions/_shared/commentDm.js';
import { socialReplyTarget, META_INBOX } from '../src/utils/socialReply.js';

let n = 0;
const test = (name, fn) => { fn(); n++; };
const profiles = [{ externalId: '11111111-1111-1111-1111-111111111111' }];
const comment = (text, extra = {}, author = {}) => ({
  profiles, account: { platform: 'instagram', accountId: 'acc1' }, post: { id: 'a'.repeat(24), platformPostId: 'ig1' },
  comment: { id: 'c1', text, author: { id: '9', username: 'Ali.K', name: 'Ali', ...author }, ...extra },
});
const dm = (text, extra = {}) => ({
  profiles, account: { platform: 'instagram', accountId: 'acc1' },
  message: { platform: 'instagram', direction: 'incoming', conversationId: 'v1', text, sender: { id: '7', username: 'ali.k', name: 'Ali' }, ...extra },
});

test('buying words are saved, small talk is not', () => {
  for (const t of ['harga?', 'Berapa harganya bang', 'loan boleh?', 'masih ada ke', 'ada lagi?', 'available?', 'bulanan berapa', 'nak test drive']) {
    assert.ok(isBuyingText(t, 'dm') || isBuyingText(t, 'comment'), t);
  }
  for (const t of ['jom makan', 'happy birthday!', 'pukul 8pm ya', 'bookmark this', 'cantik', '']) {
    assert.equal(isBuyingText(t, 'dm'), false, t);
    assert.equal(isBuyingText(t, 'comment'), false, t);
  }
});

test('a private message needs a stronger word than a public comment', () => {
  for (const t of ['pm', 'nak', 'berapa lama lagi sampai']) {
    assert.equal(isBuyingText(t, 'dm'), false, t);
    assert.equal(isBuyingText(t, 'comment'), true, t);
  }
});

test('card and identity numbers are removed, phone numbers stay', () => {
  assert.equal(cleanText('ic 900101-07-1234 harga?'), 'ic [nombor] harga?');
  assert.equal(cleanText('kad 4111 1111 1111 1111'), 'kad [nombor]');
  assert.equal(cleanText('call 012-3456789'), 'call 012-3456789');
  assert.equal(cleanText('a'.repeat(900)).length, TEXT_MAX);
});

test('a comment with a buying word becomes an incoming lead', () => {
  const e = readInboxEvent('comment.received', comment('harga?'));
  assert.equal(e.action, 'incoming');
  assert.equal(e.person, 'ali.k');
  assert.equal(e.kind, 'comment');
  assert.equal(e.zernioPostId, 'a'.repeat(24));
  assert.equal(readInboxEvent('comment.received', comment('cantik')), null);
});

test('the same person on Instagram has one key for a comment and a DM', () => {
  assert.equal(readInboxEvent('message.received', dm('loan boleh?')).person, readInboxEvent('comment.received', comment('harga')).person);
  assert.equal(readInboxEvent('message.received', dm('loan boleh?')).link, 'https://ig.me/m/ali.k');
});

test('nothing is read for other networks, Drevo pages, small talk or our own messages', () => {
  // A DM without a buying word carries no words on: only who and when, to match an existing lead.
  assert.deepEqual(readInboxEvent('message.received', dm('jom lepak')), { action: 'followup', sellerId: profiles[0].externalId, platform: 'instagram', person: 'ali.k', conversation_id: 'v1', account_id: 'acc1' });
  assert.equal(readInboxEvent('message.received', dm('harga?', { platform: 'tiktok' })), null);
  assert.equal(readInboxEvent('message.received', dm('harga?', { direction: 'outgoing' })), null);
  assert.equal(readInboxEvent('message.received', { ...dm('harga?'), profiles: [{}] }), null);
  assert.equal(readInboxEvent('reaction.received', dm('harga?')), null);
});

test('a reply by the seller is noted, our automatic texts are not', () => {
  const sent = (extra) => ({ profiles, account: { platform: 'instagram' }, conversation: { id: 'v1', participantId: '7', participantUsername: 'Ali.K' },
    message: { platform: 'instagram', conversationId: 'v1', text: 'Boleh, saya call ya', sentVia: null, automationId: null, ...extra } });
  assert.deepEqual(readInboxEvent('message.sent', sent({})), { action: 'replied', sellerId: profiles[0].externalId, platform: 'instagram', person: 'ali.k', conversation_id: 'v1', comment_id: '' });
  assert.equal(readInboxEvent('message.sent', sent({ sentVia: 'comment_automation', automationId: 'x' })), null);

  const auto = automationPayload({ siteUrl: 'https://drevo.my', car: { slug: 's', brand: 'Honda', model: 'City', selling_price: 1 }, sellerSlug: 'a', platform: 'instagram', profileId: 'p', accountId: 'a', postId: 'b' });
  assert.equal(readInboxEvent('message.sent', sent({ text: auto.dmMessage })), null);
  assert.equal(readInboxEvent('comment.received', comment(auto.commentReply, { parentCommentId: 'c0' }, { isOwnAccount: true })), null);
  assert.equal(readInboxEvent('comment.received', comment('Ada, DM ya', { parentCommentId: 'c0' }, { isOwnAccount: true })).comment_id, 'c0');
});

test('only https links on the platforms own sites are kept', () => {
  assert.ok(safeLink('https://www.instagram.com/p/abc/'));
  assert.ok(safeLink('https://facebook.com/1/posts/2'));
  for (const bad of ['http://instagram.com/x', 'https://instagram.com.evil.my/x', 'https://evil.my/instagram.com', 'javascript:alert(1)', 'https://a@instagram.com/x', '']) {
    assert.equal(safeLink(bad), null, bad);
  }
});

test('the answer button goes to the post, the chat or Meta inbox, never a foreign address', () => {
  assert.deepEqual(socialReplyTarget({ platform: 'instagram', kind: 'dm', handle: 'ali.k', link: 'https://ig.me/m/ali.k' }), { href: 'https://ig.me/m/ali.k', action: 'reply' });
  assert.equal(socialReplyTarget({ platform: 'facebook', kind: 'comment', link: 'https://facebook.com/1/posts/2' }).action, 'viewComment');
  assert.equal(socialReplyTarget({ platform: 'facebook', kind: 'dm', link: null }).href, META_INBOX);
  assert.equal(socialReplyTarget({ platform: 'instagram', kind: 'comment', handle: 'ali.k', link: 'https://evil.my/x' }).href, 'https://www.instagram.com/ali.k/');
  assert.equal(socialReplyTarget({ platform: 'instagram', kind: 'dm', handle: '../x?y', link: null }).href, META_INBOX);
});

console.log(`socialInbox: ${n} tests passed`);
