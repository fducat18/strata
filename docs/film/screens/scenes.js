// Second film: drawn scenes around the real app. render(ctx, t, stage) draws the whole frame
// from t alone, like the first film. `stage` holds the photographs of the app (see capture.mjs)
// and a spare canvas on which the app window is composed before being put in perspective.
import { ASSETS, LOAN, LOAN_START, YEARS, netWorth, valueAt } from '../data.js';
import { APPEAR, H, SCATTER, STACK, W, drawClose } from '../scenes.js';
import { BAD, BG, DARK, GOOD, INK, LINE, SOFT, box, clamp, euro, fade, inOut, lerp, out, seg, text, title } from '../draw.js';

export { H, W };
export const DURATION = 50;
export const POSTER_AT = 18.6;

// Every cue falls on a beat of the music (120 bpm, so one beat is 0.5 s).
export const CUE = {
  scattered: 0, stacked: 6, dashboard: 12, owned: 15, owed: 16, worth: 17,
  growth: 20, reveal: 21, scrub: 23, category: 27.5,
  financing: 32, open: 33.5, cost: 35.5, reserve: 39, close: 42,
};
export const LAND = 0.25; // time between two blocks landing on the stack
export const landing = (i) => CUE.stacked + 0.5 + i * LAND;

export const WIN = { x: 80, y: 156, w: 1120, h: 524 };
export const DENSITY = 1.5; // film pixels per drawing unit
const TEAL = '#2dd4bf';

/** Names of the photographs needed. */
export const shotNames = (layout) =>
  ['worth', 'worth-empty', 'category', 'category-empty', 'financing', 'comparison', ...layout.worth.tips.points.map((i) => `tip-${i}`)];

// ---- camera -----------------------------------------------------------------
// [time, seconds to get there, left, top, zoom], in the app's own pixels.
const FULL = WIN.w / 1200;
const CAMERA = [
  [0, 0, 0, 0, FULL],
  [13.6, 1.2, 253, 128, 1.2],
  [CUE.growth, 1.1, -70, 424, 1.4],
  [22, 1, 78, 500, 1.75],
  [26, 1, -84, 436, 1.36],
  [CUE.financing - 0.1, 0.01, 0, 0, FULL],
  [CUE.financing + 0.2, 1, 250, 96, 1.2],
  [CUE.open + 0.4, 1.5, 270, 912, 1.25],
  [37.4, 1.2, 270, 1290, 1.25],
];
export function camera(t) {
  let [, , x, y, z] = CAMERA[0];
  for (const [at, length, nx, ny, nz] of CAMERA.slice(1)) {
    if (t < at) break;
    const k = inOut(seg(t, at, length));
    // Interpolate what is seen (left edge, top edge, visible width) for an even zoom.
    const width = lerp(1 / z, 1 / nz, k);
    x = lerp(x, nx, k); y = lerp(y, ny, k); z = 1 / width;
  }
  return { x, y, z };
}
/** Rectangle of the app, as placed in the film when the window is flat. */
const place = ([x, y, w, h], c) => [WIN.x + (x - c.x) * c.z, WIN.y + (y - c.y) * c.z, w * c.z, h * c.z];

