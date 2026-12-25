// FINDME-ALERTS (2026-12-25): the WhatsApp number a buyer gives when they cannot turn on
// notifications (src/components/findme/BuyerAlertsGate.jsx). Kept on the request as
// find_me_posts.alert_whatsapp (migration 20270107a). waNorm mirrors the database's
// _find_me_wa_norm exactly, so the form says "not a valid number" before the server does.
// Pure functions, no imports: tests/findMeWhatsapp.test.mjs runs them in plain Node.

// '012-345 6789', '+60 12 345 6789', '123456789' -> '60123456789'. Not a Malaysian mobile -> null.
export function waNorm(input) {
  let v = String(input || '').replace(/[^0-9]/g, '');
  if (!v) return null;
  if (v.startsWith('0')) v = `6${v}`;
  else if (v.startsWith('1')) v = `60${v}`;
  return /^601[0-9]{7,9}$/.test(v) ? v : null;
}

// '60123456789' -> '+60 12-345 6789' (and '+60 11-2345 6789' for the 11-digit 011 numbers).
export function waDisplay(n) {
  const v = String(n || '');
  if (!/^601[0-9]{7,9}$/.test(v)) return v;
  const local = v.slice(2); // '123456789'
  const head = local.slice(0, 2);
  const rest = local.slice(2);
  const cut = rest.length > 7 ? 4 : 3;
  return `+60 ${head}-${rest.slice(0, cut)} ${rest.slice(cut)}`;
}

// The wa.me link a seller taps. `text` is the opening line, already translated.
export function waLink(n, text = '') {
  const v = String(n || '');
  if (!/^601[0-9]{7,9}$/.test(v)) return null;
  return `https://wa.me/${v}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
