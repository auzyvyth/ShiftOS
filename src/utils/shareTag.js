// MKT-OVERVIEW (2026-12-21): the one rule for a share tag (?c=), used by captureRef()
// (src/utils/refTracking.js) and by the Console's share link box. Only a-z, 0-9 and "-",
// at most 40 characters. No imports, so tests/shareTracking.test.mjs can run it in Node.
export function cleanShareTag(raw) {
  if (!raw) return null;
  const t = String(raw).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '');
  return t || null;
}
