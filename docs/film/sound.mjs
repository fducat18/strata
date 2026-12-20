// Original soundtrack of the film, synthesised from code: no samples, no licence.
// 120 bpm. Harmony follows the scenes to the nearest beat; accents use exact CUE times.
import { CUE, DURATION } from './scenes.js';
export const SAMPLE_RATE = 48000;
const SR = SAMPLE_RATE, N = DURATION * SR, TAU = Math.PI * 2;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// [start, end, bass, chord notes]
const C=[48,[60,64,67,71]], Am=[45,[57,60,64,67]], F=[41,[57,60,65,67]], G=[43,[59,62,67,69]], Gs=[43,[60,62,67,69]], Dm=[50,[57,62,65,69]], End=[36,[60,64,67,74]];
const CHORDS = [
  [0,2,Am],[2,4,F],[4,7,Gs], [7,9,C],[9,11,Am],[11,13,F], [13,15,C],[15,17,Am],[17,19,F],[19,21,G],
  [21,23,C],[23,25,G],[25,27,Am],[27,29,F], [29,31,Am],[31,33,F],[33,35,C],[35,37,G],[37,39,Gs], [39,41,F],[41,45,End],
];
const chordAt = (t) => CHORDS.find(([a, b]) => t >= a && t < b)?.[2] ?? End;

/** Returns the left and right channels as Float32Arrays. Same samples on every call. */
export function compose() {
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

  for (const [a, b, [, notes]] of CHORDS) notes.forEach((m, i) => pad(a, b, m, 0.032, (i - 1.5) * 0.4));
  // Arpeggio
  const order = [0,2,1,3,2,1,3,2];
  const step = 0.25;
  for (let i = 0, t = 0; t < 41; t = ++i * step) {
    if (t < 7 && i % 2) continue;
    const n = chordAt(t)[1];
    pluck(t, n[order[i % order.length]] + 12, (t < 7 ? 0.1 : 0.13) * (i % 4 ? 0.8 : 1), i % 2 ? 0.35 : -0.35);
  }
  // Bass, drums
  for (const [a, b, [root]] of CHORDS) {
    if (a < 7) { if (a >= 4) bass(a, b - a, root, 0.12); continue; }
    if (a >= 41) { bass(a, b - a, root, 0.2); continue; }
    for (let t = a; t < b; t += 0.5) bass(t + (Math.round((t - a) * 2) % 4 === 3 ? 0.25 : 0), 0.42, root, 0.24);
  }
  for (let t = 7; t < 41; t += 0.5) {
    const beat = Math.round((t - 7) * 2), calm = (t >= 13 && t < 17) || (t >= 37 && t < 39);
    if (!calm || beat % 4 === 0) kick(t, 0.42);
    if (beat % 2 && t >= 9 && !calm) clap(t, 0.2);
    if (t >= 9) { hat(t + 0.25, 0.07, 0.3); if (t >= 21 && t < 37) hat(t, 0.035, -0.3); }
  }
  kick(41, 0.45);
  // Sounds tied to what moves on screen
  const fx = 0.9;
  [[0.5,69],[1.5,72],[2.5,76],[3.5,79],[3.75,81],[4,84],[4.25,86]].forEach(([t, m], i) => mallet(t, m, 0.17*fx, (i%2?1:-1)*0.4));
  [60,64,67,72,76,79,84].forEach((m, i) => { const t = CUE.stacked + i*0.22 + 0.5; mallet(t, m, 0.2*fx, 0.25); kick(t, 0.13); });
  const c = CUE.netWorth;
  for (let i = 0; i < 9; i++) mallet(c + 0.45 + i*0.09, 79 + [0,2,5][i%3], 0.045*fx, 0.2);   // owned counts up
  [76,72,69].forEach((m, i) => mallet(c + 2.15 + i*0.16, m, 0.12*fx, -0.2));                   // owed
  [72,76,81,84].forEach((m, i) => mallet(c + 4.5 + i*0.09, m, 0.16*fx, 0));                    // net worth lands
  sweep(CUE.growth - 0.6, 1.2, 0.2); sweep(CUE.growth + 2.5, 4.6, 0.16);
  [84,79,84,88].forEach((m, i) => mallet(CUE.growth + 6.6 + i*0.1, m, 0.1*fx, 0.3));
  const f = CUE.financing;
  [69,72,76].forEach((m, i) => mallet(f + 1.55 + i*0.35, m, 0.19*fx, (i-1)*0.6));
  for (let i = 0; i < 7; i++) mallet(f + 3.3 + i*0.13, 81 - i*2 - (i>3), 0.06*fx, -0.5);
  [57,64].forEach((m) => mallet(f + 5.7, m, 0.15*fx, -0.6)); [79,84].forEach((m, i) => mallet(f + 5.95 + i*0.12, m, 0.13*fx, 0.5));
  [65,67,69,72,76,79,84].forEach((m, i) => mallet(CUE.close + 0.35 + i*0.11, m, 0.18*fx, 0));
  [60,67,72,76,83].forEach((m, i) => pluck(41 + i*0.06, m, 0.16, (i-2)*0.25));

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
    const t = i / SR, k = Math.min(1, t / 0.05) * Math.min(1, Math.max(0, (DURATION - 0.1 - t) / 1.8));
    L[i] = Math.tanh((L[i] + rl[i] * 0.9) * 1.1) * k; R[i] = Math.tanh((R[i] + rr[i] * 0.9) * 1.1) * k;
  }
  return [L, R];
}
