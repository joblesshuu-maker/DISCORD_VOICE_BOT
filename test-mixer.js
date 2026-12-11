'use strict';
const assert = require('assert');
const { VoiceMixer, stereoToMono, FRAME_SAMPLES } = require('./mixer');

// stereo -> mono average
const stereo = Buffer.alloc(8);
stereo.writeInt16LE(1000, 0); stereo.writeInt16LE(3000, 2);
stereo.writeInt16LE(-2000, 4); stereo.writeInt16LE(2000, 6);
assert.deepStrictEqual([...stereoToMono(stereo)], [2000, 0]);

// khali mixer = silence, active false
const m = new VoiceMixer();
let f = m.mixFrame();
assert.strictEqual(f.active, false);
assert.strictEqual(f.pcm.length, FRAME_SAMPLES * 2);

// ek user, aadha frame data -> baaki silence
m.push('u1', new Int16Array(480).fill(100));
f = m.mixFrame();
assert.strictEqual(f.active, true);
assert.strictEqual(f.pcm.readInt16LE(0), 100);
assert.strictEqual(f.pcm.readInt16LE(479 * 2), 100);
assert.strictEqual(f.pcm.readInt16LE(480 * 2), 0);

// do user mix + clamp
m.push('u1', new Int16Array(FRAME_SAMPLES).fill(30000));
m.push('u2', new Int16Array(FRAME_SAMPLES).fill(30000));
f = m.mixFrame();
assert.strictEqual(f.pcm.readInt16LE(0), 32767);

// frame se zyada data agle frame me jata hai
m.push('u1', new Int16Array(FRAME_SAMPLES + 10).fill(7));
f = m.mixFrame();
assert.strictEqual(f.pcm.readInt16LE(0), 7);
f = m.mixFrame();
assert.strictEqual(f.active, true);
assert.strictEqual(f.pcm.readInt16LE(9 * 2), 7);
assert.strictEqual(f.pcm.readInt16LE(10 * 2), 0);

console.log('mixer test PASS');
