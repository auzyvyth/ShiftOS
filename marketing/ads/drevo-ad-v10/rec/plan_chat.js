module.exports = {
  h: 728, url: '/rec/chat.html?m=link', fx: [], wait: 800,
  clips: [
    { id: 'w1', dur: 3.6, acts: [{ at: 0.3, run: (p) => p.evaluate(() => window.show()) }, { at: 2.9, tap: (p) => p.locator('#link a') }] },
  ],
};