// ---- perspective ------------------------------------------------------------
const DISTANCE = 1900;
/** Pose of the window: rotation around its vertical axis, offset, size and opacity. */
function pose(t) {
  const come = out(seg(t, CUE.dashboard - 0.2, 1.4));
  const flatten = inOut(seg(t, 13.6, 1.2));
  const go = inOut(seg(t, CUE.close - 0.5, 0.7));
  return {
    angle: -0.42 * (1 - flatten) - 0.25 * (1 - come) + 0.5 * go,
    dx: 60 * (1 - flatten), dy: (1 - come) * 560 + 14 * (1 - flatten) + go * 60,
    size: lerp(0.96, 1, flatten) * (1 - 0.35 * go), alpha: 1 - go,
  };
}
const CX = WIN.x + WIN.w / 2, CY = WIN.y + WIN.h / 2;
function project(u, v, p) {
  const a = (u - WIN.w / 2) * p.size, s = DISTANCE / (DISTANCE + a * Math.sin(p.angle));
  return [CX + p.dx + a * Math.cos(p.angle) * s, CY + p.dy + (v - WIN.h / 2) * p.size * s, s * p.size];
}
function putWindow(ctx, layer, p) {
  if (p.alpha <= 0) return;
  const [x0, y0, s0] = project(0, 0, p), [x1, y1, s1] = project(WIN.w, 0, p);
  ctx.save();
  ctx.globalAlpha = p.alpha;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 70;
  ctx.shadowOffsetY = 26;
  ctx.fillStyle = BG;
  ctx.beginPath();
  ctx.moveTo(x0 + 8, y0 + 8); ctx.lineTo(x1 - 8, y1 + 8);
  ctx.lineTo(x1 - 8, y1 + WIN.h * s1 - 8); ctx.lineTo(x0 + 8, y0 + WIN.h * s0 - 8);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = p.alpha;
  ctx.imageSmoothingQuality = 'high';
  if (p.angle === 0 && p.size === 1) {
    ctx.drawImage(layer, WIN.x + p.dx, WIN.y + p.dy, WIN.w, WIN.h);
  } else {
    // One-pixel columns, each with its own height: a true perspective.
    const K = DENSITY, cos = Math.cos(p.angle), sin = Math.sin(p.angle);
    const source = (px) => {
      const X = px / K - CX - p.dx;
      return clamp((X * DISTANCE) / (DISTANCE * cos - X * sin) / p.size + WIN.w / 2, 0, WIN.w);
    };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let px = Math.floor(x0 * K); px < Math.ceil(x1 * K); px++) {
      const a = source(px), b = source(px + 1);
      if (b - a < 1e-3) continue;
      const [, y, s] = project((a + b) / 2, 0, p);
      ctx.drawImage(layer, a * K, 0, (b - a) * K, WIN.h * K, px, y * K, 1, WIN.h * s * K);
    }
  }
  ctx.restore();
}

// ---- the app ----------------------------------------------------------------
const TIPS = { from: 4, to: 40 };
/** Data point under the pointer while it runs along the history. */
export const tipAt = (t) => {
  const k = seg(t, CUE.scrub, 3);
  return Math.round(lerp(TIPS.from, TIPS.to, k * k * (3 - 2 * k)));
};

function composeWindow(stage, t) {
  const { layout, shots, layer } = stage;
  const g = layer.ctx, c = camera(t);
  g.save();
  g.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
  g.clearRect(0, 0, WIN.w, WIN.h);
  const outline = () => { g.beginPath(); g.roundRect(0.75, 0.75, WIN.w - 1.5, WIN.h - 1.5, 16); };
  g.save();
  outline();
  g.clip();
  g.fillStyle = BG;
  g.fillRect(0, 0, WIN.w, WIN.h);
  g.imageSmoothingQuality = 'high';
  g.scale(c.z, c.z);
  g.translate(-c.x, -c.y);
  const photo = (name, alpha = 1, at) => {
    if (alpha <= 0) return;
    const image = shots[name];
    g.globalAlpha = alpha;
    g.drawImage(image, at?.[0] ?? 0, at?.[1] ?? 0, image.width / layout.scale, image.height / layout.scale);
    g.globalAlpha = 1;
  };
  // Curves unroll from left to right, as they do in the app.
  const unroll = (name, plot, k, alpha = 1) => {
    photo(`${name}-empty`, alpha);
    if (k <= 0) return;
    g.save();
    g.beginPath();
    g.rect(0, plot[1] - 10, plot[0] - 6 + (plot[2] + 12) * k, plot[3] + 14);
    g.clip();
    photo(name, alpha);
    g.restore();
  };
  if (t < CUE.financing + 0.3) {
    unroll('worth', layout.worth.plot, inOut(seg(t, CUE.reveal, 1.2)));
    const tip = Math.min(seg(t, CUE.scrub - 0.2, 0.15), 1 - seg(t, 26.4, 0.2));
    photo(`tip-${tipAt(t)}`, tip, layout.worth.tips.area);
    if (t >= CUE.category) unroll('category', layout.category.plot, inOut(seg(t, CUE.category + 0.15, 1.35)), seg(t, CUE.category, 0.15));
  }
  // Everything around the history card steps back, which leaves room for the figures.
  const focus = fade(t, CUE.growth + 0.2, CUE.financing + 0.2, 0.8);
  if (focus > 0) {
    const [x, , w] = layout.worth.history;
    g.fillStyle = BG;
    g.globalAlpha = focus;
    g.fillRect(0, 0, x - 6, layout.view.height);
    g.fillRect(x + w + 6, 0, layout.view.width, layout.view.height);
    g.globalAlpha = 1;
  }
  if (t >= CUE.financing - 0.1) {
    photo('financing', seg(t, CUE.financing - 0.1, 0.1));
    photo('comparison', seg(t, CUE.open + 0.1, 0.2));
  }
  g.restore();
  outline();
  g.strokeStyle = LINE;
  g.lineWidth = 1.5;
  g.stroke();
  g.restore();
}

