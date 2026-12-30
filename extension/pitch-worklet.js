// pitch-worklet.js — Stereo WSOLA (Waveform Similarity Overlap-Add) AudioWorkletProcessor
// Shifts pitch independently of playback speed (-12..+12 st & fine ±100 cents / Hz tuning)
// with phase-aligned stereo Hann overlap-add and click-free bypass at 0 st.

'use strict';

class CassettePitchProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      {
        name: 'semitones',
        defaultValue: 0,
        minValue: -14,
        maxValue: 14,
        automationRate: 'k-rate',
      },
      {
        name: 'enabled',
        defaultValue: 0,
        minValue: 0,
        maxValue: 1,
        automationRate: 'k-rate',
      },
    ];
  }

  constructor() {
    super();

    this.RING_SIZE = 16384;
    this.RING_MASK = this.RING_SIZE - 1;
    this.POS_WRAP = 1048576; // 64 * RING_SIZE: keeps float positions bounded for multi-day sessions
    this.WIN_SIZE = 2048; // ~42.6ms @ 48kHz
    this.HOP_SIZE = this.WIN_SIZE >> 1; // 1024 samples (50% overlap)
    this.SEARCH_RADIUS = 256; // ±5.3ms phase-alignment window
    this.MATCH_LEN = 192;

    this.ringL = new Float32Array(this.RING_SIZE);
    this.ringR = new Float32Array(this.RING_SIZE);
    this.hann = new Float32Array(this.WIN_SIZE);
    for (let i = 0; i < this.WIN_SIZE; i += 1) {
      this.hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / this.WIN_SIZE));
    }

    this.writePos = 0;
    this.wetGain = 0; // Smoothed crossfade between dry bypass and wet pitch shift

    // Two staggered 50%-overlapping grains
    this.grains = [
      { readPos: 0, winPos: 0, rate: 1 },
      { readPos: 0, winPos: this.HOP_SIZE, rate: 1 },
    ];
    this.initialized = false;
  }

  readSample(ring, pos) {
    const i0 = Math.floor(pos);
    const frac = pos - i0;
    const m = this.RING_MASK;
    const s0 = ring[i0 & m];
    const s1 = ring[(i0 + 1) & m];
    return s0 + (s1 - s0) * frac;
  }

  // Search around `targetPos` for the offset that best matches `refPos` (mono sum for stereo coherence)
  findBestOffset(refPos, targetPos, rate) {
    const m = this.RING_MASK;
    const rL = this.ringL;
    const rR = this.ringR;
    const search = this.SEARCH_RADIUS;
    const matchLen = this.MATCH_LEN;

    // Coarse search (step 4), then fine refinement (±3 around coarse winner)
    let bestOff = 0;
    let bestScore = -Infinity;

    const scoreOffset = (off) => {
      let dot = 0;
      let normA = 1e-9;
      let normB = 1e-9;
      for (let k = 0; k < matchLen; k += 2) {
        const aIdx = Math.floor(refPos + k * rate) & m;
        const bIdx = Math.floor(targetPos + off + k * rate) & m;
        const a = rL[aIdx] + rR[aIdx];
        const b = rL[bIdx] + rR[bIdx];
        dot += a * b;
        normA += a * a;
        normB += b * b;
      }
      return dot / Math.sqrt(normA * normB);
    };

    for (let off = -search; off <= search; off += 4) {
      const s = scoreOffset(off);
      if (s > bestScore) {
        bestScore = s;
        bestOff = off;
      }
    }

    const fineStart = Math.max(-search, bestOff - 3);
    const fineEnd = Math.min(search, bestOff + 3);
    for (let off = fineStart; off <= fineEnd; off += 1) {
      const s = scoreOffset(off);
      if (s > bestScore) {
        bestScore = s;
        bestOff = off;
      }
    }

    return bestOff;
  }

  resetGrain(grain, otherGrain, rate) {
    const safeBack = Math.ceil(this.WIN_SIZE * Math.max(1, rate)) + this.SEARCH_RADIUS + 256;
    const targetPos = this.writePos - safeBack;

    let bestOff = 0;
    if (this.initialized && this.writePos > safeBack + this.MATCH_LEN) {
      // Natural continuation point of the currently active other grain
      const refPos = otherGrain.readPos;
      bestOff = this.findBestOffset(refPos, targetPos, rate);
    }

    grain.readPos = targetPos + bestOff;
    grain.winPos = 0;
    grain.rate = rate;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;

    const outL = output[0];
    const outR = output.length > 1 ? output[1] : null;
    const blockLen = outL.length;

    if (!input || input.length === 0 || !input[0]) {
      outL.fill(0);
      if (outR) outR.fill(0);
      return true;
    }

    const inL = input[0];
    const inR = input.length > 1 ? input[1] : inL;

    const semitones = parameters.semitones[0];
    const enabled = parameters.enabled[0] >= 0.5;
    const shouldProcess = enabled && Math.abs(semitones) >= 0.005;
    const targetWet = shouldProcess ? 1 : 0;

    // Fast bit-exact dry bypass when inactive and fade has settled
    if (!shouldProcess && this.wetGain <= 0.0001) {
      for (let i = 0; i < blockLen; i += 1) {
        const l = inL[i];
        const r = inR[i];
        const idx = this.writePos & this.RING_MASK;
        this.ringL[idx] = l;
        this.ringR[idx] = r;
        this.writePos += 1;
        outL[i] = l;
        if (outR) outR[i] = r;
      }
      this.wetGain = 0;
      if (this.writePos >= this.POS_WRAP) {
        const shift = this.POS_WRAP;
        this.writePos -= shift;
        if (this.initialized) {
          this.grains[0].readPos -= shift;
          this.grains[1].readPos -= shift;
        }
      }
      return true;
    }

    const pitchRate = Math.pow(2, semitones / 12);
    const g0 = this.grains[0];
    const g1 = this.grains[1];
    const hann = this.hann;

    if (!this.initialized && this.writePos >= this.WIN_SIZE * 2) {
      const safeBack = Math.ceil(this.WIN_SIZE * Math.max(1, pitchRate)) + this.SEARCH_RADIUS + 256;
      g0.readPos = this.writePos - safeBack;
      g0.winPos = 0;
      g0.rate = pitchRate;
      g1.readPos = this.writePos - safeBack + this.HOP_SIZE * pitchRate;
      g1.winPos = this.HOP_SIZE;
      g1.rate = pitchRate;
      this.initialized = true;
    }

    const wetStep = (targetWet - this.wetGain) / blockLen;

    for (let i = 0; i < blockLen; i += 1) {
      const dryL = inL[i];
      const dryR = inR[i];
      const wIdx = this.writePos & this.RING_MASK;
      this.ringL[wIdx] = dryL;
      this.ringR[wIdx] = dryR;
      this.writePos += 1;

      this.wetGain += wetStep;

      if (!this.initialized) {
        outL[i] = dryL;
        if (outR) outR[i] = dryR;
        continue;
      }

      if (g0.winPos >= this.WIN_SIZE) {
        this.resetGrain(g0, g1, pitchRate);
      }
      if (g1.winPos >= this.WIN_SIZE) {
        this.resetGrain(g1, g0, pitchRate);
      }

      const w0 = hann[g0.winPos];
      const w1 = hann[g1.winPos];

      const wetL =
        this.readSample(this.ringL, g0.readPos) * w0 +
        this.readSample(this.ringL, g1.readPos) * w1;
      const wetR =
        this.readSample(this.ringR, g0.readPos) * w0 +
        this.readSample(this.ringR, g1.readPos) * w1;

      g0.readPos += g0.rate;
      g0.winPos += 1;
      g1.readPos += g1.rate;
      g1.winPos += 1;

      const wet = this.wetGain;
      const dry = 1 - wet;
      outL[i] = dryL * dry + wetL * wet;
      if (outR) outR[i] = dryR * dry + wetR * wet;
    }

    if (targetWet === 0 && this.wetGain < 0.001) {
      this.wetGain = 0;
    } else if (targetWet === 1 && this.wetGain > 0.999) {
      this.wetGain = 1;
    }

    if (this.writePos >= this.POS_WRAP) {
      const shift = this.POS_WRAP;
      this.writePos -= shift;
      this.grains[0].readPos -= shift;
      this.grains[1].readPos -= shift;
    }

    return true;
  }
}

registerProcessor('cassette-pitch-processor', CassettePitchProcessor);
