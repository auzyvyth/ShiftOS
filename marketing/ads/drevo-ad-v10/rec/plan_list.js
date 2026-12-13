const base = require('./plan_seller.js');
const pill = (re) => (p) => p.locator('button', { hasText: re }).first();
module.exports = {
  h: 728, url: '/salesman-premium/leads', fx: base.fx, wait: 9000, setup: base.setup,
  clips: [
    { id: 'q1', dur: 6.4, y: 0, acts: [
      { from: 0.9, to: 2.6, scroll: (p) => p.getByText('Mei Ling', { exact: true }).first(), off: 90 },
      { from: 3.6, to: 4.4, scroll: 0 },
      { at: 4.9, tap: pill(/^\s*Sedia\s*2/) },
    ] },
  ],
};
