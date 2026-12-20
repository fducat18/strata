// One continuous animation. render(ctx, t) draws the whole frame from t alone:
// no state, no randomness, so previewing and exporting give the same pixels.
import { ASSETS, FINANCING, LOAN, YEARS, netWorth, totalAssets, valueAt } from './data.js';

export const W = 1280;
export const H = 720;
export const DURATION = 45;
export const POSTER_AT = 18.5;

// Start time of each scene, in seconds.
export const CUE = { scattered: 0, stacked: 7, netWorth: 13.2, growth: 20.6, financing: 29.4, close: 39 };

const BG = '#0f172a', CARD = '#1e293b', LINE = '#475569', INK = '#f8fafc', SOFT = '#a8b5c9';
const DARK = '#0f172a', GOOD = '#34d399', BAD = '#f87171';
const FONT = '"Inter Variable", sans-serif';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, start, length) => clamp((t - start) / length);
const out = (k) => 1 - (1 - k) ** 4;
const inOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const euro = (n) => `€${Math.round(n).toLocaleString('en-US')}`;

// ---- layout ---------------------------------------------------------------
const SCATTER = [
  [90, 240, -5], [850, 540, 4], [490, 215, 4], [470, 500, 3], [130, 540, 5], [880, 180, 5], [880, 350, -4],
];
// Order in which the blocks appear: the three named in the sentence come first.
const APPEAR = [0.5, 3.5, 1.5, 3.75, 4.0, 2.5, 4.25];
const STACK_H = [112, 72, 62, 56, 52, 50, 48];
const GAP = 6, FLOOR = 660;
const STACK = STACK_H.map((h, i) => ({
  y: FLOOR - STACK_H.slice(0, i + 1).reduce((s, v) => s + v + GAP, 0) + GAP,
  h,
}));
const CHART = { x: 80, w: 920, bottom: 630, height: 420 };
const SCALE = CHART.height / totalAssets();
const FLAT = ASSETS.map((a, i) => {
  const below = ASSETS.slice(0, i).reduce((s, b) => s + b.value, 0);
  return { y: CHART.bottom - (below + a.value) * SCALE, h: a.value * SCALE };
});
const LOGO = ASSETS.map((_, i) => ({ x: W / 2 - 130 + i * 12, w: 260 - i * 24, y: 296 - i * 27, h: 20 }));
const SAVINGS = 2;

// ---- drawing --------------------------------------------------------------
function text(ctx, s, x, y, { size = 28, weight = 500, color = INK, align = 'left', alpha = 1, spacing = 0 } = {}) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.letterSpacing = `${spacing}px`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
  ctx.restore();
}

function box(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2));
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Headline visible between two times; it slides up slightly as it arrives. */
function title(ctx, t, from, to, lines, { x = 80, y = 92, size = 58 } = {}) {
  const k = out(seg(t, from, 0.6));
  const alpha = k * (1 - seg(t, to - 0.35, 0.35));
  lines.forEach((line, i) =>
    text(ctx, line, x, y + i * size * 1.12 + (1 - k) * 18, { size, weight: 750, alpha, spacing: -size * 0.028 }));
}

const fade = (t, from, to, inLen = 0.5) => seg(t, from, inLen) * (1 - seg(t, to - 0.35, 0.35));

/** Position of block i at time t, for every scene in which it is a plain rectangle. */
function block(i, t) {
  const [sx, sy, angle] = SCATTER[i];
  const pop = out(seg(t, APPEAR[i], 0.5));
  const float = Math.sin(t * 1.3 + i * 1.9) * 5;
  let r = { x: sx, y: sy + float + (1 - pop) * 24, w: 300, h: 76, angle, alpha: pop, radius: 12, label: 1, value: 0 };

  const fall = inOut(seg(t, CUE.stacked + i * 0.22, 0.75));
  if (fall > 0) {
    const s = STACK[i];
    r = { ...r, x: lerp(r.x, 620, fall), y: lerp(r.y, s.y, fall), w: lerp(r.w, 580, fall), h: lerp(r.h, s.h, fall),
      angle: r.angle * (1 - fall), value: seg(t, CUE.stacked + i * 0.22 + 0.6, 0.4) };
  }
  const flat = inOut(seg(t, CUE.growth, 1.1));
  if (flat > 0) {
    const f = FLAT[i];
    r = { ...r, x: lerp(r.x, CHART.x, flat), w: lerp(r.w, CHART.w, flat), y: lerp(r.y, f.y, flat), h: lerp(r.h, f.h, flat),
      radius: 12 * (1 - flat), label: 1 - seg(t, CUE.growth, 0.3), value: 1 - seg(t, CUE.growth, 0.3) };
  }
  return r;
}

