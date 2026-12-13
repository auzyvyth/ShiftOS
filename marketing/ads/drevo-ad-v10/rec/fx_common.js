try {
  localStorage.setItem('xdrive_cookie_consent', JSON.stringify({ v: 1, analytics: true, preferences: true, ts: Date.now() }));
  localStorage.setItem('drevo_lang', 'ms');
} catch {}
// Show links as the live site would: drevo.my, not this local server.
document.addEventListener('DOMContentLoaded', () => {
  const fix = (n) => { if (n.nodeType === 3 && n.nodeValue.includes('localhost:5300')) n.nodeValue = n.nodeValue.replace(/https?:\/\/localhost:5300/g, 'https://drevo.my'); };
  const walk = (root) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) fix(n); };
  new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') fix(m.target); m.addedNodes.forEach((a) => (a.nodeType === 3 ? fix(a) : a.nodeType === 1 && walk(a))); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
});
