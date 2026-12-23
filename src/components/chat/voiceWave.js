// CHAT-VOICE: the pure sums behind a voice message's bars (tests/voiceWave.test.mjs).
// Used by: VoicePlayer.jsx (a recording's bars and clock) and voiceNote.jsx (the clock while recording).

// The loudest point of each slice of the recording, as bar heights from 0 to 1.
export function peaksFrom(samples, bars) {
  const size = Math.max(1, Math.floor(samples.length / bars));
  const out = [];
  for (let b = 0; b < bars; b += 1) {
    let top = 0;
    const end = Math.min(samples.length, (b + 1) * size);
    for (let i = b * size; i < end; i += 1) top = Math.max(top, Math.abs(samples[i]));
    out.push(top);
  }
  const loudest = Math.max(...out) || 1;
  return out.map((v) => v / loudest);
}

// Stand-in bars for a recording the browser may not read (a Facebook / Instagram link):
// the same message always draws the same shape. It is NOT the sound.
export function seedPeaks(seed, bars) {
  let n = 2166136261;
  for (const c of String(seed)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  return Array.from({ length: bars }, () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return 0.2 + (n / 4294967295) * 0.8;
  });
}

export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
