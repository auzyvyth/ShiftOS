// CHAT-QUICK: the seller's quick replies (src/config/chatQuickReplies.js) keep the
// owner's copy rules, whoever edits the list.
import assert from 'node:assert/strict';
import { CHAT_QUICK_REPLIES } from '../src/config/chatQuickReplies.js';

const CASUAL = /\b(kat|dah|tak|nak|korang|je|ni|tu)\b/i;
const ids = new Set();
for (const q of CHAT_QUICK_REPLIES) {
  assert.ok(q.id && !ids.has(q.id), `unique id: ${q.id}`); ids.add(q.id);
  assert.ok(q.ms && q.ms.trim(), `${q.id}: Malay text`);
  assert.ok(q.en && q.en.trim(), `${q.id}: English text`);
  assert.ok(!CASUAL.test(q.ms), `${q.id}: no casual short forms in Malay ("${q.ms}")`);
  assert.ok(q.ms.length <= 80, `${q.id}: short enough for one button`);
  assert.ok(!(q.findMeOnly && q.listingOnly), `${q.id}: not both findMeOnly and listingOnly`);
}
// Each kind of chat gets 3 or 4 buttons.
const count = (kind) => CHAT_QUICK_REPLIES.filter((q) => !(q.findMeOnly && kind !== 'find_me') && !(q.listingOnly && kind !== 'listing')).length;
for (const kind of ['find_me', 'listing']) assert.ok(count(kind) >= 3 && count(kind) <= 4, `${kind}: 3 or 4 buttons`);
console.log('chatQuickReplies: ok');
