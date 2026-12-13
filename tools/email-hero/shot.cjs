// Screenshots of an email template, phone (375px) and desktop (1280px), for the owner to approve.
//   node tools/email-hero/shot.cjs email-templates/confirm-signup.html <out-dir>
// Writes <out-dir>/<name>-phone.png and <name>-desktop.png at deviceScaleFactor 2.
// The Supabase {{ .Variables }} are filled with SAMPLE data (say so when sending the pictures),
// and https://drevo.my/ pictures load from public/ so a new hero shows before it is live.
// Keep <out-dir> outside the repo (scratchpad); only the approved phone shot goes in docs/mockups/email/.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [src, outDir] = process.argv.slice(2);
if (!src || !outDir) { console.error('usage: node shot.cjs <email.html> <out-dir>'); process.exit(1); }

const repo = path.resolve(__dirname, '../..');
const name = path.basename(src, '.html');
const SAMPLE = {
  Email: 'aiman.rahman@gmail.com',
  NewEmail: 'aiman.new@gmail.com',
  Token: '482915',
  TokenHash: 'pkce_8f3a91c2e7d4b6a0f5e2c1d9',
  SiteURL: 'https://drevo.my',
  RedirectTo: 'https://drevo.my/',
  ConfirmationURL: 'https://drevo.my/auth/confirm?token_hash=pkce_8f3a91c2e7d4b6a0f5e2c1d9&type=email',
};

let html = fs.readFileSync(path.resolve(src), 'utf8')
  .replace(/\{\{\s*\.(\w+)\s*\}\}/g, (m, k) => SAMPLE[k] ?? m)
  .replaceAll('https://drevo.my/drevo-logo-white.png', 'file://' + path.join(repo, 'public/drevo-logo-white.png'))
  .replaceAll('https://drevo.my/email/', 'file://' + path.join(repo, 'public/email') + '/');

const left = html.match(/\{\{[^}]*\}\}/g);
if (left) console.warn('not filled (add to SAMPLE):', [...new Set(left)].join(' '));

fs.mkdirSync(outDir, { recursive: true });
const preview = path.join(path.resolve(outDir), `${name}.preview.html`);
fs.writeFileSync(preview, html);

(async () => {
  const browser = await chromium.launch();
  for (const [tag, width, height] of [['phone', 375, 812], ['desktop', 1280, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.goto('file://' + preview);
    await page.waitForLoadState('load');
    const broken = await page.$$eval('img', imgs => imgs.filter(i => !i.naturalWidth).map(i => i.src));
    if (broken.length) console.warn('picture did not load:', broken.join(' '));
    const out = path.join(outDir, `${name}-${tag}.png`);
    await page.screenshot({ path: out, fullPage: true });
    console.log('wrote', out);
    await page.close();
  }
  await browser.close();
  console.log(`HTML size: ${(Buffer.byteLength(fs.readFileSync(path.resolve(src))) / 1024).toFixed(1)} KB (Gmail clips over 102 KB)`);
})();
