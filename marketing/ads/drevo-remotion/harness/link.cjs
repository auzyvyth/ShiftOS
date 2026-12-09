// node harness/link.cjs -> public/real/link-card-<lang>.png + src/link/rects.json
// The real ShowroomCard (harness/link.jsx) at phone size, its WhatsApp button's position, and the
// exact message that button pre-fills (read from its own link, so the ad quotes the app, not a guess).
// Also fetches the real link-preview picture of the premiummotors page (api/card.js, live).
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = 'public/real';
const RECTS = {};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const res = await fetch('https://drevo.my/api/card?kind=agent&slug=premiummotors');
  fs.writeFileSync(`${OUT}/agent-card.jpg`, Buffer.from(await res.arrayBuffer()));
  const b = await chromium.launch({ args: ['--lang=en-GB'], env: { ...process.env, LANG: 'en_GB.UTF-8' } });
  for (const lang of ['ms', 'en']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'en-GB' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.error(lang, 'page error', String(e)));
    await p.goto(`http://localhost:5199/link.html?lng=${lang}`);
    await p.waitForFunction(() => window.LINK_READY === true);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${OUT}/link-card-${lang}.png` });
    RECTS[lang] = await p.evaluate(() => {
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
      const wa = document.querySelector('a[href*="/api/wa"]');
      const text = wa ? new URL(wa.href).searchParams.get('text') : null;
      return { card: r(document.querySelector('.sc-root')), wa: r(wa), text: text && text.replace(location.origin, 'https://drevo.my') };
    });
    await ctx.close();
    console.log('ok', lang, JSON.stringify(RECTS[lang]));
  }
  fs.mkdirSync('src/link', { recursive: true });
  fs.writeFileSync('src/link/rects.json', JSON.stringify(RECTS, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
