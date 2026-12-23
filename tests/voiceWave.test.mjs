// CHAT-VOICE: the bars and clock of a voice message (src/components/chat/voiceWave.js).
import assert from 'node:assert/strict';
import { peaksFrom, seedPeaks, clock } from '../src/components/chat/voiceWave.js';

// Loudest bar is full height, quiet stays low, silence does not divide by zero.
assert.deepEqual(peaksFrom(new Float32Array([0, 0.25, -0.5, 0.1]), 2), [0.5, 1]);
assert.deepEqual(peaksFrom(new Float32Array(4), 2), [0, 0]);
assert.equal(peaksFrom(new Float32Array([0.3]), 4).length, 4);

// Stand-in bars: steady per message, different between messages, always visible.
assert.deepEqual(seedPeaks('a', 10), seedPeaks('a', 10));
assert.notDeepEqual(seedPeaks('a', 10), seedPeaks('b', 10));
assert.ok(seedPeaks('a', 36).every((v) => v >= 0.2 && v <= 1));

assert.equal(clock(0), '0:00');
assert.equal(clock(7.9), '0:07');
assert.equal(clock(60), '1:00');
console.log('voiceWave: ok');
