// SAVED-SOLD: which cars to suggest, and the "your saved car was sold" email.
// Pure (no Deno, no network) so tests/savedSold.test.mjs can run it in Node.
// Used by index.ts. Layout: the dark skeleton in docs/EMAIL_DESIGN.md.

export const SITE_URL = 'https://drevo.my';

const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif";
const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';

export const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const norm = (v) => String(v ?? '').trim().toLowerCase();

export const carName = (c) => [c.year, c.brand, c.model].filter(Boolean).join(' ') || 'car';

// Same brand and model first; otherwise same body type within 25% of the sold car's price.
// Never a catalogue card, a sold or reserved car, or one the buyer already saved.
export function pickSimilar(soldCars, candidates, excludeIds = [], max = 3) {
  const skip = new Set([...excludeIds, ...soldCars.map((c) => c.id)]);
  const scored = [];
  for (const car of candidates) {
    if (skip.has(car.id) || car.is_model_card) continue;
    if (car.status !== 'available' && car.status !== 'active') continue;
    let best = null;
    for (const sold of soldCars) {
      const a = Number(sold.selling_price) || 0;
      const b = Number(car.selling_price) || 0;
      const gap = a && b ? Math.abs(b - a) / a : null;
      let tier = null;
      if (norm(car.brand) === norm(sold.brand) && norm(car.model) === norm(sold.model)) tier = 0;
      else if (sold.body_type && norm(car.body_type) === norm(sold.body_type) && gap !== null && gap <= 0.25) tier = 1;
      if (tier === null) continue;
      const score = [tier, gap ?? 1];
      if (!best || score[0] < best[0] || (score[0] === best[0] && score[1] < best[1])) best = score;
    }
    if (best) scored.push({ car, score: best });
  }
  scored.sort((x, y) => x.score[0] - y.score[0] || x.score[1] - y.score[1]);
  return scored.slice(0, max).map((s) => s.car);
}

const carRow = (c, last) => {
  const photo = c.images?.[0];
  const facts = [
    c.selling_price ? `RM ${Number(c.selling_price).toLocaleString('en-MY')}` : null,
    c.mileage ? `${Number(c.mileage).toLocaleString('en-MY')} km` : null,
    c.state || null,
  ].filter(Boolean).map(esc).join(' &middot; ');
  const link = `${SITE_URL}/showroom/${encodeURIComponent(c.slug || c.id)}`;
  return `<tr><td style="padding:12px 0;border-top:1px solid #1f1f1f;${last ? 'border-bottom:1px solid #1f1f1f;' : ''}">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      ${photo ? `<td width="72" style="padding-right:14px;vertical-align:middle;"><img src="${esc(photo)}" width="72" height="54" alt="" style="display:block;border:0;width:72px;height:54px;object-fit:cover;border-radius:8px;background:#1f1f1f;"></td>` : ''}
      <td style="vertical-align:middle;">
        <a href="${esc(link)}" style="font-family:${SANS};font-size:14px;font-weight:600;color:#fafafa;text-decoration:none;">${esc(carName(c))}</a>
        ${facts ? `<p style="margin:4px 0 0;font-family:${MONO};font-size:12px;color:#a1a1aa;">${facts}</p>` : ''}
      </td>
    </tr></table>
  </td></tr>`;
};

export function buildEmail({ soldCars, similar, unsubscribeUrl }) {
  const one = soldCars.length === 1;
  const names = soldCars.map((c) => `<span style="color:#fafafa;">${esc(carName(c))}</span>`);
  const list = one ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const title = one ? 'A saved car was sold' : 'Saved cars were sold';
  const subject = one
    ? `Your saved ${carName(soldCars[0])} was sold`
    : `${soldCars.length} cars you saved were sold`;
  const many = similar.length === 1 ? 'Here is a similar car' : 'Here are similar cars';
  const intro = `The ${list} you saved ${one ? 'has' : 'have'} been sold.` +
    (similar.length ? ` ${many} still for sale.` : '');
  const preheader = similar.length
    ? (similar.length === 1 ? 'One similar car is still for sale.' : `${similar.length} similar cars are still for sale.`)
    : 'See what else is for sale on Drevo.';

  const s = soldCars[0];
  const more = one && s.brand
    ? `${SITE_URL}/showroom?${new URLSearchParams({ brand: s.brand, ...(s.model ? { model: s.model } : {}) })}`
    : `${SITE_URL}/showroom`;
  // With nothing similar, a brand and model search would be empty too.
  const buttonUrl = similar.length ? more : `${SITE_URL}/showroom`;

  const rows = similar.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;text-align:left;">
${similar.map((c, i) => carRow(c, i === similar.length - 1)).join('\n')}
</table>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#000000;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#000000;">
<tr><td align="center" style="padding:48px 16px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td align="center" style="padding:0 4px 28px;">
      <img src="${SITE_URL}/drevo-logo-white.png" width="96" height="17" alt="Drevo" style="display:block;margin:0 auto;border:0;width:96px;height:17px;">
    </td></tr>
    <tr><td style="background:#0a0a0a;border:1px solid #1f1f1f;border-radius:16px;padding:0;">
      <img src="${SITE_URL}/email/hero.jpg" width="478" alt="" style="display:block;border:0;width:100%;max-width:478px;height:auto;border-radius:15px 15px 0 0;">
      <div style="padding:4px 32px 32px;text-align:center;">
      <p style="margin:0 0 14px;font-family:${MONO};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#71717a;">Saved car</p>
      <h1 style="margin:0 0 14px;font-family:${SANS};font-size:28px;line-height:1.15;font-weight:600;letter-spacing:-0.02em;color:#fafafa;">${title}</h1>
      <p style="margin:0 0 28px;font-family:${SANS};font-size:15px;line-height:1.65;color:#a1a1aa;">${intro}</p>
      ${rows}
      <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>
        <td style="border-radius:12px;background:#fafafa;box-shadow:0 1px 0 rgba(255,255,255,.4) inset;">
          <a href="${esc(buttonUrl)}" target="_blank" style="display:inline-block;padding:13px 24px;font-family:${SANS};font-size:14px;font-weight:600;color:#0a0a0a;text-decoration:none;border-radius:12px;">See more cars &rarr;</a>
        </td></tr></table>
      </div>
    </td></tr>
    <tr><td style="padding:24px 4px 0;text-align:center;">
      <p style="margin:0 0 6px;font-family:${SANS};font-size:12px;line-height:1.6;color:#52525b;">You got this because you saved ${one ? 'this car' : 'these cars'} on Drevo. <a href="${esc(unsubscribeUrl)}" style="color:#71717a;text-decoration:underline;">Turn these emails off</a>.</p>
      <p style="margin:0;font-family:${MONO};font-size:11px;letter-spacing:0.04em;color:#3f3f46;"><a href="${SITE_URL}" style="color:#52525b;text-decoration:none;">DREVO.MY</a> &middot; USED CARS, MALAYSIA</p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  return { subject, html };
}
