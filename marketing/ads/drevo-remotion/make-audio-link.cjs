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
  for (const [k, n] of Object.entries(W[lang])) for (let i = 0; i < n; i++) e(headAt[k] + i * 0.065, 'pop', { g: 0.3 });
  // Soft and only on the moment (owner, 2026-12-09: no whooshes, nothing lazy-and-long, nothing early).
  e(0, 'impact', { g: 0.35 });                                     // the opening line lands
  e(S.thread.at + 0.15, 'pop', { g: 0.45 });                       // the phone settles
  e(B.r1, 'ding', { g: 0.35 });                                    // Seller 1's number arrives
  e(B.hA, 'softdown');                                             // the number is ringed: "uh-oh", over in ~0.6 s
  e(B.r2, 'softup');                                               // the link arrives
  e(B.in1 + 0.25, 'softdown', { g: 0.8 });                         // camera has settled on Seller 1
  e(B.in2 + 0.25, 'softup', { g: 0.9 });                           // camera has settled on the Drevo reply
  e(B.pick, 'softup', { big: true });                              // the link wins
  e(B.tapPrev, 'tap');
  e(B.swap, 'pop', { g: 0.35 });                                   // the car page opens
  e(B.tapContact, 'tap');
  e(B.sheet, 'pop', { g: 0.35 });                                  // the contact sheet is up
  e(B.tapWa, 'tap');
  e(B.chat, 'pop', { g: 0.35 });                                   // the chat is up
  e(B.ringMsg, 'softup', { big: true, g: 0.85 });                  // the message is already written
  e(S.card.at, 'impact', { g: 0.3 }); e(S.card.at + 0.1, 'pop', { g: 0.5 }); e(S.card.at + 0.4, 'pop', { g: 0.5 });
  e(S.cta.at, 'impact', { g: 0.3 }); e(S.cta.at + 1.1, 'pop', { g: 0.45 }); e(S.cta.at + 1.5, 'pop', { g: 0.4 });
  const base = {
    dur: TL.dur, ev: ev.sort((a, b) => a.t - b.t),
    silence: [S.cta.at - 0.35, S.cta.at], cta: S.cta.at,
    breath: [B.r1, B.r2],
    dull: [[B.r1, B.r2], [B.in1, B.out1 + 0.25]],                   // the number parts: thin, empty music
    risers: [],
    ducks: [[S.card.at, S.card.end]],
    arps: [[B.pick, S.card.at - 0.05]],                             // once the link wins: bright and busy
  };
  for (const [name, extra] of [[`link-${lang}`, {}], [`link-fx-${lang}`, { fxOnly: true }]]) {
    const json = `public/audio/${name}-events.json`;
    fs.writeFileSync(json, JSON.stringify({ ...base, ...extra }));
    execFileSync('python3', ['score.py', json, `public/audio/${name}.wav`], { stdio: 'inherit' });
  }
}