function drawBlocks(ctx, t) {
  ASSETS.forEach((a, i) => {
    const r = block(i, t);
    if (r.alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = r.alpha;
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.rotate((r.angle * Math.PI) / 180);
    box(ctx, -r.w / 2, -r.h / 2, r.w, r.h, r.radius, a.color);
    text(ctx, a.name, -r.w / 2 + 24, 1, { size: 28, weight: 650, color: DARK, alpha: r.label });
    const asked = seg(t, CUE.scattered + 4.5, 0.3) * (1 - seg(t, CUE.stacked, 0.3));
    text(ctx, '?', r.w / 2 - 24, 1, { size: 32, weight: 750, color: DARK, align: 'right', alpha: asked });
    text(ctx, euro(a.value), r.w / 2 - 24, 1, { size: 28, weight: 650, color: DARK, align: 'right', alpha: r.value });
    ctx.restore();
  });
}

function drawNetWorth(ctx, t) {
  const c = CUE.netWorth, end = CUE.growth;
  const row = (at, label, value, y, color) => {
    const a = fade(t, at, end);
    text(ctx, label, 80, y, { size: 30, color: SOFT, alpha: a });
    text(ctx, value, 80, y + 50, { size: 54, weight: 700, color, alpha: a, spacing: -1 });
  };
  row(c + 0.4, 'You own', euro(totalAssets() * out(seg(t, c + 0.4, 1.1))), 220, GOOD);
  row(c + 2.1, 'You owe', `−${euro(LOAN * out(seg(t, c + 2.1, 0.9)))}`, 350, BAD);
  const line = out(seg(t, c + 3.5, 0.5));
  ctx.save();
  ctx.globalAlpha = fade(t, c + 3.5, end);
  box(ctx, 80, 452, 440 * line, 3, 1, LINE);
  ctx.restore();
  const a = fade(t, c + 3.8, end);
  text(ctx, 'Net worth', 80, 500, { size: 30, color: SOFT, alpha: a });
  text(ctx, euro(lerp(totalAssets(), netWorth(), inOut(seg(t, c + 3.9, 1)))), 76, 574, { size: 104, weight: 800, alpha: a, spacing: -4 });
}

function drawGrowth(ctx, t) {
  const c = CUE.growth;
  const bend = inOut(seg(t, c + 1.1, 1.4));
  const leave = inOut(seg(t, CUE.financing - 0.7, 0.8));
  const head = inOut(seg(t, c + 2.7, 4.2));
  const N = 160;
  const drop = leave * 620;

  // Layers: flat bands that bend into ten years of history, at true scale.
  let base = new Array(N + 1).fill(0);
  ASSETS.forEach((a) => {
    const top = base.map((b, i) => b + lerp(a.value, valueAt(a, i / N), bend) * SCALE);
    ctx.beginPath();
    top.forEach((v, i) => ctx.lineTo(CHART.x + (i / N) * CHART.w, CHART.bottom - v + drop));
    for (let i = N; i >= 0; i--) ctx.lineTo(CHART.x + (i / N) * CHART.w, CHART.bottom - base[i] + drop);
    ctx.closePath();
    ctx.fillStyle = a.color;
    ctx.fill();
    base = top;
  });

  // Names on the right, spread out so thin layers stay readable.
  const names = fade(t, c + 1.2, CUE.financing - 0.4);
  let previous = Infinity;
  ASSETS.forEach((a, i) => {
    const y = Math.min(FLAT[i].y + FLAT[i].h / 2, previous - 30);
    previous = y;
    text(ctx, a.name, CHART.x + CHART.w + 24, y, { size: 24, weight: 600, color: a.color, alpha: names });
  });

  // Playhead with the total at that date.
  const shown = fade(t, c + 2.4, CUE.financing - 0.4);
  if (shown > 0) {
    const x = CHART.x + head * CHART.w;
    const total = ASSETS.reduce((s, a) => s + valueAt(a, head), 0);
    const y = CHART.bottom - total * SCALE;
    ctx.save();
    ctx.globalAlpha = shown;
    box(ctx, x - 1.5, y, 3, CHART.bottom - y, 1, INK);
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
    const tx = clamp(x, CHART.x + 92, CHART.x + CHART.w - 96);
    text(ctx, euro(total), tx, y - 36, { size: 38, weight: 750, align: 'center', alpha: shown, spacing: -1 });
    text(ctx, 'Total assets', tx, y - 72, { size: 24, color: SOFT, align: 'center', alpha: shown });
    text(ctx, String(YEARS.from), CHART.x, CHART.bottom + 32, { size: 24, color: SOFT, alpha: shown });
    text(ctx, 'Today', CHART.x + CHART.w, CHART.bottom + 32, { size: 24, color: SOFT, align: 'right', alpha: shown });
  }
}

function drawFinancing(ctx, t) {
  const c = CUE.financing, end = CUE.close;
  const { inputs, options } = FINANCING;
  const sub = fade(t, c + 0.7, end);
  text(ctx, `Compare three ways to pay for a ${euro(inputs.purchasePrice)} car.`, 80, 160, { size: 32, color: SOFT, alpha: sub });

  options.forEach((o, i) => {
    const at = c + 1.5 + i * 0.35;
    const k = out(seg(t, at, 0.6));
    const alpha = k * (1 - seg(t, end - 0.35, 0.35));
    if (alpha <= 0) return;
    const x = 80 + i * 380, y = 222 + (1 - k) * 30, w = 360, h = 410;
    ctx.save();
    ctx.globalAlpha = alpha;
    box(ctx, x, y, w, h, 16, CARD);
    text(ctx, o.title, x + 28, y + 46, { size: 30, weight: 700, spacing: -0.5 });

    // Savings bar: full at first, then what the option leaves.
    const spend = inOut(seg(t, c + 3.2, 1.1));
    const left = lerp(inputs.savings, o.savingsLeft, spend);
    const bw = w - 56;
    text(ctx, 'Savings left', x + 28, y + 106, { size: 24, color: SOFT });
    text(ctx, euro(left), x + 28, y + 148, { size: 46, weight: 750, spacing: -1 });
    box(ctx, x + 28, y + 188, bw, 34, 8, '#334155');
    box(ctx, x + 28, y + 188, bw * (left / inputs.savings), 34, 8, ASSETS[SAVINGS].color);
    const mark = x + 28 + bw * (inputs.emergencyReserve / inputs.savings);
    box(ctx, mark - 1.5, y + 180, 3, 50, 1, INK);
    text(ctx, 'Reserve', mark, y + 250, { size: 22, color: SOFT, align: 'center' });

    const a2 = seg(t, c + 4.7, 0.4);
    text(ctx, 'Cost of credit', x + 28, y + 304, { size: 24, color: SOFT, alpha: a2 });
    text(ctx, euro(o.cost), x + w - 28, y + 304, { size: 28, weight: 700, align: 'right', alpha: a2 });
    const a3 = seg(t, c + 5.7, 0.4);
    text(ctx, o.reserveBreach ? 'Dips into your reserve' : 'Reserve kept', x + 28, y + 362,
      { size: 26, weight: 700, color: o.reserveBreach ? BAD : GOOD, alpha: a3 });
    ctx.restore();
  });
}

function drawClose(ctx, t) {
  const c = CUE.close;
  ASSETS.forEach((a, i) => {
    const k = out(seg(t, c + 0.15 + i * 0.11, 0.6));
    const b = LOGO[i];
    ctx.save();
    ctx.globalAlpha = k;
    box(ctx, b.x, b.y - (1 - k) * 120, b.w, b.h, 6, a.color);
    ctx.restore();
  });
  const a = (d) => out(seg(t, c + d, 0.6));
  text(ctx, 'Strata', W / 2, 400, { size: 116, weight: 800, align: 'center', alpha: a(0.9), spacing: -5 });
  text(ctx, 'Collect. Track. Grow.', W / 2, 490, { size: 38, weight: 600, align: 'center', alpha: a(1.4) });
  text(ctx, 'Open source. Runs on your own machine.', W / 2, 560, { size: 30, color: SOFT, align: 'center', alpha: a(2) });
}

export function render(ctx, t) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  title(ctx, t, 0.5, 4.2, ['An apartment.']);
  if (t < 4.2) {
    // The sentence builds up as each block appears.
    ctx.save();
    ctx.font = `750 58px ${FONT}`;
    ctx.letterSpacing = `${-58 * 0.028}px`;
    const w1 = ctx.measureText('An apartment. ').width;
    const w2 = ctx.measureText('Some savings. ').width;
    ctx.restore();
    title(ctx, t, 1.5, 4.2, ['Some savings.'], { x: 80 + w1 });
    title(ctx, t, 2.5, 4.2, ['Some LEGO.'], { x: 80 + w1 + w2 });
  }
  title(ctx, t, 4.3, CUE.stacked, ['What is it all worth?']);
  title(ctx, t, CUE.stacked + 0.2, CUE.netWorth, ['Everything', 'you own,', 'layer by layer.']);
  title(ctx, t, CUE.netWorth + 0.1, CUE.growth, ['One real number.']);
  title(ctx, t, CUE.growth + 0.3, CUE.financing - 0.3, ['Watch it grow.']);
  title(ctx, t, CUE.financing + 0.1, CUE.close, ['Planning a big purchase?']);

  if (t < CUE.growth + 1.1) drawBlocks(ctx, t);
  else if (t < CUE.financing + 0.2) drawGrowth(ctx, t);
  if (t >= CUE.netWorth && t < CUE.growth) drawNetWorth(ctx, t);
  if (t >= CUE.financing && t < CUE.close) drawFinancing(ctx, t);
  if (t >= CUE.close) drawClose(ctx, t);

  // Fade to the background at the very end, so a loop restarts cleanly.
  const end = seg(t, DURATION - 0.6, 0.5);
  if (end > 0) {
    ctx.save();
    ctx.globalAlpha = end;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}
