// Stills of the REAL wizard and board for the reference ad rebuild, at 3x.
//   node harness/refad.cjs <outDir>     (vite harness on :5199 first)
// wizard-00.png .. wizard-NN.png: the X90 step, one still per key typed (rebate, then the line), plus
// wizard-final.png; board-before.png / board-after.png; rects.json (CSS px) for the cursor and the press.
const { chromium } = require(process.env.PW || 'playwright');
const fs = require('fs');
const path = require('path');
const [, , outDir = 'public/real/refad'] = process.argv;
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const REBATE = '3000';
const LINE = 'Penghantaran ke rumah percuma';
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const b = await chromium.launch({ executablePath: CHROME, args: ['--lang=en-GB'], env: { ...process.env, LANG: 'en_GB.UTF-8', LANGUAGE: 'en_GB' } });
  const rects = {};
  const box = async (loc) => { const r = await loc.boundingBox(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };

  const p = await b.newPage({ viewport: { width: 430, height: 980 }, deviceScaleFactor: 3, locale: 'ms-MY' });
  p.on('pageerror', (e) => console.error('pageerror', e.message));
  await p.goto('http://localhost:5199/refad.html?view=wizard');
  await p.waitForSelector('[role=dialog]', { timeout: 15000 });
  await p.waitForTimeout(600);
  await p.locator('[role=dialog] button', { hasText: 'Mula' }).click();
  await p.waitForTimeout(1200); // the step's pop-in animations finish
  const rebate = p.locator('input[inputmode=numeric]');
  const line = p.locator('[role=dialog] input:not([type=date]):not([inputmode=numeric])');
  // The two gift chips, tapped before typing (they stay on in every still).
  for (const g of ['Cermin tinted', 'Servis percuma (upah)']) await p.locator('[role=dialog] button', { hasText: g }).click();
  await p.mouse.move(0, 0);
  await p.waitForTimeout(300);
  let n = 0;
  const shot = async () => { await p.screenshot({ path: path.join(outDir, `wizard-${String(n++).padStart(2, '0')}.png`) }); };
  await shot();
  for (const ch of REBATE) { await rebate.type(ch); await shot(); }
  for (const ch of LINE) { await line.type(ch); await shot(); }
  await p.locator('[role=dialog] input').first().blur();
  rects.wizard = { w: 430, h: 980, keys: n };
  rects.rebate = await box(rebate);
  rects.line = await box(line);
  rects.save = await box(p.locator('[role=dialog] button', { hasText: 'Simpan' }));
  rects.title = await box(p.locator('[role=dialog] h2'));
  await p.screenshot({ path: path.join(outDir, 'wizard-final.png') });

  const bp = await b.newPage({ viewport: { width: 1240, height: 720 }, deviceScaleFactor: 3, reducedMotion: 'reduce' });
  bp.on('pageerror', (e) => console.error('pageerror', e.message));
  for (const [name, x90] of [['before', 0], ['after', 1]]) {
    await bp.goto(`http://localhost:5199/refad.html?view=board&x90=${x90}&lng=ms`);
    await bp.waitForSelector('#board article');
    await bp.waitForFunction(() => /Ditetapkan/.test(document.body.innerText), null, { timeout: 15000 });
    await bp.waitForTimeout(400);
    await bp.waitForTimeout(800);
    if (x90) { // the new offer sits second (the board orders by last day): move the track to it
      await bp.evaluate(() => { const t = document.querySelector('.ps-promos'); const s = t.children[1]; t.scrollTo({ left: s.offsetLeft - t.offsetLeft, behavior: 'auto' }); });
      await bp.waitForTimeout(500);
      rects.card = await bp.evaluate(() => { const r = document.querySelectorAll('#board article')[1].getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    }
    await bp.locator('#board').screenshot({ path: path.join(outDir, `board-${name}.png`) });
    rects.board = await box(bp.locator('#board'));
  }
  fs.writeFileSync(path.join(outDir, 'rects.json'), JSON.stringify(rects, null, 1));
  await b.close();
  console.log('done', n, 'keys');
})().catch((e) => { console.error(e); process.exit(1); });
