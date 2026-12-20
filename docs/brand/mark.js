// The Strata logo: one coloured bar per asset of the film, largest at the bottom.
import { ASSETS } from '../film/data.js';
import { WORDMARK } from './wordmark.js';

export const DARK = '#0f172a';
export const WHITE = '#ffffff';
export const COLORS = ASSETS.map((a) => a.color);

// Full mark: the proportions of the film's closing scene.
const FULL = { colors: COLORS, width: 260, inset: 12, bar: 20, pitch: 27, radius: 6 };
// Favicon mark: four thicker bars that land on whole pixels at 16 and 32 px.
const SMALL = { colors: [0, 1, 4, 6].map((i) => COLORS[i]), width: 16, inset: 1.5, bar: 3, pitch: 4, radius: 1 };

const heightOf = (m) => (m.colors.length - 1) * m.pitch + m.bar;

function bars(m, { x = 0, y = 0, scale = 1, color } = {}) {
  const n = (v) => +v.toFixed(3);
  return m.colors.map((fill, i) => {
    const top = y + (m.colors.length - 1 - i) * m.pitch * scale;
    return `  <rect x="${n(x + i * m.inset * scale)}" y="${n(top)}" width="${n((m.width - 2 * i * m.inset) * scale)}" `
      + `height="${n(m.bar * scale)}" rx="${n(m.radius * scale)}" fill="${color ?? fill}"/>`;
  }).join('\n');
}

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Strata">\n${body}\n</svg>\n`;

/** Square logo. `fill` is the share of the width taken by the mark. */
export function square({ background, color, small = false, fill = 0.86, size = 512 } = {}) {
  const m = small ? SMALL : FULL;
  const scale = (size * fill) / m.width;
  const place = { x: (size - m.width * scale) / 2, y: (size - heightOf(m) * scale) / 2, scale, color };
  const back = background ? `  <rect width="${size}" height="${size}" fill="${background}"/>\n` : '';
  return svg(size, size, back + bars(m, place));
}

/** Transparent favicon on a 16-unit grid; the spare unit of height stays at the top. */
export const favicon = () => svg(16, 16, bars(SMALL, { y: 1 }));

/** Desktop icon: dark rounded tile with the margin macOS expects. */
export function appIcon({ small = false } = {}) {
  const m = small ? SMALL : FULL;
  const scale = (small ? 640 : 580) / m.width;
  const place = { x: (1024 - m.width * scale) / 2, y: (1024 - heightOf(m) * scale) / 2, scale };
  return svg(1024, 1024, `  <rect x="100" y="100" width="824" height="824" rx="185" fill="${DARK}"/>\n${bars(m, place)}`);
}

/** Mark followed by the name, transparent. */
export function lockup(ink) {
  const name = `  <path transform="translate(318 41)" fill="${ink}" d="${WORDMARK.path}"/>`;
  return svg(318 + WORDMARK.width, heightOf(FULL), `${bars(FULL)}\n${name}`);
}

/** Every SVG file, by path from the repository root. */
export const svgFiles = () => ({
  'assets/brand/strata-mark.svg': square(),
  'assets/brand/strata-mark-white.svg': square({ background: WHITE, fill: 0.7 }),
  'assets/brand/strata-mark-dark.svg': square({ background: DARK, fill: 0.7 }),
  'assets/brand/strata-mark-mono-black.svg': square({ color: '#000000' }),
  'assets/brand/strata-mark-mono-white.svg': square({ color: WHITE }),
  'assets/brand/strata-logo-light.svg': lockup(DARK),
  'assets/brand/strata-logo-dark.svg': lockup('#f8fafc'),
  'docs/src/assets/logo.svg': square({ fill: 1 }),
  'docs/public/favicon.svg': favicon(),
  'front/public/favicon.svg': favicon(),
});
