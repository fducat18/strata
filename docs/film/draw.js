// Colours, easing and drawing helpers shared by the films.

export const BG = '#0f172a', CARD = '#1e293b', LINE = '#475569', INK = '#f8fafc', SOFT = '#a8b5c9';
export const DARK = '#0f172a', GOOD = '#34d399', BAD = '#f87171';
export const FONT = '"Inter Variable", sans-serif';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, start, length) => clamp((t - start) / length);
export const out = (k) => 1 - (1 - k) ** 4;
export const inOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const euro = (n) => `€${Math.round(n).toLocaleString('en-US')}`;

export function text(ctx, s, x, y, { size = 28, weight = 500, color = INK, align = 'left', alpha = 1, spacing = 0 } = {}) {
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

export function box(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2));
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Headline visible between two times; it slides up slightly as it arrives. */
export function title(ctx, t, from, to, lines, { x = 80, y = 92, size = 58 } = {}) {
  const k = out(seg(t, from, 0.6));
  const alpha = k * (1 - seg(t, to - 0.35, 0.35));
  lines.forEach((line, i) =>
    text(ctx, line, x, y + i * size * 1.12 + (1 - k) * 18, { size, weight: 750, alpha, spacing: -size * 0.028 }));
}

export const fade = (t, from, to, inLen = 0.5) => seg(t, from, inLen) * (1 - seg(t, to - 0.35, 0.35));