// ---- drawn over the app -------------------------------------------------------
/** Darkens the window except the given rectangles. */
function spotlight(ctx, rects, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(WIN.x, WIN.y, WIN.w, WIN.h, 16);
  for (const [x, y, w, h] of rects) ctx.roundRect(x, y, w, h, 10);
  ctx.globalAlpha = alpha * 0.74;
  ctx.fillStyle = BG;
  ctx.fill('evenodd');
  ctx.restore();
}

function ring(ctx, [x, y, w, h], k, color, alpha = 1) {
  if (k <= 0 || alpha <= 0) return;
  const grow = (1 - out(k)) * 16;
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 3) * alpha;
  ctx.beginPath();
  ctx.roundRect(x - grow, y - grow, w + grow * 2, h + grow * 2, 10 + grow / 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

/** Drawn label, centred on x. It pops in slightly larger than its final size. */
function tag(ctx, s, x, y, k, color, { size = 26, alpha = 1, w = 0 } = {}) {
  if (k <= 0 || alpha <= 0) return;
  const e = out(k);
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 3) * alpha;
  ctx.translate(x, y);
  ctx.scale(lerp(0.8, 1, e), lerp(0.8, 1, e));
  box(ctx, -w / 2, -size * 0.95, w, size * 1.9, 12, color);
  text(ctx, s, 0, 1, { size, weight: 700, color: DARK, align: 'center', spacing: -size * 0.015 });
  ctx.restore();
}

