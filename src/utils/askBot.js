// The car assistant's brain (ASK-2, owner 2026-12-05): one buyer message + what it said before
// -> what to answer. Pure and testable (`npm run test:askbot`); no AI, no network. The cars come
// from askCar.js, so the assistant can only ever show cars that are listed, at their real price.
//
// It remembers the search across messages like a person would: "7 seater" then "black" means a
// black 7 seater. A new value of the same kind replaces the old one ("under 100k" then "under
// 150k"), a new brand or model replaces both, and "start over" forgets everything.
import { parseAsk, runAsk } from './askCar.js';

const GREET = /^\s*(hi+|hello+|hey+|hai+|helo|hallo|yo|salam|assalamualaikum|morning|good\s+(morning|afternoon|evening)|selamat\s+(pagi|petang|malam|tengahari))\b/i;
const THANKS = /\b(thank(s| you)?|tq(vm)?|terima\s*kasih|tenkiu|thx|ty)\b/i;
const HUMAN = /\b(human|real\s+person|a\s+person|someone|agent|customer\s+service|cs|staff|admin|call\s+me|talk\s+to|speak\s+to|manusia|orang\s+sebenar|khidmat\s+pelanggan|hubungi|contact)\b/i;
const RESET = /\b(start\s+over|new\s+search|reset|clear|cari\s+lain|mula\s+semula)\b/i;
const GREET_WORDS = /\b(hi+|hello+|hey+|hai+|helo|hallo|yo|salam|assalamualaikum|waalaikumsalam|morning|good\s+(morning|afternoon|evening)|selamat\s+(pagi|petang|malam|tengahari)|there)\b/gi;
const THANK_WORDS = /\b(thank(s| you)?|tq(vm)?|terima\s*kasih|tenkiu|thx|ty|so\s+much|much)\b/gi;
const MORE = /^\s*(more|show\s+more|lagi|tunjuk\s+lagi|next|lagi\s+ada)\s*[.!?]*\s*$/i;

export const EMPTY_MEMORY = { constraints: [], sort: null, family: false };

const replaces = (n, c) => n.kind === c.kind
  || (n.kind === 'brand' && c.kind === 'model') || (n.kind === 'model' && c.kind === 'brand');

export function mergeConstraints(prev, next) {
  const kept = (prev || []).filter((c) => !next.some((n) => replaces(n, c)));
  return [...kept, ...next];
}

/**
 * think(text, memory, { rows, vocab, termIds }) -> {
 *   intent: 'greet' | 'thanks' | 'human' | 'reset' | 'more' | 'unclear' | 'results' | 'maybes' | 'none',
 *   memory, parsed, result, closest: [{ id, label, count }], newHint, dropped
 * }
 * Run `parseFor(text, memory, vocab)` first to learn which feature words need ids (termIds).
 */
export function think(raw, memory = EMPTY_MEMORY, { rows = [], vocab, termIds } = {}) {
  let text = String(raw == null ? '' : raw).trim().slice(0, 200);
  let mem = memory || EMPTY_MEMORY;
  const out = (intent, extra = {}) => ({ intent, memory: mem, parsed: null, result: null, closest: [], newHint: false, dropped: [], ...extra });
  if (!text) return out('unclear');

  if (RESET.test(text)) {
    mem = EMPTY_MEMORY;
    text = text.replace(RESET, ' ').trim();
    if (!text || !/[a-z0-9]{2,}/i.test(text)) return out('reset');
  }
  if (MORE.test(text)) return out('more');
  if (HUMAN.test(text)) return out('human');

  // "hi", "thanks" around a search are manners, not search words.
  const greeted = GREET.test(text);
  const thanked = THANKS.test(text);
  const rest = text.replace(GREET_WORDS, ' ').replace(THANK_WORDS, ' ').replace(/[\s,.!?]+/g, ' ').trim();
  if (!rest) return out(thanked ? 'thanks' : greeted ? 'greet' : 'unclear');
  text = rest;

  const parsed = parseAsk(text, vocab);
  const fresh = parsed.constraints;
  if (!fresh.length && !parsed.sort && !parsed.family) {
    if (thanked) return out('thanks', { parsed });
    if (greeted) return out('greet', { parsed });
    return out('unclear', { parsed, newHint: parsed.newHint });
  }

  mem = {
    constraints: mergeConstraints(mem.constraints, fresh),
    sort: parsed.sort || mem.sort,
    family: parsed.family || mem.family,
  };
  const result = runAsk({ constraints: mem.constraints, sort: mem.sort, family: mem.family }, rows, { termIds });
  // A word nobody mentions is forgotten, so it does not haunt the next message.
  if (result.dropped.length) mem = { ...mem, constraints: mem.constraints.filter((c) => !(c.kind === 'term' && result.dropped.includes(c.value))) };
  const closest = result.relax.filter((x) => x.count > 0).sort((a, b) => b.count - a.count).slice(0, 2);
  const intent = result.matches.length ? 'results' : result.maybes.length ? 'maybes' : 'none';
  return { intent, memory: mem, parsed, result, closest, newHint: parsed.newHint, dropped: result.dropped };
}

// The feature words ("sunroof") this message would search for, so the caller can fetch their ids.
export function termsFor(raw, memory, vocab) {
  const parsed = parseAsk(String(raw || '').replace(RESET, ' '), vocab);
  const all = mergeConstraints(RESET.test(String(raw || '')) ? [] : (memory?.constraints || []), parsed.constraints);
  return all.filter((c) => c.kind === 'term').map((c) => c.value);
}

// Drop one remembered filter (the "without X" button).
export function forget(memory, id) {
  return { ...memory, constraints: (memory?.constraints || []).filter((c) => c.id !== id) };
}

export function rerun(memory, { rows = [], termIds } = {}) {
  const result = runAsk({ constraints: memory.constraints, sort: memory.sort, family: memory.family }, rows, { termIds });
  const closest = result.relax.filter((x) => x.count > 0).sort((a, b) => b.count - a.count).slice(0, 2);
  const intent = !memory.constraints.length ? 'reset' : result.matches.length ? 'results' : result.maybes.length ? 'maybes' : 'none';
  return { intent, memory, parsed: null, result, closest, newHint: false, dropped: result.dropped };
}
