// Why a save failed, in words a seller can act on. A message that only says "try again" leaves them
// guessing (owner, 2027-01-02: "it doesn't tell me what's wrong").
export function saveReasonKey(err) {
  const m = String(err?.message || err || '');
  if (/failed to fetch|networkerror|load failed|network request failed|timed? ?out|aborted/i.test(m)) return 'saveReason.offline';
  if (/jwt|not_signed_in|refresh token/i.test(m)) return 'saveReason.signedOut';
  if (err?.code === '42501' || /row-level security|permission denied/i.test(m)) return 'saveReason.notAllowed';
  return null;
}

// Anything else keeps the server's own words: they are the only clue there is.
export function saveReason(err, t) {
  const key = saveReasonKey(err);
  return key ? t(key) : String(err?.message || err || '');
}