/** Pointer, in the app's pixels, so that it follows the camera. */
function pointerPath({ worth, financing }) {
  const [px, py, pw, ph] = worth.plot;
  const [bx, by, bw, bh] = worth.byCategory;
  const [rx, ry, , rh] = financing.row;
  return [
    [22.1, 720, 830], [CUE.scrub - 0.1, px + (pw * TIPS.from) / 40, py + ph * 0.55], [26.2, px + pw, py + ph * 0.55],
    [CUE.category - 0.15, bx + bw * 0.55, by + bh * 0.6], [28.2, bx + bw * 0.55, by + bh * 0.6], [29.2, 790, 640],
    [CUE.financing + 0.3, 620, 520], [CUE.open - 0.15, rx + 60, ry + rh * 0.6], [CUE.open + 0.5, rx + 60, ry + rh * 0.6],
  ];
}
function drawPointer(ctx, t, layout) {
  const alpha = Math.max(fade(t, 22.1, 29.2, 0.3), fade(t, CUE.financing + 0.3, CUE.open + 0.8, 0.3));
  if (alpha <= 0) return;
  const path = pointerPath(layout);
  let [, x, y] = path[0];
  if (t >= CUE.scrub && t < 26.2) {
    const [px, py, pw, ph] = layout.worth.plot;
    const k = seg(t, CUE.scrub, 3);
    x = px + (pw * lerp(TIPS.from, TIPS.to, k * k * (3 - 2 * k))) / 40;
    y = py + ph * 0.55;
  } else {
    for (let i = 1; i < path.length; i++) {
      const [from] = path[i - 1], [to, nx, ny] = path[i];
      if (t < from) break;
      const k = inOut(seg(t, from, to - from));
      x = lerp(x, nx, k); y = lerp(y, ny, k);
    }
  }
  const [X, Y] = place([x, y, 0, 0], camera(t));
  let press = 0;
  for (const at of [CUE.category, CUE.open]) {
    press = Math.max(press, 1 - Math.abs(t - at) / 0.14);
    const k = seg(t, at, 0.5);
    if (k > 0 && k < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(X, Y, 8 + 38 * out(k), 0, Math.PI * 2);
      ctx.strokeStyle = TEAL;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
  }
  const s = 1.5 - 0.25 * clamp(press);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(X, Y);
  ctx.scale(s, s);
  ctx.beginPath();
  for (const [a, b] of [[0, 0], [0, 20], [4.6, 15.8], [7.8, 23], [11.2, 21.5], [8.1, 14.5], [14.2, 14.2]]) ctx.lineTo(a, b);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();
}

// ---- scenes -------------------------------------------------------------------
/** The blocks float, fall on the stack, then fly into the app. */
function drawBlocks(ctx, t, layout) {
  const p = pose(t);
  const [ax, ay, aw, ah] = layout.worth.amounts.assets;
  const c = camera(t);
  const [tx, ty] = project((ax + aw * 0.28 - c.x) * c.z, (ay + ah / 2 - c.y) * c.z, p);
  ASSETS.forEach((a, i) => {
    const pop = out(seg(t, APPEAR[i], 0.5));
    const [sx, sy, tilt] = SCATTER[i];
    const fall = inOut(seg(t, landing(i) - 0.65, 0.75));
    const fly = inOut(seg(t, CUE.dashboard + 0.1 + (6 - i) * 0.09, 0.8));
    if (pop <= 0 || fly >= 1) return;
    const s = STACK[i];
    const w = lerp(lerp(300, 580, fall), 60, fly), h = lerp(lerp(76, s.h, fall), 8, fly);
    const x = lerp(lerp(sx, 620, fall) + lerp(300, 580, fall) / 2, tx, fly);
    const y = lerp(lerp(sy + Math.sin(t * 1.3 + i * 1.9) * 5 + (1 - pop) * 24, s.y, fall) + lerp(76, s.h, fall) / 2, ty, fly);
    const words = 1 - seg(fly, 0.05, 0.3);
    ctx.save();
    ctx.globalAlpha = pop * (1 - seg(fly, 0.85, 0.15));
    ctx.translate(x, y);
    ctx.rotate((tilt * (1 - fall) * Math.PI) / 180);
    box(ctx, -w / 2, -h / 2, w, h, 12, a.color);
    const asked = seg(t, 4, 0.3) * (1 - seg(t, CUE.stacked, 0.3));
    text(ctx, a.name, -w / 2 + 24, 1, { size: 28, weight: 650, color: DARK, alpha: words });
    text(ctx, '?', w / 2 - 24, 1, { size: 32, weight: 750, color: DARK, align: 'right', alpha: asked });
    text(ctx, euro(a.value), w / 2 - 24, 1, { size: 28, weight: 650, color: DARK, align: 'right',
      alpha: seg(t, landing(i), 0.3) * words });
    ctx.restore();
  });
  // The amount lights up when the blocks reach it.
  const glow = seg(t, 13, 0.15) * (1 - seg(t, 13.15, 0.6));
  if (glow > 0) {
    ctx.save();
    ctx.globalAlpha = glow * 0.9;
    ctx.beginPath();
    ctx.arc(tx, ty, 20 + 70 * out(seg(t, 13, 0.7)), 0, Math.PI * 2);
    ctx.strokeStyle = GOOD;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawWorth(ctx, t, { worth }) {
  const c = camera(t), leave = 1 - seg(t, CUE.growth - 0.3, 0.3);
  const net = place(worth.cards.net, c), assets = place(worth.cards.assets, c), debts = place(worth.cards.debts, c);
  const lit = [];
  if (t >= CUE.owned) lit.push(assets);
  if (t >= CUE.owed) lit.push(debts);
  if (t >= CUE.worth) lit.push(net);
  spotlight(ctx, lit.length ? lit : [assets], seg(t, CUE.owned - 0.2, 0.3) * leave);
  const below = net[1] + net[3] + 46;
  const middle = ([x, , w]) => x + w / 2;
  ring(ctx, assets, seg(t, CUE.owned, 0.4), GOOD, leave);
  tag(ctx, 'What you own', middle(assets), below, seg(t, CUE.owned + 0.1, 0.4), GOOD, { w: 210, alpha: leave });
  ring(ctx, debts, seg(t, CUE.owed, 0.4), BAD, leave);
  tag(ctx, 'What you owe', middle(debts), below, seg(t, CUE.owed + 0.1, 0.4), BAD, { w: 210, alpha: leave });
  ring(ctx, net, seg(t, CUE.worth, 0.4), TEAL, leave);
  tag(ctx, 'What is yours', middle(net), below, seg(t, CUE.worth + 0.1, 0.4), TEAL, { w: 210, alpha: leave });
  tag(ctx, euro(netWorth()), CX, below + 130, seg(t, CUE.worth + 0.5, 0.5), TEAL, { size: 84, w: 484, alpha: leave });
}

/** Figures read along the curve, written in the empty space beside it. */
function drawHistory(ctx, t) {
  ['Ten years', 'of history.'].forEach((s, i) =>
    text(ctx, s, 116, 366 + i * 46, { size: 38, weight: 700, color: [INK, SOFT][i], alpha: fade(t, CUE.reveal + 0.1, CUE.scrub - 0.3, 0.4), spacing: -1 }));
  const alpha = fade(t, CUE.scrub - 0.1, 26.6, 0.3);
  if (alpha > 0) {
    const i = tipAt(t), x = i / 40;
    const year = YEARS.from + Math.floor((i + 3.99) / 4);
    const value = ASSETS.reduce((s, a) => s + Math.round(valueAt(a, x)), 0) - Math.round(lerp(LOAN_START, LOAN, x));
    text(ctx, i === 40 ? 'Today' : String(year), 116, 300, { size: 34, weight: 650, color: SOFT, alpha });
    text(ctx, euro(value), 114, 352, { size: 54, weight: 800, alpha, spacing: -2 });
    text(ctx, 'Net worth', 116, 400, { size: 26, color: SOFT, alpha });
  }
  const b = (d) => fade(t, CUE.category + d, CUE.financing - 0.1);
  ['By category.', 'By type.', 'By group.'].forEach((s, i) =>
    text(ctx, s, 116, 340 + i * 52, { size: 34, weight: 650, color: [INK, SOFT, SOFT][i], alpha: b(1 + i * 0.5) }));
}

const WAYS = ['Pay cash', 'Part cash, part loan', 'Full loan'];
function drawFinancing(ctx, t, { comparison }) {
  const c = camera(t), leave = 1 - seg(t, CUE.close - 0.6, 0.3);
  const columns = comparison.cost.map((r) => place(r, c));
  const middle = ([x, , w]) => x + w / 2;
  const row = (cells) => {
    const [x, , w] = place(comparison.table, c);
    const [, y, , h] = place(cells[0], c);
    return [x, y, w, h];
  };
  const first = seg(t, CUE.cost - 0.2, 0.3) * (1 - seg(t, 37.3, 0.3));
  const last = seg(t, CUE.reserve - 0.3, 0.3) * leave;
  spotlight(ctx, [row(comparison.cost)], first);
  spotlight(ctx, [row(comparison.reserve)], last);
  const widths = [150, 258, 150];
  WAYS.forEach((s, i) => {
    // Above the columns for as long as the table is shown.
    tag(ctx, s, middle(columns[i]), WIN.y + 4, seg(t, CUE.open + 1.5 + i * 0.1, 0.4), INK, { size: 24, w: widths[i], alpha: leave });
    ring(ctx, columns[i], seg(t, CUE.cost + i * 0.5, 0.4), TEAL, first);
    const ok = i > 0, cell = place(comparison.reserve[i], c), color = ok ? GOOD : BAD;
    const k = seg(t, CUE.reserve + i * 0.5, 0.4);
    ring(ctx, cell, k, color, last);
    tag(ctx, ok ? 'Reserve kept' : 'Dips into your reserve', middle(cell), cell[1] + cell[3] + 44, k, color, { size: 24, w: ok ? 186 : 290, alpha: last });
  });
}

export function render(ctx, t, stage) {
  const { layout } = stage;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // The opening sentence builds up as each block appears.
  let x = 80;
  ['An apartment.', 'Some savings.', 'Some LEGO.'].forEach((s, i) => {
    title(ctx, t, 0.5 + i, 3.9, [s], { x });
    ctx.save();
    ctx.font = '750 58px "Inter Variable", sans-serif';
    ctx.letterSpacing = `${-58 * 0.028}px`;
    x += ctx.measureText(`${s} `).width;
    ctx.restore();
  });
  title(ctx, t, 4, CUE.stacked, ['What is it all worth?']);
  title(ctx, t, CUE.stacked + 0.2, CUE.dashboard, ['Everything', 'you own,', 'layer by layer.']);

  if (t >= CUE.dashboard - 0.2 && t < CUE.close + 0.2) {
    composeWindow(stage, t);
    putWindow(ctx, stage.layer.canvas, pose(t));
  }
  if (t < 13.8) drawBlocks(ctx, t, layout);
  if (t >= CUE.owned - 0.2 && t < CUE.growth) drawWorth(ctx, t, layout);
  if (t >= CUE.growth && t < CUE.financing) drawHistory(ctx, t);
  if (t >= CUE.open + 1.5 && t < CUE.close) drawFinancing(ctx, t, layout);
  drawPointer(ctx, t, layout);

  title(ctx, t, CUE.dashboard + 0.2, CUE.growth, ['Your net worth, at a glance.'], { y: 80 });
  title(ctx, t, CUE.growth + 0.1, CUE.category - 0.1, ['Watch it grow.'], { y: 80 });
  title(ctx, t, CUE.category, CUE.financing, ['See every layer.'], { y: 80 });
  title(ctx, t, CUE.financing + 0.1, CUE.close - 0.2, ['Planning a big purchase?'], { y: 80 });
  if (t >= CUE.close) drawClose(ctx, t, CUE.close);

  const end = seg(t, DURATION - 0.6, 0.5);
  if (end > 0) {
    ctx.save();
    ctx.globalAlpha = end;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}
