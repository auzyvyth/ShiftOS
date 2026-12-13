const H = (re) => (p) => p.locator('h1,h2,h3', { hasText: re }).first();
const B = (txt, exact = true) => (p) => p.getByRole('button', { name: txt, exact }).first();
module.exports = {
  h: 728, url: '/s/airymotors', fx: ['fx_common.js', 'fx_page.js'], wait: 6000,
  setup: async (p) => {
    for (let y = 0; y < 12000; y += 600) { await p.mouse.wheel(0, 600); await p.waitForTimeout(150); }
    await p.evaluate(() => { scrollTo(0, 0); document.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && /wa\.me|whatsapp/i.test(a.href)) e.preventDefault(); }, true); });
    await p.waitForTimeout(800);
  },
  clips: [
    { id: 'p1', dur: 3.4, y: 0, acts: [{ at: 0.9, tap: (p) => p.locator('button.sr-arrow[aria-label="Next model"]') }, { at: 1.65, tap: (p) => p.locator('button.sr-arrow[aria-label="Next model"]') }, { at: 2.4, tap: (p) => p.locator('button.sr-arrow[aria-label="Next model"]') }] },
    { id: 'p2', dur: 2.0, acts: [{ from: 0.1, to: 1.3, scroll: 400 }] },
    { id: 'p3', dur: 2.4, acts: [{ from: 0, to: 1.1, scroll: H(/pick your model/i), off: 40 }] },
    { id: 'p4', dur: 3.2, acts: [{ from: 0, to: 1.0, scroll: H(/cars for sale/i), off: 40 }, { from: 1.5, to: 2.9, scroll: (p) => p.locator('a.ap-card').nth(4), off: 120 }] },
    { id: 'p5', dur: 2.2, acts: [{ from: 0, to: 1.0, scroll: H(/promos this month/i), off: 40 }] },
    { id: 'p6', dur: 5.2, acts: [
      { from: 0, to: 1.0, scroll: H(/book\s*a\s*visit/i), off: 40 },
      { from: 1.1, to: 1.9, scroll: ((p) => p.locator('button', { hasText: /14\s*Dec/i }).first()), off: 250 },
      { at: 2.2, tap: ((p) => p.locator('button', { hasText: /14\s*Dec/i }).first()) }, { at: 2.9, tap: ((p) => p.locator('button', { hasText: /^\s*11:00/ }).first()) }, { at: 3.5, tap: ((p) => p.locator('button', { hasText: /^\s*Test drive\s*$/ }).first()) },
      { from: 3.9, to: 4.9, scroll: (p) => p.locator('button.bk-send'), off: 560 }] },
    { id: 'p7', dur: 5.0, acts: [
      { from: 0, to: 1.0, scroll: H(/work\s*out\s*your\s*monthly/i), off: 40 },
      { from: 1.1, to: 1.9, scroll: (p) => p.locator('input.pc-range'), off: 380 },
      { from: 2.1, to: 3.1, drag: (p) => p.locator('input.pc-range'), fx0: 0.15, dx: 70 },
      { at: 3.6, tap: ((p) => p.locator('button', { hasText: /^\s*9 yrs/ }).first()) }] },
    { id: 'p8', dur: 2.4, acts: [{ from: 0, to: 1.0, scroll: H(/what\s*you\s*get/i), off: 40 }] },
    { id: 'p9', dur: 3.6, acts: [{ from: 0, to: 1.0, scroll: H(/7 stops/i), off: 40 }, { at: 1.8, tap: B(/next stop/i, false) }, { at: 2.8, tap: B(/next stop/i, false) }] },
    { id: 'p10', dur: 2.4, acts: [{ from: 0, to: 1.0, scroll: H(/about me/i), off: 40 }] },
    { id: 'p11', dur: 1.4, acts: [{ at: 0.5, tap: (p) => p.locator('a.ap-btn', { hasText: /^\s*whatsapp\s*$/i }).last() }] },
  ],
};
