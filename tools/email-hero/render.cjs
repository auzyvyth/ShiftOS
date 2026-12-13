// Renders tools/email-hero/hero.html to public/email/hero.jpg (960x456, 2x of 480x228).
// Run from the repo root: node tools/email-hero/render.cjs
// Spec and rules: docs/EMAIL_DESIGN.md
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 480, height: 228 }, deviceScaleFactor: 2 });
  await p.goto('file://' + path.join(__dirname, 'hero.html'));
  await p.waitForTimeout(200);
  await p.locator('#hero').screenshot({ path: path.join(__dirname, '../../public/email/hero.jpg'), type: 'jpeg', quality: 93 });
  await b.close();
  console.log('wrote public/email/hero.jpg');
})();
