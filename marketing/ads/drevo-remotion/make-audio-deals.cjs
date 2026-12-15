// node make-audio-deals.cjs -> public/audio/deals-ms.wav (same score.py engine as the renewals ad)
// Cues come from src/deals/timeline.json and the moments set in src/deals/Deals.jsx.
const fs = require('fs');
const { execFileSync } = require('child_process');
const T = JSON.parse(fs.readFileSync('src/deals/timeline.json', 'utf8'));
const S = {}; for (const [k, at, len] of T.scenes) S[k] = { at, end: at + len };
const ev = [];
const e = (t, type, x = {}) => ev.push({ t: +t.toFixed(3), type, ...x });
// headline words pop in (hook starts already built, so its words are heard only as it settles)
const words = { logo: 4, deals: 5, intro: 7, offer: 4, page: 12, cta: 3 };
const headAt = { logo: 0.05, deals: 0.05, intro: 0.05, offer: 0.05, page: 0.05, cta: 0.05 };
for (const [k, n] of Object.entries(words)) for (let i = 0; i < n; i++) e(S[k].at + headAt[k] + i * 0.065, 'pop', { g: 0.5 });
e(0.3, 'whoosh');
// hook: three chat bubbles land
e(0.15, 'pop', { g: 0.8 }); e(1.2, 'key'); e(1.25, 'pop', { g: 0.8 }); e(2.3, 'key'); e(2.35, 'pop', { g: 0.8 });
// logo reveal
e(S.logo.at + 0.1, 'impact', { g: 0.7 }); e(S.logo.at + 0.15, 'ding');
// buyer card: spotlight, tap WhatsApp, Compare sheet rises
e(S.deals.at + 0.4, 'whoosh'); e(S.deals.at + 2.2, 'click'); e(S.deals.at + 3.0, 'swish'); e(S.deals.at + 3.1, 'chime');
// seller prompt: tap Mula, the end-date spotlight
e(S.intro.at + 1.5, 'click'); e(S.intro.at + 1.52, 'tick'); e(S.intro.at + 1.6, 'whoosh');
// offer: spotlight on rebate + gifts, then Siap
e(S.offer.at + 0.1, 'tick'); e(S.offer.at + 2.6, 'win');
// page: slider, tap Tanya, booking form
e(S.page.at + 1.0, 'tick'); e(S.page.at + 2.1, 'swish'); e(S.page.at + 2.2, 'pop', { g: 0.7 });
// end card
e(S.cta.at, 'impact'); e(S.cta.at + 0.6, 'pop', { g: 0.8 }); e(S.cta.at + 0.65, 'chime');
const data = { dur: T.dur, ev: ev.sort((a, b) => a.t - b.t), silence: [S.cta.at - 0.35, S.cta.at], cta: S.cta.at,
  risers: [[S.logo.at - 0.8, 0.8], [S.offer.at - 1.0, 1.0], [S.cta.at - 1.6, 1.25]], breath: [S.logo.at, S.logo.end], ducks: [],
  arps: [[S.deals.at, S.intro.at], [S.offer.at, S.page.at]] };
fs.mkdirSync('public/audio', { recursive: true });
fs.writeFileSync('public/audio/deals-events-ms.json', JSON.stringify(data));
execFileSync('python3', ['score.py', 'public/audio/deals-events-ms.json', 'public/audio/deals-ms.wav'], { stdio: 'inherit' });
