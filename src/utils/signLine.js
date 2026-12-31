// "Name • Dealership": who is on a post or poster (owner, 2026-12-31). Used by the server post
// pictures (api/_cards/post.js, poster.js) and the app's own posters for dealer stock.
// One name when both say the same thing ("airymotors" / "AiryMotors"). No name: the dealership alone.
const flat = (s) => String(s || '').toLowerCase().replace(/[\s._-]+/g, '');

export function signLine(name, dealership) {
  const n = String(name || '').trim(), d = String(dealership || '').trim();
  if (!n) return d;
  return d && flat(d) !== flat(n) ? `${n} • ${d}` : n;
}
