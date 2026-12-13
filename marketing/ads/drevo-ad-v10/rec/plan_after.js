const base = require('./plan_seller.js');
module.exports = {
  h: 728, url: '/salesman-premium/leads?stage=after', fx: base.fx, wait: 7000, setup: base.setup,
  clips: [
    { id: 'a1', dur: 3.0, y: 0, acts: [{ at: 1.1, tap: (p) => p.locator('button:has-text("Betulkan dulu")').first() }] },
    { id: 'a2', dur: 3.0, acts: [{ at: 0.4, tap: (p) => p.locator('button:text-is("···")').first() }, { from: 1.3, to: 2.4, scrollIn: (p) => p.getByText('Betulkan 1 dulu').last(), off: 120 }] },
    { id: 'a3', dur: 3.4, acts: [{ at: 0.4, tap: (p) => p.getByText('Betulkan 1 dulu').last() }, { from: 1.2, to: 2.4, scrollIn: (p) => p.getByText('Pautan dihantar').first(), off: 90 }] },
    { id: 'a4', dur: 3.2, acts: [{ from: 0.2, to: 1.6, scrollIn: (p) => p.getByText('Jawapan pembeli').first(), off: 90 }] },
    { id: 'a5', dur: 3.6, acts: [{ from: 0.2, to: 1.6, scrollIn: (p) => p.getByText('Minta dokumen di WhatsApp').first(), off: 420 }, { at: 2.8, tap: (p) => p.getByText('Minta dokumen di WhatsApp').first() }] },
  ],
};
