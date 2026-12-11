'use strict';
/**
 * Pure mixing helpers (no Discord imports — host-testable).
 *
 * Discord voice = 48 kHz stereo s16le after Opus decode.
 * Gameplay Live mixer = 48 kHz mono s16le, 1024-sample frames.
 * Bot har 20 ms me 960-sample mono frame bhejta hai
 * (960 @ 48 kHz = 20 ms, Discord ka apna frame size).
 */
const SAMPLE_RATE = 48000;
const FRAME_SAMPLES = 960; // 20 ms

/** Stereo s16le Buffer -> mono Int16Array (L+R)/2, saturating nahi chahiye: average hamesha range me. */
function stereoToMono(buf) {
  const frames = Math.floor(buf.length / 4);
  const out = new Int16Array(frames);
  for (let i = 0; i < frames; i++) {
    const l = buf.readInt16LE(i * 4);
    const r = buf.readInt16LE(i * 4 + 2);
    out[i] = Math.round((l + r) / 2);
  }
  return out;
}

/**
 * Per-user sample queues ko ek 960-sample frame me mix karta hai.
 * Har user se 960 samples liye jate hain (kam ho to baaki silence),
 * sum saturating clamp ke saath. Return: { pcm: Buffer, active: bool }
 * active=false matlab kisi ke paas data nahi tha (pure silence —
 * caller frame bhejta hi nahi, DTX style, bandwidth bachta hai).
 */
class VoiceMixer {
  constructor() {
    this.queues = new Map(); // userId -> Int16Array[] chunks + offset
  }

  push(userId, mono) {
    if (!mono || mono.length === 0) return;
    let q = this.queues.get(userId);
    if (!q) {
      q = { chunks: [], offset: 0, total: 0 };
      this.queues.set(userId, q);
    }
    q.chunks.push(mono);
    q.total += mono.length;
    // Lag rokne ke liye: 1 second se zyada backlog ho to purana gira do.
    while (q.total > SAMPLE_RATE && q.chunks.length > 1) {
      const dropped = q.chunks.shift();
      q.total -= dropped.length - q.offset;
      q.offset = 0;
    }
  }

  remove(userId) {
    this.queues.delete(userId);
  }

  clear() {
    this.queues.clear();
  }

  get userCount() {
    return this.queues.size;
  }

  mixFrame() {
    const out = new Int16Array(FRAME_SAMPLES);
    let active = false;
    for (const q of this.queues.values()) {
      if (q.total <= 0) continue;
      active = true;
      let written = 0;
      while (written < FRAME_SAMPLES && q.chunks.length > 0) {
        const chunk = q.chunks[0];
        const avail = chunk.length - q.offset;
        const take = Math.min(avail, FRAME_SAMPLES - written);
        for (let i = 0; i < take; i++) {
          const sum = out[written + i] + chunk[q.offset + i];
          out[written + i] = sum > 32767 ? 32767 : sum < -32768 ? -32768 : sum;
        }
        written += take;
        q.offset += take;
        q.total -= take;
        if (q.offset >= chunk.length) {
          q.chunks.shift();
          q.offset = 0;
        }
      }
    }
    return { pcm: Buffer.from(out.buffer, out.byteOffset, out.byteLength), active };
  }
}

module.exports = { SAMPLE_RATE, FRAME_SAMPLES, stereoToMono, VoiceMixer };
