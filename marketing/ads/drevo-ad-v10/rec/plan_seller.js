const dots = (p) => p.locator('button:text-is("···")').nth(4);
module.exports = {
  h: 728, url: '/salesman-premium/leads', fx: ['fx_common.js', 'fx_seller.js'], wait: 7000,
  setup: async (p) => {
    await p.evaluate(() => { window.open = () => ({ close() {}, location: {} }); });
    const x = p.locator('button[aria-label*="utup"], button[aria-label*="ismiss"]'); // toast close, if any
    await p.waitForTimeout(300);
    const toastX = p.locator('text=pembeli tunggu dihubungi').locator('xpath=ancestor::div[1]//button');
    if (await toastX.count()) await toastX.first().click().catch(() => {});
    await p.waitForTimeout(500);
    for (let k = 0; k < 3; k++) { const sk = p.getByText('Langkau', { exact: true }); if (await sk.count()) { await sk.first().click().catch(() => {}); await p.waitForTimeout(500); } }
  },
  clips: [
    { id: 's1', dur: 3.0, y: 0, acts: [{ from: 0.8, to: 2.2, scroll: (p) => p.getByText('Hafiz', { exact: true }).first(), off: 300 }] },
    { id: 's2', dur: 3.0, acts: [{ at: 0.4, tap: dots }, { from: 1.4, to: 2.4, scrollIn: (p) => p.getByText('Pilih varian', { exact: false }).first(), off: 160 }] },
    { id: 's3', dur: 2.6, acts: [{ at: 0.5, tap: (p) => p.locator('button:has-text("1.5TD Premium")').first() }, { from: 1.2, to: 2.0, scrollIn: (p) => p.getByText('Hantar semakan loan di WhatsApp').first(), off: 300 }] },
    { id: 's4', dur: 4.2, acts: [{ at: 0.4, tap: (p) => p.getByText('Hantar semakan loan di WhatsApp').first() }, { at: 1.4, tap: (p) => p.locator('input').last(), text: '5000', cps: 0.16, clear: true }, { at: 3.3, tap: (p) => p.getByText('Simpan rebat dan hantar').first() }] },
  ],
};
