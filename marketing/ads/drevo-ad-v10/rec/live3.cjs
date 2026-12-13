// REAL LivePresenter, phone size, frame-exact: each frame is a 2x screenshot; taps happen on scheduled frames.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [, , outDir] = process.argv;
const W = 360, H = 728, FPS = 30, DUR = 17.4;
const STEPS = [
  [1.0, (p) => p.getByRole('button', { name: 'Kawalan', exact: true })],
  [2.3, (p) => p.locator('button.ls-chip', { hasText: /^20%$/ })],
  [3.6, (p) => p.locator('button.ls-box', { hasText: '9 Tahun' })],
  [5.0, (p) => p.locator('button.ls-shx')],
  [7.0, (p) => p.locator('button.ls-tile', { hasText: '5 TAHUN' })],
  [9.6, (p) => p.getByRole('button', { name: 'Bajet', exact: true })],
  [10.5, (p) => p.locator('input.ls-ain').first(), '1100'],
  [13.2, (p) => p.getByRole('button', { name: 'Gaji bersih', exact: true })],
  [14.0, (p) => p.locator('input.ls-ain').first(), '3200', true],
];
(async () => {
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:5199/?lang=ms&set=s70&look=drevo');
  await p.waitForTimeout(2500);
  await p.addStyleTag({ content: '.ls-brow .lg img,.ls-best .lg img{object-fit:contain!important;box-sizing:border-box;padding:5px 4px}' });
  const keep = p.getByRole('button', { name: 'Kekalkan dahulu' });
  if (await keep.count()) await keep.click();
  const cdp = await p.context().newCDPSession(p); await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: +(process.env.RATE || 0.35) });
  await p.mouse.move(W / 2, H + 50); await p.waitForTimeout(1000);
  const n = Math.round(DUR * FPS), clicks = []; const typing = [];
  let si = 0;
  for (let k = 0; k < n; k++) {
    const t = k / FPS;
    while (si < STEPS.length && STEPS[si][0] <= t) {
      const [at, get, text, clear] = STEPS[si++]; const el = get(p); const box = await el.boundingBox();
      if (!box) { console.log('MISSING', at); continue; }
      const x = box.x + box.width / 2, y = box.y + box.height / 2; clicks.push({ t, x: x * 2, y: y * 2 });
      await p.mouse.click(x, y); if (clear) await el.fill('');
      if (text) [...text].forEach((ch, i) => typing.push([t + 0.15 + i * 0.13, ch]));
    }
    while (typing.length && typing[0][0] <= t) await p.keyboard.type(typing.shift()[1]);
    await p.waitForTimeout(16);
    await p.screenshot({ path: path.join(outDir, String(k + 1).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 90 });
  }
  fs.writeFileSync(path.join(outDir, 'clicks.json'), JSON.stringify(clicks));
  await b.close(); console.log('frames', n);
})().catch((e) => { console.error(e); process.exit(1); });
