const { chromium } = require('playwright');
(async () => {
  const dir = __dirname, fps = 30, dur = +(process.argv[2] || 0), only = process.argv[3];
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('file://' + dir + '/index.html');
  await p.waitForFunction(() => window.ready === true, null, { timeout: 15000 });
  const el = await p.$('canvas');
  const S0 = +(process.argv[4] || 0); const D = dur || await p.evaluate(() => window.END); console.log('END', D);
  const times = only ? only.split(',').map(Number) : Array.from({ length: Math.round(fps * (D - S0)) }, (_, f) => S0 + f / fps);
  for (const [i, t] of times.entries()) {
    await p.evaluate(async (t) => { await window.prep(t); window.draw(t); }, t);
    const name = only ? `k_${String(i).padStart(2, '0')}` : String(Math.round(t * fps)).padStart(4, '0');
    await el.screenshot({ path: `${dir}/frames/${name}.png` });
  }
  await b.close();
})();
