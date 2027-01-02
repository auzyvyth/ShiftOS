// WA-APP: which links are WhatsApp links, and what they look like as an app link.
// Used by src/utils/openWhatsApp.js. Pure functions, no imports: tests/whatsappLink.test.mjs
// runs them in plain Node.

function parse(raw, base) {
  if (!raw || typeof raw !== 'string') return null;
  try { return new URL(raw, base); } catch { return null; }
}

// 'https://wa.me/60123456789?text=Hi' -> 'whatsapp://send?phone=60123456789&text=Hi'.
// Anything that is not a WhatsApp chat or share link -> null (a wa.me/message/... short
// link has no number in it, so it stays a web link).
export function appWaUrl(raw, base) {
  const u = parse(raw, base);
  if (!u || u.protocol !== 'https:') return null;
  let number;
  if (u.hostname === 'wa.me') {
    const path = decodeURIComponent(u.pathname).replace(/^\/|\/$/g, '');
    if (path && !/^\+?\d+$/.test(path)) return null;
    number = path.replace('+', '');
  } else if (u.hostname === 'api.whatsapp.com' && u.pathname.replace(/\/$/, '') === '/send') {
    number = (u.searchParams.get('phone') || '').replace(/\D/g, '');
  } else {
    return null;
  }
  const text = u.searchParams.get('text') || '';
  const q = [];
  if (number) q.push(`phone=${number}`);
  if (text) q.push(`text=${encodeURIComponent(text)}`);
  return q.length ? `whatsapp://send?${q.join('&')}` : null;
}

// Our own redirect route (api/wa.js), which looks the seller's number up server side.
export function isSellerWaRoute(raw, base) {
  const u = parse(raw, base);
  const own = parse(base);
  return !!u && !!own && u.origin === own.origin && u.pathname === '/api/wa';
}
