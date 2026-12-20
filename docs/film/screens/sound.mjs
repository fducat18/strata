// Original soundtrack of the second film, synthesised from code: no samples, no licence.
// D major, 120 bpm: one bar lasts 2 s. Scene changes and clicks fall on the beat, and every
// sound effect uses D E F# A B, which fits all the chords.
import { ASSETS } from '../data.js';
import { createSynth } from '../synth.mjs';
import { CUE, DURATION, landing } from './scenes.js';

export const GAIN = 0.7; // dB, applied on export

const D = [38, [62, 66, 69, 74]], A = [45, [61, 64, 69, 73]], G = [43, [62, 67, 71, 74]];
const Bm = [47, [62, 66, 71, 74]], Em = [40, [64, 67, 71, 74]], As = [45, [62, 64, 69, 74]], End = [38, [62, 64, 66, 69]];
// One chord per bar.
const BARS = [
  Bm, G, As, // scattered
  D, A, G, // stacked
  Bm, G, D, As, // dashboard
  G, D, Em, Bm, G, A, // growth, then layers
  Em, G, D, Bm, As, // financing
  G, End, End, End, // close
];
// Two-bar tune, as [beat, note]. The second half answers the first.
const TUNE = [[0, 78], [0.75, 81], [1.5, 83], [2.5, 81], [3, 78], [4, 76], [4.75, 78], [5.5, 81], [6.5, 78], [7, 74]];

/** Returns the left and right channels as Float32Arrays. Same samples on every call. */
export function compose() {
  const { pluck, mallet, pad, bass, kick, hat, clap, sweep, finish } = createSynth(DURATION);
  const beat = 0.5;
  const groove = (t) => t >= CUE.stacked && t < CUE.close;
  const full = (t) => t >= CUE.dashboard && t < CUE.close && !(t >= CUE.owned - 1 && t < CUE.worth); // breathes before the result

  BARS.forEach(([root, notes], bar) => {
    const at = bar * 2;
    const last = bar >= BARS.length - 3;
    if (bar === BARS.length - 3) notes.forEach((m, i) => pad(at, DURATION, m, 0.036, (i - 1.5) * 0.4));
    else if (!last) notes.forEach((m, i) => pad(at, at + 2, m, 0.03, (i - 1.5) * 0.4));
    if (last) {
      if (bar === BARS.length - 3) bass(at, 4, root, 0.22);
      return;
    }
    if (!groove(at)) {
      // Opening and first bar of the close: slow broken chords.
      notes.forEach((m, i) => pluck(at + i * beat, m + 12, 0.1, (i - 1.5) * 0.3));
      if (at >= 4) bass(at, 1.9, root, 0.14);
      return;
    }
    // Off-beat chords and a bass that answers them.
    for (let b = 0; b < 4; b++) notes.slice(0, 3).forEach((m, i) => pluck(at + (b + 0.5) * beat, m + 12, 0.062, (i - 1) * 0.5));
    for (const [b, length, up] of [[0, 0.7, 0], [1.5, 0.35, 0], [2, 0.45, 12], [3, 0.35, 0], [3.5, 0.3, 12]]) bass(at + b * beat, length, root + up, up ? 0.15 : 0.23);
  });

  // Tune: from the dashboard on, resting while amounts and rows are being explained.
  for (const start of [12, 20, 24, 28, 32]) {
    for (const [b, m] of TUNE) {
      const t = start + b * beat;
      if (t < CUE.close) pluck(t, m, start === 12 ? 0.075 : 0.095, 0.15);
    }
  }

  // Drums
  for (let t = CUE.stacked; t < CUE.close; t += beat) {
    const b = Math.round(t / beat), strong = full(t);
    if (strong || b % 4 === 0) kick(t, 0.4);
    if (b % 2 && strong) clap(t, 0.17);
    if (t >= 8) hat(t + beat / 2, 0.065, 0.3);
    if (strong && t >= CUE.growth) { hat(t + beat / 4, 0.022, -0.35); hat(t + 0.75 * beat, 0.028, -0.2); }
  }
  kick(CUE.close, 0.4);
  kick(44, 0.42);

  // Sounds tied to the picture
  [[0.5, 66], [1.5, 69], [2.5, 74], [3.5, 76], [3.75, 78], [4, 81], [4.25, 83]].forEach(([t, m], i) => mallet(t, m, 0.16, (i % 2 ? 1 : -1) * 0.4));
  ASSETS.forEach((_, i) => { mallet(landing(i), [62, 66, 69, 74, 78, 81, 86][i], 0.19, 0.25); kick(landing(i), 0.13); });
  sweep(CUE.dashboard - 0.9, 1.5, 0.2); // the window rises
  for (let i = 0; i < 7; i++) mallet(CUE.dashboard + 0.5 + i * 0.09, [74, 76, 78, 81, 83, 86, 88][i], 0.06, 0.2); // blocks enter it
  mallet(CUE.owned, 78, 0.17, 0); mallet(CUE.owned + 0.06, 81, 0.12, 0);
  mallet(CUE.owed, 69, 0.17, 0.5); mallet(CUE.owed + 0.06, 66, 0.12, 0.5);
  [74, 78, 81, 86].forEach((m, i) => mallet(CUE.worth + i * 0.125, m, 0.17, -0.3)); // what is yours
  kick(CUE.worth + 0.5, 0.4);
  sweep(CUE.growth - 0.4, 1, 0.14); sweep(CUE.reveal, 1.2, 0.12);
  for (let i = 0; i < 24; i++) mallet(CUE.scrub + (i + 0.5) / 8, [74, 76, 78, 81, 83, 86][Math.floor(i / 4)], 0.03, -0.5 + i / 24); // along the curve
  const click = (t) => { mallet(t, 93, 0.12, 0.2); mallet(t, 81, 0.1, 0.2); };
  click(CUE.category); sweep(CUE.category + 0.1, 1.4, 0.15);
  [74, 78, 81].forEach((m, i) => mallet(CUE.category + 1 + i * 0.5, m, 0.1, -0.4));
  sweep(CUE.financing - 0.4, 0.9, 0.14);
  click(CUE.open); sweep(CUE.open + 0.3, 1.4, 0.1);
  [74, 78, 81].forEach((m, i) => mallet(CUE.cost + i * 0.5, m, 0.17, (i - 1) * 0.6));
  sweep(37.3, 1.2, 0.1);
  [57, 62].forEach((m) => mallet(CUE.reserve, m, 0.15, -0.6)); // the reserve is touched
  [[78, 81], [81, 86]].forEach((pair, i) => pair.forEach((m, j) => mallet(CUE.reserve + 0.5 * (i + 1) + j * 0.08, m, 0.15, i * 0.6)));
  sweep(CUE.close - 0.7, 1.2, 0.16);
  ASSETS.forEach((_, i) => mallet(CUE.close + 0.35 + i * 0.11, [62, 66, 69, 74, 78, 81, 86][i], 0.17, 0));
  [62, 69, 74, 78, 81].forEach((m, i) => pluck(44 + i * 0.06, m, 0.16, (i - 2) * 0.25));
  [81, 78, 76, 74].forEach((m, i) => pluck(45.5 + i * beat, m, 0.07, 0.2));
  return finish();
}
