// node make-audio-link.cjs -> public/audio/link-<lang>.wav (full mix) + link-fx-<lang>.wav (effects only)
// Every cue comes from the ONE timing file the picture reads (src/link/timeline.json): scene starts
// and the thread scene's beats. Sound tells the story (owner, 2026-12-09): the number is lazy and
// disappointing ("malas", music thins out), the link is the answer ("ini dia", music comes back bright).
const fs = require('fs');
const { execFileSync } = require('child_process');
const TL = JSON.parse(fs.readFileSync('src/link/timeline.json', 'utf8'));
const S = {}; for (const [k, at, len] of TL.scenes) S[k] = { at, end: at + len };
const B = {}; for (const [k, v] of Object.entries(TL.beats)) B[k] = S.thread.at + v;   // beats, in ad time
// words per headline (each word pops in, 0.065 s apart), per language. The opening line is 'instant'
// (all words at once), so it gets the impact only.
const W = {
  ms: { open: 0, hA: 5, hQ: 7, hB: 5, hC: 6 },
  en: { open: 0, hA: 6, hQ: 9, hB: 6, hC: 6 },
};
const headAt = { open: 0.05, hA: B.hA, hQ: B.hQ, hB: B.hB, hC: B.hC };
fs.mkdirSync('public/audio', { recursive: true });
for (const lang of ['ms', 'en']) {
  const ev = [];
  const e = (t, type, x = {}) => ev.push({ t: +t.toFixed(3), type, ...x });
  for (const [k, n] of Object.entries(W[lang])) for (let i = 0; i < n; i++) e(headAt[k] + i * 0.065, 'pop', { g: 0.6 });
  e(0, 'impact', { g: 0.6 });                                      // the opening line hits
  e(S.thread.at, 'whoosh'); e(S.thread.at + 0.15, 'pop', { g: 0.8 }); // the phone rises
  // the number: it arrives, and the line about it gets the let-down sound
  e(B.r1, 'ding', { g: 0.8 });
  e(B.hA + 0.45, 'malas');
  // the link arrives: the first taste of "this is it"
  e(B.r2, 'inidia', { big: false });
  // the question: in on Seller 1 (meh), out, in on the Drevo reply (ini dia), out
  e(B.in1, 'whoosh'); e(B.in1 + 0.3, 'meh');
  e(B.out1, 'whoosh');
  e(B.in2, 'whoosh'); e(B.in2 + 0.3, 'inidia', { big: false });
  e(B.out2, 'whoosh');
  // the answer: the number dims, the link is ringed, the big "ini dia", then the tap
  e(B.pick, 'inidia', { big: true });
  e(B.tapPrev, 'click'); e(B.tapPrev + 0.02, 'tick');
  e(B.swap, 'whoosh');                                              // the car page opens
  e(B.zoom, 'whoosh');                                              // camera moves down to Contact
  e(B.tapContact, 'click'); e(B.tapContact + 0.02, 'tick');
  e(B.sheet, 'swish');                                              // the contact sheet slides up
  e(B.ringWa, 'tick'); e(B.ringWa + 0.02, 'pop', { g: 0.6 });
  e(B.tapWa, 'click'); e(B.tapWa + 0.02, 'tick');
  e(B.chat, 'swish');                                               // the chat slides up
  e(B.ringMsg, 'win');                                              // the message is already written
  // the red card: strike, hit, one pop per line
  e(S.card.at - 0.04, 'strike'); e(S.card.at, 'impact', { g: 0.55 }); e(S.card.at + 0.1, 'pop', { g: 1 }); e(S.card.at + 0.4, 'pop', { g: 1 });
  e(S.card.end, 'swish');
  // the end card: logo, then the CTA build pops
  e(S.cta.at, 'impact'); e(S.cta.at + 0.05, 'pop', { g: 0.8 }); e(S.cta.at + 1.1, 'pop', { g: 0.8 }); e(S.cta.at + 1.5, 'pop', { g: 0.6 });
  const base = {
    dur: TL.dur, ev: ev.sort((a, b) => a.t - b.t),
    silence: [S.cta.at - 0.35, S.cta.at], cta: S.cta.at,
    breath: [B.r1, B.r2],
    dull: [[B.r1, B.r2], [B.in1, B.out1 + 0.25]],                   // the number parts: thin, empty music
    risers: [[B.ringMsg, S.card.at - B.ringMsg], [S.cta.at - 1.65, 1.3]],
    ducks: [[S.card.at, S.card.end]],
    arps: [[B.pick, S.card.at - 0.05]],                             // once the link wins: bright and busy
  };
  for (const [name, extra] of [[`link-${lang}`, {}], [`link-fx-${lang}`, { fxOnly: true }]]) {
    const json = `public/audio/${name}-events.json`;
    fs.writeFileSync(json, JSON.stringify({ ...base, ...extra }));
    execFileSync('python3', ['score.py', json, `public/audio/${name}.wav`], { stdio: 'inherit' });
  }
}
