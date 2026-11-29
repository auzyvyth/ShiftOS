// node make-audio-live.cjs -> public/audio/live-<lang>.wav   (the "Drevo untuk Sales Advisor" ad, DrevoLiveV4)
// Every cue comes from the SAME file the picture reads (src/studio/v4-timeline.json) plus the
// recorded taps (src/studio/*.clicks.json), so a sound can never land on the wrong frame.
const fs = require('fs');
const { execFileSync } = require('child_process');
const T = JSON.parse(fs.readFileSync('src/studio/v4-timeline.json', 'utf8'));
const clicks = (name) => JSON.parse(fs.readFileSync(`src/studio/${name}.clicks.json`, 'utf8')).clicks.filter((c) => c.x != null);
const [CARD_IN, CARD_OUT] = T.card;
const CTA = T.cta;
const { beat0, beat, brands, exit } = T.hook;
const LAND = beat0 + (brands.length - 1) * beat;
fs.mkdirSync('public/audio', { recursive: true });

for (const lang of ['ms', 'en']) {
  const C = T.copy[lang];
  const ev = [];
  const e = (t, type, x = {}) => ev.push({ t: +t.toFixed(3), type, ...x });
  // each word pops in as it lands (Say: one word every T.word seconds)
  const say = (phrases, base = 0, g = 0.45) => {
    for (const p of phrases) {
      const n = p.l.join(' ').split(' ').filter(Boolean).length;
      for (let i = 0; i < n; i++) e(base + p.at + i * T.word, 'pop', { g });
    }
  };

  // hook: "Sales Advisor" lands, then one brand per beat (a rising pluck + tick), the red line draws
  e(0.05, 'pop', { g: 0.8 }); e(0.1, 'pop', { g: 0.6 });
  brands.forEach((_, i) => { e(beat0 + i * beat, 'hop', { n: Math.min(6, i) }); e(beat0 + i * beat, 'tick'); });
  e(LAND + 0.05, 'impact', { g: 0.35 }); e(LAND + 0.1, 'swish');
  e(exit[0], 'whoosh');
  say(C.intro);
  // red card "Kenalkan, Drevo": hit on the cut, the logo slams, a swish as the monitor comes up
  e(CARD_IN - 0.04, 'strike', { card: 1 }); e(CARD_IN, 'impact', { g: 0.6, card: 1 }); e(CARD_IN + 0.05, 'pop', { g: 1, card: 1 });
  e(CARD_IN + 0.12, 'pop', { g: 0.9, card: 1 }); e(CARD_OUT, 'swish', { card: 1 });
  e(T.mon[0] + 0.15, 'whoosh');

  // the screen: the narration, each recorded tap, and a whoosh as one feature slides into the next
  say(C.screen);
  T.segs.forEach(([, vs, end, clk], i) => {
    if (clk) for (const c of clicks(clk.replace('{lang}', lang))) { e(vs + c.t, 'click'); e(vs + c.t + 0.02, 'tick'); }
    if (i < T.segs.length - 1) e(end, 'whoosh');
  });
  e(T.segs.find((s) => s[0].startsWith('renewals'))[1] + 0.6, 'ding'); // renewals: the due-soon rows (sample buyers)

  // CTA: a beat of silence, the hit, the phone rises, the words land
  e(CTA, 'impact'); e(CTA + 0.45, 'pop', { g: 0.8 });
  say(C.cta, CTA, 0.5);

  // what happens under the card is not seen, so it is not heard either
  const hidden = (x) => !x.card && x.t >= CARD_IN - 0.05 && x.t < CARD_OUT;
  for (let i = ev.length - 1; i >= 0; i--) if (hidden(ev[i])) ev.splice(i, 1);

  const data = {
    dur: T.dur, ev: ev.sort((a, b) => a.t - b.t),
    beat, beat0, regrid: true, drop: CARD_OUT, busy: 26.4, oct: 38.6,
    silence: [CTA - 0.35, CTA], cta: CTA,
    risers: [[CARD_IN - 1.2, 1.2], [CTA - 1.65, 1.65]],
    breath: [0, 0], ducks: [[CARD_IN, CARD_OUT]],
    arps: [[CARD_OUT + 0.8, 26.4], [38.6, CTA - 0.4]],
  };
  fs.writeFileSync(`public/audio/live-events-${lang}.json`, JSON.stringify(data));
  execFileSync('python3', ['score.py', `public/audio/live-events-${lang}.json`, `public/audio/live-${lang}.wav`], { stdio: 'inherit' });
}
