// node harness/deals.cjs -> public/real/deals-*.png + src/deals/rects.json
// The app's REAL offer wizard and REAL /deals page on made-up advisors (harness/deals.jsx). Malay, phone 390x844 at 3x,
// clock fixed at 2026-12-15. Every position the ad points at is measured in the same run.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = 'public/real';
const RECTS = {};
const rectOf = (p, sel, text) => p.evaluate(([sel, text]) => {
  const els = [...document.querySelectorAll(sel)];
  const el = text ? els.find((e) => new RegExp(text, 'i').test(e.textContent.trim())) : els[0];
  if (!el) return null;
  const b = el.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}, [sel, text]);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--lang=en-GB'], env: { ...process.env, LANG: 'en_GB.UTF-8', LANGUAGE: 'en_GB' } });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'en-GB' });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date('2026-12-15T10:00:00+08:00'));
  p.on('pageerror', (e) => console.error('page error', String(e)));
  p.on('console', (m) => { if (m.type() === 'error') console.error('console', m.text().slice(0, 200)); });
  const shot = async (name, extra = {}) => {
    await p.waitForTimeout(350);
    await p.screenshot({ path: `${OUT}/deals-${name}.png` });
    RECTS[name] = { dialog: await rectOf(p, '[role=dialog]'), ...Object.fromEntries(await Promise.all(Object.entries(extra).map(async ([k, v]) => [k, await rectOf(p, ...v)]))) };
    console.log('ok', name);
  };

  // --- wizard (Malay)
  await p.goto('http://localhost:5199/deals.html?view=wizard&lng=ms');
  await p.waitForFunction(() => window.DEALS_READY === true);
  await p.waitForSelector('[role=dialog]');
  await p.evaluate(() => document.fonts.ready);
  await shot('wiz-intro', { intro: ['p', 'seminit'], start: ['button', '^Mula$'] });
  await p.getByRole('button', { name: /^Mula$/ }).click();
  await shot('wiz-model', { until: ['input[type=date]'], rebate: ['input[inputmode=numeric]'], saveNext: ['button', 'Simpan dan seterusnya'], sameAll: ['button', 'Guna tawaran sama'] });
  await p.locator('input[inputmode=numeric]').fill('1000');
  for (const g of ['Karpet kereta', 'Dashcam', 'Tangki penuh']) { const btn = p.getByRole('button', { name: new RegExp(`^${g}`) }).first(); if (await btn.count()) await btn.click(); }
  await shot('wiz-filled', { until: ['input[type=date]'], rebate: ['input[inputmode=numeric]'], gifts: ['button[aria-pressed=true]'], sameAll: ['button', 'Guna tawaran sama'], saveNext: ['button', 'Simpan dan seterusnya'] });
  await p.getByRole('button', { name: /Guna tawaran sama/ }).click();
  await shot('wiz-done', { title: ['h2'], body: ['p', 'disimpan'] });

  // --- /deals (English: the page has no Malay yet)
  await p.goto('http://localhost:5199/deals.html?view=deals&lng=ms');
  await p.waitForSelector('.dl-card');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}/deals-page.png`, fullPage: true });
  RECTS['page'] = { card: await rectOf(p, '.dl-card'), reb: await rectOf(p, '.dl-reb'), wa: await rectOf(p, '.dl-wa'), gifts: await rectOf(p, '.dl-gr'), meta: await rectOf(p, '.dl-meta'), picks: await p.evaluate(() => [...document.querySelectorAll('.dl-pick')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; })) };
  console.log('ok page');
  const picks = p.locator('.dl-pick');
  await picks.nth(0).click(); await picks.nth(1).click(); await picks.nth(2).click();
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/deals-picked.png` });
  RECTS['picked'] = { bar: await rectOf(p, 'button', 'Compare|Banding') };
  const barBtn = p.getByRole('button', { name: /^Compare/ }).last();
  if (await barBtn.count()) { await barBtn.click(); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/deals-compare.png` }); console.log('ok compare'); }
  // --- the advisor's own page (/s/<slug>): Promos of the month + Book a visit. Malay.
  await p.goto('http://localhost:5199/deals.html?view=page&lng=ms');
  await p.waitForSelector('.ps-ask');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(1500);
  // the page's sticky contact bar floats over the clip (it is drawn at the viewport edge, not where it sits in the page): hide it for these crops
  await p.evaluate(() => { document.querySelectorAll('body *').forEach((e) => { const c = getComputedStyle(e); if (c.position === 'fixed' && /whatsapp/i.test(e.textContent || '') && e.getBoundingClientRect().height < 140) e.style.display = 'none'; }); });
  const sec = (re) => p.locator('section, div').filter({ has: p.locator('h2', { hasText: re }) }).last();
  const promo = p.locator('h2', { hasText: /Promosi bulan ini/i }).first();
  const book = p.locator('h2', { hasText: /Tempah lawatan/i }).first();
  const grab = async (h2, name, grow) => {
    await h2.scrollIntoViewIfNeeded();
    const box = await h2.evaluate((el, grow) => { const r = el.getBoundingClientRect(); return { x: 0, y: r.y + scrollY - 12, w: 390, h: grow }; }, grow);
    await p.screenshot({ path: `${OUT}/deals-${name}.png`, fullPage: true, clip: { x: 0, y: box.y, width: 390, height: box.h } });
    return box;
  };
  const pb = await grab(promo, 'adv-promo', 640);
  RECTS['adv-promo'] = { box: pb, ask: await p.evaluate(() => { const e = document.querySelector('.ps-ask'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; }),
    row: await p.evaluate(() => { const e = document.querySelector('.ps-row, .ps-slide, [class*=ps-row]'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; }) };
  const bb = await grab(book, 'adv-book', 900);
  RECTS['adv-book'] = { box: bb, form: await p.evaluate(() => { const e = document.querySelector('select'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; }) };
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/deals-adv-top.png` });
  console.log('ok advisor page');
  fs.writeFileSync('src/deals/rects.json', JSON.stringify(RECTS, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
