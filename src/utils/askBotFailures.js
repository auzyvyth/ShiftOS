// ASK-5 (owner, 2026-12-06): which assistant turns count as a FAILURE worth showing in the console.
// Pure and testable (`npm run test:askbotfail`). The panel calls classifyTurn() with what think()
// returned; a non-null answer is sent, with the buyer's message and the bot's reply, to the
// `log_assistant_failure` function. Nothing here knows about the network.
//
// Kinds:
//   unclear        it could not read the message at all ("asdf", "tell me a joke")
//   no_match       it understood, but no car in stock fits
//   ignored_words  it answered, but skipped words it did not understand or nobody mentions
//   asked_human    the buyer asked for a person (the bot was not enough)
//   error          the bot crashed
export const FAILURE_KINDS = ['unclear', 'no_match', 'ignored_words', 'asked_human', 'error'];

const uniq = (a) => Array.from(new Set((a || []).map((w) => String(w).toLowerCase().trim()).filter(Boolean)));

// Same masking the database does again: phone-like digit runs, emails, links never leave the browser.
export function maskText(raw, max = 200) {
  return String(raw == null ? '' : raw)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g, '[email]')
    .replace(/(https?:\/\/|www\.)\S+/gi, '[link]')
    .replace(/\d(?:[\s-]?\d){6,}/g, '[number]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/**
 * classifyTurn(r) -> null | { kind, detail }
 * r = what think() returned. detail holds only words and filter NAMES, never a buyer value.
 */
export function classifyTurn(r) {
  if (!r || !r.intent) return null;
  const ignored = uniq([...(r.parsed?.ignored || []), ...(r.dropped || [])]).slice(0, 12);
  const filters = (r.memory?.constraints || []).map((c) => c.kind).sort();
  const base = { filters, ...(ignored.length ? { ignored } : {}) };
  switch (r.intent) {
    case 'unclear': return { kind: 'unclear', detail: base };
    case 'none': return { kind: 'no_match', detail: { ...base, closest: (r.closest || []).map((x) => x.id) } };
    case 'human': return { kind: 'asked_human', detail: base };
    case 'results':
    case 'maybes':
      return ignored.length ? { kind: 'ignored_words', detail: { ...base, results: (r.result?.matches?.length || 0) + (r.result?.maybes?.length || 0) } } : null;
    default: return null; // greet, thanks, reset, faq, more: not failures
  }
}

// ASK-4 engine (src/lib/carAssistant): same rules, read from its TurnResult
// ({ decision, understanding, state, reply }). The "none" reply's cars are the closest ones.
export function classifyEngineTurn(r) {
  if (!r || !r.decision) return null;
  return classifyTurn({
    intent: r.decision,
    parsed: { ignored: r.understanding?.ignored || [] },
    memory: { constraints: r.state?.constraints || [] },
    result: { matches: r.state?.results || [], maybes: [] },
    closest: r.decision === 'none' ? (r.reply?.cars || []).map((id) => ({ id })) : [],
  });
}

// The row the browser sends. A bot reply is its text plus its extra lines, as the buyer read them.
export function failureRow({ session, kind, detail, userText, reply, page }) {
  const bot = [reply?.text, ...(reply?.lines || [])].filter(Boolean).join(' ');
  return {
    p_session: session || null,
    p_kind: kind,
    p_user: maskText(userText, 200),
    p_bot: maskText(bot, 600),
    p_detail: detail || null,
    p_page: page || null,
  };
}
