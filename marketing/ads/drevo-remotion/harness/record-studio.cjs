// Records the REAL Drevo Live studio (LiveStudio via LivePresenter, harness ?dark=1&cars=all) while a
// script taps it, through Chrome's screencast. Same output shape as record.cjs:
//   node harness/record-studio.cjs <take> <lang> <outDir>  ->  <take>-<lang>.mp4 + .clicks.json (+ .rects.json)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [, , take = 'sbudget', lang = 'ms', outDir = 'public/takes'] = process.argv;
const FPS = 30;
let W = 1440, H = 900, DSF = 2;
const T = lang === 'en' ? { budget: 'Budget' } : { budget: 'Bajet' };

// Scroll the page to a section with an ease-in-out curve (no jump), `sec` seconds long. Fire and forget.
const smoothTo = (p, id, sec) => p.evaluate(([id, ms]) => {
  const from = scrollY, to = typeof id === 'number' ? id : document.getElementById(id).getBoundingClientRect().top + scrollY - 110;
  const t0 = performance.now(); const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const go = window.__rawScroll || window.scrollTo.bind(window);
  const step = (now) => { const k = Math.min(1, (now - t0) / ms); go(0, from + (to - from) * ease(k)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}, [id, sec * 1000]);

const TAKES = {
  // Budget tab: click the big field on the stage, type 2300, hold on the cars that fit.
  sbudget: {
    dur: 6.5,
    async setup(p) { await p.getByText(T.budget, { exact: true }).first().click(); },
    rects: { field: (p) => p.locator('input.ls-ain') },
    steps: [[1.0, (p) => p.locator('input.ls-ain'), '2300', 230]],
  },
  // "Just Perodua? We got you": Next car through one model per brand (?cars=brands), desktop.
  sbrands: {
    dur: 5.6, cars: 'brands',
    async setup() {},
    steps: [1.2, 2.2, 3.2, 4.2].map((at, i) => [at, (p) => p.locator('button.ls-btn.red', { hasText: new RegExp(`^#${i + 2}`) })]),
  },
  // "One tap, viewers see it": on the Myvi, 9 years, then 20% deposit, then the Payment Comparison scene.
  sscene: {
    dur: 7.0, cars: 'brands',
    async setup() {},
    steps: [
      [1.0, (p) => p.locator('.ls-panel button.ls-box', { hasText: /^9 / })],
      [2.1, (p) => p.locator('.ls-panel button.ls-chip', { hasText: /^20%$/ })],
      [3.4, (p) => p.locator('.ls-panel button.ls-q').first()],
    ],
  },
  // The seller's own page (the NEW one, staging build run locally on :3000, the owner's own account premiummotors).
  pagehero: {
    dur: 4.5, url: 'http://localhost:3000/s/premiummotors', vw: 1440, vh: 900, dsf: 2,
    async setup(p) { await p.getByRole('button', { name: 'Reject non-essential' }).click().catch(() => {}); await p.waitForTimeout(800); },
    steps: [],
  },
  pagebook: {
    dur: 5.0, url: 'http://localhost:3000/s/premiummotors', vw: 1440, vh: 900, dsf: 2,
    async setup(p) {
      await p.getByRole('button', { name: 'Reject non-essential' }).click().catch(() => {});
      await p.evaluate(() => { const e = document.getElementById('ap-book'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 110); });
      await p.waitForTimeout(800);
    },
    steps: [
      [1.0, (p) => p.locator('#ap-book button', { hasText: /^Tue1Dec$/ })],
      [2.0, (p) => p.locator('#ap-book button', { hasText: /^11:00 am$/ })],
      [3.0, (p) => p.locator('#ap-book button', { hasText: /^Price and financing$/ })],
    ],
  },
  // Follow-up: the REAL "This week" list on sample buyers; tap the tick on the first row (contacted).
  thisweek: {
    dur: 5.0, view: 'thisweek', vw: 900, vh: 562, dsf: 2,
    async setup() {},
    steps: [[2.6, (p) => p.locator('button[aria-label]').first()]],
  },
  // The page as ONE take (owner: no hard cut): hero, an eased scroll to the cars, an eased scroll to booking, taps.
  pagefull: {
    dur: 11.5, darkPage: true, url: 'http://localhost:3000/s/premiummotors', vw: 1440, vh: 900, dsf: 2,
    async setup(p) { await p.getByRole('button', { name: 'Reject non-essential' }).click().catch(() => {}); await p.waitForTimeout(800); },
    steps: [
      [2.4, null, null, null, (p) => smoothTo(p, 'ap-cars', 1.3)],
      [5.4, null, null, null, (p) => smoothTo(p, 'ap-book', 1.5)],
      [7.6, (p) => p.locator('#ap-book button', { hasText: /^Tue1Dec$/ })],
      [8.4, (p) => p.locator('#ap-book button', { hasText: /^11:00 am$/ })],
      [9.2, (p) => p.locator('#ap-book button', { hasText: /^Price and financing$/ })],
    ],
  },
  // The page, ONE take (owner 2026-11-29: don't skip the models): hero > Pick your model (Civic, a variant)
  // > Work out my instalment > booking (day, time, what for). Dark mode for this recording only.
  pagemodels: {
    dur: 16.5, darkPage: true, url: 'http://localhost:3000/s/premiummotors', vw: 1440, vh: 900, dsf: 2,
    async setup(p) {
      await p.getByRole('button', { name: 'Reject non-essential' }).click().catch(() => {});
      // warm the Civic photos, then back to the first model, so nothing loads late on camera
      await p.locator('#ap-models button', { hasText: /^Civicfrom/ }).click(); await p.waitForTimeout(2500);
      await p.locator('#ap-models button', { hasText: /^WR-Vfrom/ }).click(); await p.waitForTimeout(800);
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(600);
      // the page's own jump to the calculator becomes an eased scroll, in this recording only
      await p.evaluate(() => {
        const raw = window.scrollTo.bind(window);
        const glide = (to) => { const from = scrollY, t0 = performance.now(), ms = 1400; const e = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
          const step = (n) => { const k = Math.min(1, (n - t0) / ms); raw(0, from + (to - from) * e(k)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
        Element.prototype.scrollIntoView = function () { glide(this.getBoundingClientRect().top + scrollY - 60); };
        window.scrollTo = function (a, b) { const y = typeof a === 'object' ? a.top : b; if (a && typeof a === 'object' && a.behavior === 'instant') return raw(a); glide(y); };
        window.__rawScroll = raw;
      });
    },
    steps: [
      [2.0, null, null, null, (p) => smoothTo(p, 'ap-models', 1.3)],
      [3.8, (p) => p.locator('#ap-models button', { hasText: /^Civicfrom/ })],
      [4.6, null, null, null, (p) => smoothTo(p, 1250, 1.1)],
      [6.0, (p) => p.locator('#ap-models button.cfg-v').nth(1)],
      [7.2, (p) => p.locator('#ap-models button', { hasText: /^Work out my instalment$/ })],
      [11.0, null, null, null, (p) => smoothTo(p, 'ap-book', 1.4)],
      [13.0, (p) => p.locator('#ap-book button', { hasText: /^Tue1Dec$/ })],
      [13.8, (p) => p.locator('#ap-book button', { hasText: /^11:00 am$/ })],
      [14.6, (p) => p.locator('#ap-book button', { hasText: /^Price and financing$/ })],
    ],
  },
  // Road tax + insurance renewals: the REAL Sold tab (harness/sold.jsx) on sample buyers, clock fixed so
  // "in 7 days" stays true. Desktop size, Premium's dark panel.
  renewals: {
    dur: 5.0, vw: 900, vh: 562, dsf: 2, clock: '2026-11-03T10:00:00+08:00', sold: 'renewals',
    async setup() {},
    steps: [],
  },
  // Poster generator: the REAL LoanPosterSheet on the S70; 15% deposit, then the Showroom style.
  poster: {
    dur: 6.0, view: 'poster',
    async setup() {},
    steps: [
      [1.2, (p) => p.locator('button:visible', { hasText: /^15%$/ })],
      [3.0, (p) => p.locator('button:visible', { hasText: /^Showroom$/ })],
    ],
  },
  // Loan check: the REAL LoanCheck, step 1 (credit record) answered, then on to income.
  loancheck: {
    dur: 6.0, view: 'loancheck',
    async setup() {},
    steps: [
      [1.0, (p) => p.locator('button:visible').filter({ hasText: /^(Tak pernah|No)$/ }).first()],
      [1.8, (p) => p.locator('button:visible').filter({ hasText: /^(Ya, bersih|Yes, clean)$/ })],
      [2.6, (p) => p.locator('button:visible').filter({ hasText: /^(Tak, loan pertama|No, first loan)$/ })],
      [3.4, (p) => p.locator('button:visible').filter({ hasText: /^(Ada|Yes)$/ }).last()],
      [4.4, (p) => p.locator('button:visible').filter({ hasText: /^(Seterusnya|Next)/ })],
    ],
  },
  // The last car (Jaecoo J7, #5) on the phone's portrait stage.
  // iPhone 15 Pro: 393 x 852 pt, minus the 54 pt status bar the ad draws above it (Dynamic Island row).
  sbrandsphone: {
    dur: 7.0, cars: 'brands', vw: 393, vh: 798, dsf: 3,
    async setup(p) { for (let i = 2; i <= 5; i++) { await p.locator('button', { hasText: new RegExp(`^#${i}`) }).last().click(); await p.waitForTimeout(500); } },
    steps: [],
  },
};

(async () => {
  const cfg = TAKES[take];
  if (cfg.vw) { W = cfg.vw; H = cfg.vh; DSF = cfg.dsf; }
  fs.mkdirSync(outDir, { recursive: true });
  const frameDir = path.join(outDir, `.${take}-${lang}-frames`);
  fs.rmSync(frameDir, { recursive: true, force: true }); fs.mkdirSync(frameDir);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, locale: 'en-GB' });
  if (cfg.darkPage) {
    // The page's own Light | Dark switch (page_site.mode), turned on for THIS recording only: the answer of
    // get_agent_site is edited in the browser, the seller's saved setting is never touched.
    await p.route('**/rest/v1/rpc/get_agent_site*', async (route) => {
      const res = await route.fetch(); let body = null; try { body = await res.json(); } catch {}
      await route.fulfill({ response: res, json: { ...(body && typeof body === 'object' ? body : {}), mode: 'dark' } });
    });
  }
  if (cfg.clock) await p.clock.setFixedTime(new Date(cfg.clock));
  if (cfg.url) { await p.goto(cfg.url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(9000); }
  else if (cfg.sold) { await p.goto(`http://localhost:5199/sold.html?lng=${lang}&view=${cfg.sold}`); await p.waitForTimeout(2500); }
  else if (cfg.view) { await p.goto(`http://localhost:5199/?lang=${lang}&view=${cfg.view}`); await p.waitForTimeout(2500); }
  else { await p.goto(`http://localhost:5199/?lang=${lang}&dark=1&cars=${cfg.cars || 'all'}`); await p.waitForSelector('.lp-studio-on'); await p.waitForTimeout(2000); }
  await cfg.setup(p);
  await p.mouse.move(W / 2, H + 50);
  await p.waitForTimeout(1500);
  const rects = {};
  for (const [k, get] of Object.entries(cfg.rects || {})) {
    const r = await get(p).first().boundingBox();
    rects[k] = { x: r.x / W, y: r.y / H, w: r.width / W, h: r.height / H };
  }

  const cdp = await p.context().newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => {
    frames.push({ ts: f.metadata.timestamp, data: f.data });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
  const t0 = Date.now() / 1000;
  const clicks = [];
  for (const [at, get, text, delay = 90, run] of cfg.steps) {
    const wait = at - (Date.now() / 1000 - t0);
    if (wait > 0) await p.waitForTimeout(wait * 1000);
    if (run) { await run(p); continue; }
    const el = get(p).first();
    const box = await el.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    clicks.push({ t: +(Date.now() / 1000 - t0).toFixed(3), x: x / W, y: y / H });
    await p.mouse.click(x, y);
    if (text) for (const ch of text) { clicks.push({ t: +(Date.now() / 1000 - t0).toFixed(3), key: ch }); await p.keyboard.type(ch); await p.waitForTimeout(delay); }
  }
  const left = cfg.dur - (Date.now() / 1000 - t0);
  if (left > 0) await p.waitForTimeout(left * 1000);
  await cdp.send('Page.stopScreencast');
  await b.close();

  const start = frames[0].ts;
  const n = Math.round(cfg.dur * FPS);
  let j = 0;
  for (let k = 0; k < n; k++) {
    const tt = start + k / FPS;
    while (j + 1 < frames.length && frames[j + 1].ts <= tt) j++;
    fs.writeFileSync(path.join(frameDir, String(k).padStart(5, '0') + '.jpg'), Buffer.from(frames[j].data, 'base64'));
  }
  const out = path.join(outDir, `${take}-${lang}.mp4`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(frameDir, '%05d.jpg'),
    '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p', out]);
  const offset = start - t0;
  fs.writeFileSync(path.join(outDir, `${take}-${lang}.clicks.json`), JSON.stringify({ w: W, h: H, rects, clicks: clicks.map((c) => ({ ...c, t: +(c.t - offset).toFixed(3) })) }));
  fs.rmSync(frameDir, { recursive: true, force: true });
  console.log(`${out}: ${frames.length} screencast frames -> ${n} video frames`);
})().catch((e) => { console.error(e); process.exit(1); });
