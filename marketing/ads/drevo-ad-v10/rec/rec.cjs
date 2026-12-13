// Frame-exact recorder for the local staging app. node rec.cjs <plan.js> <outRoot> [only-clip-ids]
// plan.js exports { url, fx:[...], w, h, setup?(p), clips:[{ id, dur, y?, acts:[...] }] }
// acts: {at, tap: locatorFn} | {at, type: locatorFn, text, clear} | {from, to, scroll: y | locatorFn, off}
//       | {from, to, drag: locatorFn, dx, dy, fx0} | {at, run: async(p)=>{}}
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [, , planPath, outRoot, only] = process.argv;
const plan = require(path.resolve(planPath));
const FPS = 30, ez = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
(async () => {
  const b = await chromium.launch();
  const W = plan.w || 360, H = plan.h || 780;
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: false });
  p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 160)));
  await p.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  for (const f of plan.fx || []) await p.addInitScript({ path: path.resolve(path.dirname(planPath), f) });
  await p.goto('http://localhost:5300' + plan.url); await p.waitForTimeout(plan.wait || 6000);
  await p.addStyleTag({ content: '*{scroll-behavior:auto!important} ::-webkit-scrollbar{display:none}' });
  if (plan.setup) await plan.setup(p);
  await p.mouse.move(W / 2, H + 40);
  for (const clip of plan.clips) {
    const dir = path.join(outRoot, clip.id);
    if (only && !only.split(',').includes(clip.id)) { if (clip.pre) await clip.pre(p); continue; }
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    if (clip.pre) await clip.pre(p);
    if (clip.y != null) { await p.evaluate((y) => window.scrollTo(0, y), typeof clip.y === 'number' ? clip.y : await clip.y(p)); await p.waitForTimeout(400); }
    const n = Math.round(clip.dur * FPS), clicks = [], typing = [], acts = clip.acts || [];
    const done = new Set(), scr = new Map(), drags = new Map();
    for (let k = 0; k < n; k++) {
      const t = k / FPS;
      for (const [i, a] of acts.entries()) {
        if (a.at != null && !done.has(i) && a.at <= t) {
          done.add(i);
          if (a.run) { await a.run(p); continue; }
          const el = (a.tap || a.type)(p); await el.scrollIntoViewIfNeeded().catch(() => {});
          const box = await el.boundingBox(); if (!box) { console.log('MISSING', clip.id, a.at); continue; }
          const x = box.x + box.width * (a.fx ?? 0.5), y = box.y + box.height * (a.fy ?? 0.5); clicks.push({ t, x: x * 2, y: y * 2 });
          await p.mouse.click(x, y); await p.mouse.move(W / 2, H + 40);
          if (a.clear) await el.fill('');
          if (a.text) [...a.text].forEach((ch, j) => typing.push([t + 0.15 + j * (a.cps || 0.12), ch]));
        }
        if (a.scroll != null && t >= a.from && t <= a.to + 1e-6) {
          if (!scr.has(i)) { const y0 = await p.evaluate(() => scrollY); let y1 = a.scroll; if (typeof y1 === 'function') { const r = await y1(p); if (typeof r === 'number') y1 = r; else { const bx = await r.boundingBox(); y1 = y0 + bx.y - (a.off ?? 60); } } scr.set(i, [y0, y1]); }
          const [y0, y1] = scr.get(i); await p.evaluate((y) => window.scrollTo(0, y), y0 + (y1 - y0) * ez(Math.min(1, (t - a.from) / (a.to - a.from))));
        }
        if (a.scrollIn && t >= a.from && t <= a.to + 1e-6) {
          if (!scr.has(i)) {
            const h = await a.scrollIn(p).elementHandle();
            const r = await h.evaluate((el, off) => { let s = el.parentElement; while (s && !(s.scrollHeight > s.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(s).overflowY))) s = s.parentElement; if (!s) return null; s.setAttribute('data-recscroll', '1'); const y0 = s.scrollTop; const y1 = y0 + el.getBoundingClientRect().top - s.getBoundingClientRect().top - off; return [y0, Math.max(0, Math.min(y1, s.scrollHeight - s.clientHeight))]; }, a.off ?? 80);
            scr.set(i, r);
          }
          const r = scr.get(i); if (r) await p.evaluate(([y]) => { const s = document.querySelector('[data-recscroll="1"]'); if (s) s.scrollTop = y; }, [r[0] + (r[1] - r[0]) * ez(Math.min(1, (t - a.from) / (a.to - a.from)))]);
          if (r && t + 1 / FPS > a.to) await p.evaluate(() => document.querySelector('[data-recscroll="1"]')?.removeAttribute('data-recscroll'));
        }
        if (a.drag && t >= a.from && t <= a.to + 1e-6) {
          if (!drags.has(i)) { const bx = await a.drag(p).boundingBox(); const x0 = bx.x + bx.width * (a.fx0 ?? 0.5), y0 = bx.y + bx.height / 2; drags.set(i, [x0, y0]); await p.mouse.move(x0, y0); await p.mouse.down(); clicks.push({ t, x: x0 * 2, y: y0 * 2, drag: 1 }); }
          const [x0, y0] = drags.get(i), q = ez(Math.min(1, (t - a.from) / (a.to - a.from)));
          await p.mouse.move(x0 + (a.dx || 0) * q, y0 + (a.dy || 0) * q);
          if (t + 1 / FPS > a.to) { await p.mouse.up(); await p.mouse.move(W / 2, H + 40); }
        }
      }
      while (typing.length && typing[0][0] <= t) await p.keyboard.type(typing.shift()[1]);
      await p.waitForTimeout(12);
      await p.screenshot({ path: path.join(dir, String(k + 1).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 90 });
    }
    fs.writeFileSync(path.join(dir, 'clicks.json'), JSON.stringify(clicks));
    console.log(clip.id, n);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
