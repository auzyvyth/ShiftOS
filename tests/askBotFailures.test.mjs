import assert from 'node:assert/strict';
import { classifyTurn, classifyEngineTurn, failureRow, maskText, FAILURE_KINDS } from '../src/utils/askBotFailures.js';

const mem = (kinds = []) => ({ constraints: kinds.map((k) => ({ kind: k })) });
let n = 0; const ok = (name, fn) => { fn(); n += 1; };

ok('unclear is a failure', () => {
  const c = classifyTurn({ intent: 'unclear', memory: mem(), parsed: { ignored: ['asdf', 'Qwerty'] } });
  assert.equal(c.kind, 'unclear'); assert.deepEqual(c.detail.ignored, ['asdf', 'qwerty']);
});
ok('no match keeps filter NAMES only', () => {
  const c = classifyTurn({ intent: 'none', memory: mem(['price', 'brand']), closest: [{ id: 'price', count: 3 }], parsed: { ignored: [] } });
  assert.equal(c.kind, 'no_match'); assert.deepEqual(c.detail.filters, ['brand', 'price']); assert.deepEqual(c.detail.closest, ['price']);
});
ok('asking for a person is logged', () => assert.equal(classifyTurn({ intent: 'human', memory: mem() }).kind, 'asked_human'));
ok('results with skipped words are logged, clean results are not', () => {
  const r = { intent: 'results', memory: mem(['body']), parsed: { ignored: ['bullshit'] }, dropped: ['bullshit', 'zzz'], result: { matches: [1, 2], maybes: [] } };
  const c = classifyTurn(r); assert.equal(c.kind, 'ignored_words'); assert.deepEqual(c.detail.ignored, ['bullshit', 'zzz']); assert.equal(c.detail.results, 2);
  assert.equal(classifyTurn({ ...r, parsed: { ignored: [] }, dropped: [] }), null);
});
ok('manners and questions are not failures', () => {
  for (const intent of ['greet', 'thanks', 'reset', 'faq', 'more']) assert.equal(classifyTurn({ intent, memory: mem(), parsed: { ignored: ['x'] } }), null);
  assert.equal(classifyTurn(null), null);
});
ok('every kind classifyTurn returns is one the database accepts', () => {
  const kinds = ['unclear', 'none', 'human'].map((intent) => classifyTurn({ intent, memory: mem() }).kind);
  for (const k of kinds) assert.ok(FAILURE_KINDS.includes(k));
});
ok('masking hides phone, IC, email, link', () => {
  assert.equal(maskText('call 012-345 6789 now'), 'call [number] now');
  assert.equal(maskText('my ic 900101-14-5678'), 'my ic [number]');
  assert.equal(maskText('a@b.com or www.x.my/car'), '[email] or [link]');
  assert.equal(maskText('7 seater 2019'), '7 seater 2019');
  assert.equal(maskText('x'.repeat(500)).length, 200);
});
ok('row carries the message and the reply as read', () => {
  const row = failureRow({ session: 's1', kind: 'unclear', detail: { filters: [] }, userText: 'sum bullshit', reply: { text: 'Sorry, I did not catch that.', lines: ['Try a budget.'] }, page: '/' });
  assert.equal(row.p_user, 'sum bullshit'); assert.equal(row.p_bot, 'Sorry, I did not catch that. Try a budget.'); assert.equal(row.p_kind, 'unclear');
});
ok('ASK-4 engine turns map onto the same kinds', () => {
  const st = (constraints = [], results = []) => ({ constraints, results });
  assert.equal(classifyEngineTurn(null), null);
  assert.equal(classifyEngineTurn({ decision: 'greet', state: st(), understanding: { ignored: [] }, reply: { cars: [] } }), null);
  assert.equal(classifyEngineTurn({ decision: 'unclear', state: st(), understanding: null, reply: { cars: [] } }).kind, 'unclear');
  assert.equal(classifyEngineTurn({ decision: 'human', state: st(), understanding: { ignored: [] }, reply: { cars: [] } }).kind, 'asked_human');
  const none = classifyEngineTurn({ decision: 'none', state: st([{ kind: 'brand' }]), understanding: { ignored: [] }, reply: { cars: ['a', 'b'] } });
  assert.equal(none.kind, 'no_match'); assert.deepEqual(none.detail.closest, ['a', 'b']); assert.deepEqual(none.detail.filters, ['brand']);
  assert.equal(classifyEngineTurn({ decision: 'results', state: st([], ['x']), understanding: { ignored: [] }, reply: { cars: ['x'] } }), null);
  const skip = classifyEngineTurn({ decision: 'results', state: st([], ['x', 'y']), understanding: { ignored: ['zzz'] }, reply: { cars: ['x'] } });
  assert.equal(skip.kind, 'ignored_words'); assert.equal(skip.detail.results, 2);
});
console.log(`askBotFailures: ${n} groups passed`);
