// Writes every logo, favicon and application icon. Run from docs/: npm run brand:export
// Needs the Tauri CLI of the root package (npm ci there first).
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { DARK, appIcon, favicon, square, svgFiles } from './mark.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const png = (svg, width) => {
  const [, w] = svg.match(/viewBox="0 0 (\S+)/);
  return sharp(Buffer.from(svg), { density: Math.min(2400, (72 * width) / w) }).resize({ width }).png().toBuffer();
};
const save = async (file, data) => {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), data);
};

for (const [file, svg] of Object.entries(svgFiles())) {
  await save(file, svg);
  if (file.startsWith('assets/')) await save(file.replace('.svg', '.png'), await png(svg, 1024));
}
for (const site of ['docs', 'front']) {
  for (const size of [16, 32]) await save(`${site}/public/favicon-${size}x${size}.png`, await png(favicon(), size));
  // iOS rounds the corners itself and shows transparency as black, hence the plain square.
  await save(`${site}/public/apple-touch-icon.png`, await png(square({ background: DARK, fill: 0.68 }), 180));
}

// Application icons. Tauri writes every format from one picture; the small sizes are then
// replaced by those of a second run, made from the four-bar version.
const temp = await mkdtemp(path.join(tmpdir(), 'strata-brand-'));
const icons = path.join(root, 'src-tauri/icons');
const tauri = async (name, out, small) => {
  await writeFile(path.join(temp, `${name}.png`), await png(appIcon({ small }), 1024));
  await writeFile(path.join(temp, `${name}-fg.png`), await png(square({ small, fill: 0.52 }), 1024));
  const manifest = path.join(temp, `${name}.json`);
  await writeFile(manifest, JSON.stringify({
    default: `${name}.png`, bg_color: DARK, android_fg: `${name}-fg.png`, android_fg_scale: 100,
  }));
  execFileSync('npx', ['tauri', 'icon', manifest, '-o', out], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
};

/** ICO: a directory of 16-byte entries (byte 0 is the width), then the pictures. */
function mergeIco(large, small) {
  const read = (b) => Array.from({ length: b.readUInt16LE(4) }, (_, i) => {
    const entry = Buffer.from(b.subarray(6 + i * 16, 22 + i * 16));
    return { entry, data: b.subarray(entry.readUInt32LE(12), entry.readUInt32LE(12) + entry.readUInt32LE(8)) };
  });
  const tiny = read(small);
  const images = read(large).map((l) => (l.entry[0] && l.entry[0] <= 32 ? tiny.find((s) => s.entry[0] === l.entry[0]) : l));
  let offset = 6 + images.length * 16;
  for (const { entry, data } of images) {
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
  }
  return Buffer.concat([large.subarray(0, 6), ...images.map((i) => i.entry), ...images.map((i) => i.data)]);
}

/** ICNS: an 8-byte header, then chunks made of a 4-letter type, a length and a picture. */
function mergeIcns(large, small) {
  const read = (b) => {
    const chunks = new Map();
    for (let at = 8; at < b.length; at += b.readUInt32BE(at + 4)) {
      chunks.set(b.toString('latin1', at, at + 4), b.subarray(at, at + b.readUInt32BE(at + 4)));
    }
    return chunks;
  };
  const tiny = read(small);
  // 16 and 32 px, colour and mask, plus 16 px for Retina screens.
  const body = [...read(large)].map(([type, chunk]) => (/^(is32|s8mk|il32|l8mk|ic04|ic05|icp4|icp5|ic11)$/.test(type) ? tiny.get(type) : chunk));
  const header = Buffer.from(large.subarray(0, 8));
  header.writeUInt32BE(8 + body.reduce((sum, c) => sum + c.length, 0), 4);
  return Buffer.concat([header, ...body]);
}

await tauri('large', icons, false);
await tauri('small', path.join(temp, 'small'), true);
const pair = (file) => Promise.all([readFile(path.join(icons, file)), readFile(path.join(temp, 'small', file))]);
await writeFile(path.join(icons, 'icon.ico'), mergeIco(...await pair('icon.ico')));
await writeFile(path.join(icons, 'icon.icns'), mergeIcns(...await pair('icon.icns')));
for (const file of ['32x32.png', 'Square30x30Logo.png', 'Square44x44Logo.png']) {
  await writeFile(path.join(icons, file), (await pair(file))[1]);
}
await rm(temp, { recursive: true });
console.log('Brand files written');
