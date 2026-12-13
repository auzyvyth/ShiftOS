const T = (re, nth = 0) => (p) => p.locator('button', { hasText: re }).nth(nth);
const btnIs = (s, nth = 0) => (p) => p.locator(`button:text-is("${s}")`).nth(nth);
const bottom = (p) => p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
module.exports = {
  h: 728, url: '/semak-loan/demo', fx: ['fx_common.js', 'fx_buyer.js'], wait: 3500,
  setup: async (p) => { await p.route(/\/api\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })); },
  clips: [
    { id: 'b1', dur: 3.4, y: 0, acts: [{ from: 1.4, to: 2.4, scroll: 230 }] },
    { id: 'b2', dur: 2.8, acts: [{ at: 0.5, tap: (p) => p.locator('input[type=checkbox]').nth(0), fx: 0.5 }, { from: 0.9, to: 1.4, scroll: 330 }, { at: 1.6, tap: (p) => p.locator('input[type=checkbox]').nth(1) }] },
    { id: 'b3', dur: 1.0, acts: [{ at: 0.3, tap: T(/^\s*Mula/) }] },
    { id: 'b4', dur: 4.4, acts: [{ at: 0.4, tap: (p) => p.locator('main input').nth(0), text: '7800', cps: 0.16 }, { at: 1.9, tap: (p) => p.locator('main input').nth(1), text: '1200', cps: 0.16 }] },
    { id: 'b5', dur: 3.8, acts: [{ at: 0.4, tap: T(/^\s*Bergaji/) }, { from: 0.8, to: 1.6, scroll: 260 }, { at: 1.9, tap: T(/Kurang 3 bulan/) }, { from: 2.2, to: 2.7, scroll: bottom }, { at: 3.0, tap: T(/Disahkan jawatan/) }] },
    { id: 'b6', dur: 1.0, acts: [{ at: 0.3, tap: T(/^\s*Teruskan/) }] },
    { id: 'b7', dur: 4.6, y: 0, acts: [{ at: 0.6, tap: btnIs('Tidak') }, { at: 1.5, tap: T(/Ya, tiada isu/) }, { from: 1.9, to: 2.7, scroll: bottom }, { at: 3.0, tap: btnIs('Ya', 0) }, { at: 3.7, tap: btnIs('Ya', 1) }] },
    { id: 'b8', dur: 1.0, acts: [{ at: 0.3, tap: T(/^\s*Teruskan/) }] },
    { id: 'b9', dur: 3.6, y: 0, acts: [{ at: 1.0, tap: T(/^\s*9 tahun/) }] },
    { id: 'b10', dur: 1.0, acts: [{ at: 0.3, tap: T(/Lihat keputusan/) }] },
    { id: 'b11', dur: 7.0, y: 0, acts: [{ from: 2.4, to: 3.4, scroll: 330 }, { from: 4.6, to: 5.8, scroll: bottom }] },
    { id: 'b12', dur: 2.2, acts: [{ at: 0.4, tap: T(/^\s*Hantar/) }] },
  ],
};
