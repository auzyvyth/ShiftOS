// The letter shown in the header's round account icon when a user has no photo
// (src/components/HeaderAccountButton.jsx). Name first, then email; '' when
// neither starts with a letter or digit, and the icon shows a person shape.
// Tested by `npm run test:accountinitial` (tests/accountInitial.test.mjs).
export function initialFor(name, email) {
  const src = (name || '').trim() || (email || '').trim();
  const ch = src ? Array.from(src)[0] : '';
  return /\p{L}|\p{N}/u.test(ch) ? ch.toLocaleUpperCase('ms-MY') : '';
}
