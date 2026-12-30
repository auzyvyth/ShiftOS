// BUYER-PACK (owner, 2026-12-29: all four colour packs, pre-selected from the buyer's first letter).
// A gets the first pack, B the second, C the third, D the fourth, E the first again, so neighbouring letters never
// match. The hex colours live in components/buyer/BuyerPack.css. Tested by `npm run test:buyerpack`.
export const BUYER_PACKS = ['mutiara', 'platinum', 'biru', 'hijau'];

export function packFor(name) {
  const ch = String(name || '').normalize('NFKD').match(/[\p{L}\p{N}]/u)?.[0];
  if (!ch) return BUYER_PACKS[0];
  const code = ch.toUpperCase().codePointAt(0);
  const i = code >= 65 && code <= 90 ? code - 65 : code;
  return BUYER_PACKS[i % BUYER_PACKS.length];
}
