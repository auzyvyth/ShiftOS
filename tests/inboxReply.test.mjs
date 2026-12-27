// OMNICHAT: when a seller may answer a Facebook / Instagram buyer from Drevo, and what is shown.
// Run: npm run test:omnichat
import assert from 'node:assert';
import { shapeMessages, replyWindow, sendFields, tooManySends, canDmComment, cleanReply, sendError, sendErrorLog, readMedia, mediaType, MEDIA_MAX, HOUR, MAX_BYTES, SENDS_PER_HOUR } from '../supabase/functions/_shared/inboxReply.js';

let n = 0;
const test = (name, fn) => { fn(); n++; };
const NOW = Date.parse('2026-12-23T12:00:00Z');
const ago = (hours) => new Date(NOW - hours * HOUR).toISOString();
const msg = (direction, hours, extra = {}) => ({ id: `${direction}${hours}`, accountId: 'mine', direction, message: 'hi', createdAt: ago(hours), ...extra });
const win = (list) => replyWindow(shapeMessages(list, 'mine'), NOW).state;

test('free for 24 hours, typed reply up to 7 days, then closed', () => {
  assert.equal(win([msg('incoming', 1)]), 'open');
  assert.equal(win([msg('incoming', 25)]), 'late');
  assert.equal(win([msg('incoming', 7 * 24 + 1)]), 'closed');
  assert.deepEqual(sendFields('open'), { messagingType: 'RESPONSE' });
  assert.deepEqual(sendFields('late'), { messagingType: 'MESSAGE_TAG', messageTag: 'HUMAN_AGENT' });
  assert.equal(sendFields('closed'), null);
  assert.equal(sendFields('waiting'), null);
});

test('our own messages never open the window', () => {
  assert.equal(win([msg('outgoing', 1)]), 'waiting');
  assert.equal(win([msg('incoming', 200), msg('outgoing', 1)]), 'closed');
});

test('another account\'s messages are dropped, deleted words and files are not passed on', () => {
  const out = shapeMessages([msg('incoming', 2, { accountId: 'other' }), msg('incoming', 1, { isDeleted: true, attachments: [{ url: 'https://x' }] })], 'mine');
  assert.equal(out.length, 1);
  assert.equal(out[0].text, '');
  assert.equal(out[0].file, true);
  assert.equal(JSON.stringify(out).includes('https://x'), false);
});

test('messages come out oldest first', () => {
  assert.deepEqual(shapeMessages([msg('outgoing', 1), msg('incoming', 3)], 'mine').map((m) => m.id), ['incoming3', 'outgoing1']);
});

test('a stuck button cannot flood a buyer', () => {
  const many = Array.from({ length: SENDS_PER_HOUR }, () => msg('outgoing', 0.1));
  assert.equal(tooManySends(shapeMessages(many, 'mine'), NOW), true);
  assert.equal(tooManySends(shapeMessages(many.slice(1), 'mine'), NOW), false);
});

test('each comment gets one DM, within 7 days, also from someone with an old chat', () => {
  const row = { kind: 'comment', comment_id: 'c', post_id: 'p', last_at: ago(2) };
  assert.equal(canDmComment(row, NOW), true);
  assert.equal(canDmComment({ ...row, last_at: ago(8 * 24) }, NOW), false);
  assert.equal(canDmComment({ ...row, private_replied_at: ago(1) }, NOW), false);
  assert.equal(canDmComment({ ...row, conversation_id: 'v' }, NOW), true, 'a repeat comment after an old chat');
  assert.equal(canDmComment({ ...row, kind: 'dm' }, NOW), false);
});

test('text must be there and fit', () => {
  assert.equal(cleanReply('  ').error, 'empty');
  assert.equal(cleanReply('a'.repeat(MAX_BYTES + 1)).error, 'too_long');
  assert.equal(cleanReply(' ok ').text, 'ok');
});

test('an unclear send is never called a failure', () => {
  assert.equal(sendError(502, null), 'unknown_result');
  assert.equal(sendError(403, {}), 'meta_refused');
  assert.equal(sendError(400, { privateReplyConsumed: true }), 'private_used');
  assert.equal(sendError(429, {}), 'slow_down');
  assert.equal(sendError(400, {}), 'send_failed');
  // Zernio nests the flags: details.privateReplyConsumed, platformError.error_subcode.
  assert.equal(sendError(400, { error: 'x', details: { privateReplyConsumed: true } }), 'private_used');
  assert.equal(sendError(400, { platformError: { code: 2, error_subcode: 1545133 } }), 'not_follower');
  assert.equal(sendError(400, { platformError: { error_subcode: 2534024 } }), 'window_closed');
  assert.equal(sendError(400, { platformError: { error_subcode: 2534025 } }), 'meta_refused');
  assert.equal(sendError(502, { details: { privateReplyOutcome: 'unknown' } }), 'unknown_result');
  assert.equal(sendErrorLog({ code: 'platform_api_error', details: { privateReplyConsumed: true } }), 'platform_api_error consumed');
});

test('only https photos and voice notes reach the app; other files stay a note', () => {
  const [m] = shapeMessages([msg('incoming', 1, { attachments: [
    { type: 'image', url: 'https://cdn/a.jpg' }, { type: 'audio', url: 'https://cdn/b.mp4' },
    { type: 'video', url: 'https://cdn/c.mp4' }, { type: 'image', url: 'javascript:alert(1)' },
  ] })], 'mine');
  assert.deepEqual(m.media, [{ type: 'image', url: 'https://cdn/a.jpg' }, { type: 'audio', url: 'https://cdn/b.mp4' }]);
  assert.equal(m.file, true);
  assert.equal(shapeMessages([msg('incoming', 1, { attachments: [{ type: 'image', url: 'https://cdn/a.jpg' }] })], 'mine')[0].file, false);
});

test('a file is judged by its first bytes, and a big one is refused', () => {
  const b64 = (bytes) => Buffer.from(bytes).toString('base64');
  assert.equal(readMedia(b64([0xff, 0xd8, 0xff, 0xe0, 1])).type.mime, 'image/jpeg');
  assert.equal(mediaType([...Buffer.from('RIFF0000WAVEfmt ')]).kind, 'audio');
  assert.equal(readMedia(b64('<svg onload=alert(1)>')).error, 'bad_file');
  assert.equal(readMedia('!!!').error, 'bad_file');
  assert.equal(readMedia('').error, 'bad_file');
  assert.equal(readMedia('A'.repeat(MEDIA_MAX * 2)).error, 'file_too_big');
});

test('SEEN-TICKS: our messages carry what Meta reported; the buyer\'s never do', () => {
  const [a, b, c, d, e] = shapeMessages([
    msg('outgoing', 5, { deliveryStatus: 'sent' }),
    msg('outgoing', 4, { deliveryStatus: 'delivered', deliveredAt: ago(3.9) }),
    msg('outgoing', 3, { deliveryStatus: 'read', lastUpdated: ago(2) }),
    msg('outgoing', 2, { deliveryStatus: 'failed' }),
    msg('incoming', 1, { deliveryStatus: 'read', readAt: ago(0.5) }),
  ], 'mine');
  assert.equal(a.read_at, null); assert.equal(a.delivered_at, null); assert.equal(a.send_failed, false);
  assert.equal(b.delivered_at, ago(3.9)); assert.equal(b.read_at, null);
  assert.equal(c.read_at, ago(2)); assert.equal(c.delivered_at, ago(2), 'seen means it also arrived');
  assert.equal(d.send_failed, true);
  assert.equal('read_at' in e, false);
});

console.log(`inboxReply: ${n} tests passed`);
