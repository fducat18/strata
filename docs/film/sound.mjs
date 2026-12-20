// Original soundtrack of the film, synthesised from code: no samples, no licence.
// 120 bpm. Harmony follows the scenes to the nearest beat; accents use exact CUE times.
import { CUE, DURATION } from './scenes.js';
import { createSynth } from './synth.mjs';

export const GAIN = 0.4; // dB, applied on export

// [start, end, bass, chord notes]
const C=[48,[60,64,67,71]], Am=[45,[57,60,64,67]], F=[41,[57,60,65,67]], G=[43,[59,62,67,69]], Gs=[43,[60,62,67,69]], Dm=[50,[57,62,65,69]], End=[36,[60,64,67,74]];
const CHORDS = [
  [0,2,Am],[2,4,F],[4,7,Gs], [7,9,C],[9,11,Am],[11,13,F], [13,15,C],[15,17,Am],[17,19,F],[19,21,G],
  [21,23,C],[23,25,G],[25,27,Am],[27,29,F], [29,31,Am],[31,33,F],[33,35,C],[35,37,G],[37,39,Gs], [39,41,F],[41,45,End],
];
const chordAt = (t) => CHORDS.find(([a, b]) => t >= a && t < b)?.[2] ?? End;

/** Returns the left and right channels as Float32Arrays. Same samples on every call. */
export function compose() {
  const { pluck, mallet, pad, bass, kick, hat, clap, sweep, finish } = createSynth(DURATION);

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
  return finish();
}
