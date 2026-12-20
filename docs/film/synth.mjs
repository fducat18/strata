// Small synthesiser shared by the soundtracks: instruments, stereo reverb and final fade.
// No samples, no randomness: the same calls always give the same sound.
export const SAMPLE_RATE = 48000;
const SR = SAMPLE_RATE, TAU = Math.PI * 2;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Instruments for a piece of `duration` seconds. Call finish() last to get [left, right]. */
export function createSynth(duration) {
  const N = duration * SR;
  const L = new Float32Array(N), R = new Float32Array(N), SL = new Float32Array(N), SR_ = new Float32Array(N);
  let seed = 7; const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31) - 1;
  const add = (at, len, gain, pan, send, fn) => {
    const s = Math.round(at * SR), l = Math.cos((pan + 1) * Math.PI / 4) * gain, r = Math.sin((pan + 1) * Math.PI / 4) * gain;
    for (let i = 0; i < len * SR && s + i < N; i++) {
      const v = fn(i / SR) * Math.min(1, (len - i / SR) / 0.02);
      L[s+i] += v*l; R[s+i] += v*r; SL[s+i] += v*l*send; SR_[s+i] += v*r*send;
    }
  };
  // instruments
  const pluck = (at, m, g, pan = 0) => { const f = hz(m); add(at, 1.6, g, pan, 0.45, (t) =>
    Math.min(1, t / 0.004) * Math.exp(-t * 3.6) * Math.sin(TAU*f*t + 1.5*Math.exp(-t*9)*Math.sin(TAU*f*2*t) + 0.35*Math.exp(-t*30)*Math.sin(TAU*f*7*t))); };
  const mallet = (at, m, g, pan = 0) => { const f = hz(m); add(at, 1.2, g, pan, 0.5, (t) =>
    Math.min(1, t / 0.002) * (Math.exp(-t*6)*Math.sin(TAU*f*t) + 0.3*Math.exp(-t*22)*Math.sin(TAU*f*3.93*t))); };
  const pad = (a, b, m, g, pan) => { const f = hz(m), len = b - a + 0.7; add(a, len, g, pan, 0.6, (t) => {
    const e = Math.min(1, t / 0.5) * Math.min(1, (len - t) / 0.7); let v = 0;
    for (const d of [0.997, 1.003]) for (let h = 1; h <= 5; h++) v += Math.sin(TAU*f*d*h*t + h) / h ** 1.9;
    return v * e; }); };
  const bass = (at, len, m, g) => { const f = hz(m); add(at, len, g, 0, 0.03, (t) =>
    Math.min(1, t/0.008) * Math.exp(-t*1.4) * Math.tanh(1.6*(Math.sin(TAU*f*t) + 0.35*Math.sin(TAU*f*2*t)))); };
  const kick = (at, g) => add(at, 0.32, g, 0, 0.02, (t) => Math.exp(-t*13) * Math.sin(TAU*(48*t + 5.5*(1-Math.exp(-t*28)))));
  const hat = (at, g, pan) => { let p = 0; add(at, 0.07, g, pan, 0.1, (t) => { const n = noise(), v = n - p; p = n; return v * Math.exp(-t*75); }); };
  const clap = (at, g) => { let p = 0, q = 0; add(at, 0.22, g, 0.05, 0.35, (t) => { const n = noise(); p += 0.35*(n-p); q += 0.08*(p-q); return (p-q) * Math.exp(-t*20) * 2; }); };
  const sweep = (at, len, g) => { let p = 0, q = 0; add(at, len, g, 0, 0.4, (t) => { const k = t/len, a = 0.02 + 0.22*k; p += a*(noise()-p); q += a*0.3*(p-q); return (p-q) * Math.sin(Math.PI * k ** 1.6) * 2; }); };

  /** Adds the reverb and the opening and closing fades. */
  const finish = () => {
    // Small stereo reverb: damped combs then allpasses
    const reverb = (x, offset) => {
      const y = new Float32Array(N);
      for (const [d, g] of [[1687,.80],[1931,.79],[2053,.78],[2251,.77],[2473,.76],[2687,.75]]) {
        const D = d + offset, buf = new Float32Array(D); let lp = 0;
        for (let i = 0; i < N; i++) { const o = buf[i % D]; lp += 0.5 * (o - lp); buf[i % D] = x[i] + lp * g; y[i] += o / 6; }
      }
      for (const d of [347, 113]) { const buf = new Float32Array(d); for (let i = 0; i < N; i++) { const b = buf[i % d], o = b - 0.5 * y[i]; buf[i % d] = y[i] + 0.5 * o; y[i] = o; } }
      return y;
    };
    const rl = reverb(SL, 0), rr = reverb(SR_, 37);
    for (let i = 0; i < N; i++) {
      const t = i / SR, k = Math.min(1, t / 0.05) * Math.min(1, Math.max(0, (duration - 0.1 - t) / 1.8));
      L[i] = Math.tanh((L[i] + rl[i] * 0.9) * 1.1) * k; R[i] = Math.tanh((R[i] + rr[i] * 0.9) * 1.1) * k;
    }
    return [L, R];
  };
  return { pluck, mallet, pad, bass, kick, hat, clap, sweep, finish };
}
